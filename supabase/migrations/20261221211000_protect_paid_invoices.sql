-- Existing records remain untouched. Cover the document RPC and direct table writes.
create function private.guard_receipt() returns trigger language plpgsql
security invoker set search_path=pg_catalog as $$
begin
  if tg_op <> 'INSERT' and old.status='Paid' then
    if tg_op='DELETE' and not exists(select from public.workspaces where id=old.workspace_id) then
      return old; -- parent cascade
    end if;
    if tg_op='UPDATE' and
      (to_jsonb(new)-array['client_id','project_id','updated_at']) =
      (to_jsonb(old)-array['client_id','project_id','updated_at'])
      and (new.client_id is not distinct from old.client_id or
        (new.client_id is null and not exists(select from public.clients where id=old.client_id)))
      and (new.project_id is not distinct from old.project_id or
        (new.project_id is null and not exists(select from public.projects where id=old.project_id)))
    then return new; end if;
    raise exception 'Paid invoices are locked';
  end if;
  if tg_op='DELETE' then return old; end if;
  if new.status='Paid' then
    if tg_op='INSERT' or new.paid_on < new.issue_date
       or new.paid_on > (now() at time zone 'Africa/Johannesburg')::date
       or (to_jsonb(new)-array['status','paid_on','updated_at']) <>
          (to_jsonb(old)-array['status','paid_on','updated_at'])
       or not exists(select from public.invoice_items where invoice_id=new.id)
    then raise exception 'Review the payment date and saved invoice before paying'; end if;
  end if;
  return new;
end;
$$;
create trigger zz_guard_receipt before insert or update or delete on public.invoices
for each row execute function private.guard_receipt();

create function private.guard_paid_line() returns trigger language plpgsql
security invoker set search_path=pg_catalog as $$
declare parent_status text;
begin
  if tg_op <> 'INSERT' then
    select status into parent_status from public.invoices where id=old.invoice_id for update;
    if parent_status='Paid' then raise exception 'Paid lines are locked'; end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  select status into parent_status from public.invoices where id=new.invoice_id for update;
  if parent_status='Paid' then raise exception 'Paid lines are locked'; end if;
  return new;
end;
$$;
create trigger guard_paid_line before insert or update or delete on public.invoice_items
for each row execute function private.guard_paid_line();
revoke all on function private.guard_receipt(),private.guard_paid_line() from public,anon,authenticated;

-- Stage paid imports as drafts within the transaction. Seal after inserting all lines.
create or replace function public.save_personal_invoice(p_document jsonb, p_previous jsonb)
returns jsonb
language plpgsql security invoker set search_path = pg_catalog
as $$
declare
  target public.invoices;
  prior jsonb;
  saved jsonb;
  import_paid boolean := false;
begin
  target := jsonb_populate_record(null::public.invoices, coalesce(p_document, p_previous));
  if target.id is null or not private.owns_workspace(target.workspace_id) then
    raise insufficient_privilege;
  end if;

  -- Serialize the app's case-insensitive number check and concurrent retries.
  perform 1 from public.workspaces where id = target.workspace_id for update;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.invoices where id = target.id and workspace_id = target.workspace_id for update;
  perform 1 from public.invoice_items where invoice_id = target.id for update;
  select document into prior from public.invoice_documents
  where id = target.id and workspace_id = target.workspace_id;

  if prior is not distinct from p_document then return prior; end if;
  if prior is distinct from p_previous then
    raise exception 'Invoice changed' using errcode = 'P0001';
  end if;
  if p_document is null then
    delete from public.invoices where id = target.id and workspace_id = target.workspace_id;
    if not found then raise insufficient_privilege; end if;
    return null;
  end if;

  if jsonb_typeof(p_document->'items') is distinct from 'array' or jsonb_array_length(p_document->'items') = 0 then
    raise exception 'Missing invoice items' using errcode = '22023';
  end if;
  if exists (select 1 from public.invoices where workspace_id = target.workspace_id
             and id <> target.id and lower(number) = lower(target.number)) then
    raise unique_violation;
  end if;

  if prior is null then
    import_paid := target.status = 'Paid';
    insert into public.invoices (id, workspace_id, client_id, project_id, number, issue_date, due_date,
      paid_on, status, currency, discount_percentage, tax_percentage, notes)
    values (target.id, target.workspace_id, target.client_id, target.project_id, target.number,
      target.issue_date, target.due_date, case when import_paid then null else target.paid_on end,
      case when import_paid then 'Draft' else target.status end, target.currency,
      target.discount_percentage, target.tax_percentage, target.notes);
    -- Restore the exact snapshot, including intentional blanks, after the
    -- insert trigger has filled missing values from the live client.
    update public.invoices set
      billing_client_name = target.billing_client_name, billing_client_company = target.billing_client_company,
      billing_client_email = target.billing_client_email, billing_client_phone = target.billing_client_phone,
      billing_client_address = target.billing_client_address
    where id = target.id and workspace_id = target.workspace_id;
  else
    -- The existing trigger snapshots a newly assigned client. Keeping the
    -- original client leaves all historical fields unchanged.
    update public.invoices set
      client_id = target.client_id, project_id = target.project_id, number = target.number,
      issue_date = target.issue_date, due_date = target.due_date, paid_on = target.paid_on,
      status = target.status, currency = target.currency, discount_percentage = target.discount_percentage,
      tax_percentage = target.tax_percentage, notes = target.notes
    where id = target.id and workspace_id = target.workspace_id;
  end if;

  if prior->'items' is distinct from p_document->'items' then
    delete from public.invoice_items where invoice_id = target.id;
    insert into public.invoice_items (id, invoice_id, name, quantity, rate, position)
    select (line->>'id')::uuid, target.id, line->>'name', (line->>'quantity')::numeric,
           (line->>'rate')::numeric, ordinal - 1
    from jsonb_array_elements(p_document->'items') with ordinality as lines(line, ordinal);
  end if;

  if import_paid then
    update public.invoices set status='Paid',paid_on=target.paid_on
      where workspace_id=target.workspace_id and id=target.id;
  end if;
  select document into saved from public.invoice_documents
  where id = target.id and workspace_id = target.workspace_id;
  if saved is distinct from p_document then
    raise exception 'Invoice did not round trip' using errcode = 'P0001';
  end if;
  return saved;
end;
$$;
revoke all on function public.save_personal_invoice(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_personal_invoice(jsonb, jsonb) to authenticated;
