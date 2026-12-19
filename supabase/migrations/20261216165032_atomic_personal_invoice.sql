-- One statement reads the same header and ordered lines, even across an edit.
-- Aggregate here so the Data API row limit only pages whole invoices.
create view public.invoice_documents with (security_invoker = true) as
select i.id, i.workspace_id,
  (to_jsonb(i) - 'created_at' - 'updated_at') || jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(to_jsonb(l) - 'invoice_id' - 'created_at' - 'updated_at' order by l.position)
      from public.invoice_items l where l.invoice_id = i.id
    ), '[]'::jsonb)
  ) as document
from public.invoices i;

revoke all on public.invoice_documents from public, anon, authenticated;
grant select on public.invoice_documents to authenticated;

-- NULL previous means insert only. NULL document means delete only.
-- Compare the entire previous document, including the lines, under a lock.
create function public.save_personal_invoice(p_document jsonb, p_previous jsonb)
returns jsonb
language plpgsql security invoker set search_path = pg_catalog
as $$
declare
  target public.invoices;
  prior jsonb;
  saved jsonb;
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
    insert into public.invoices (id, workspace_id, client_id, project_id, number, issue_date, due_date,
      paid_on, status, currency, discount_percentage, tax_percentage, notes)
    values (target.id, target.workspace_id, target.client_id, target.project_id, target.number,
      target.issue_date, target.due_date, target.paid_on, target.status, target.currency,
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
