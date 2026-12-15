-- Migration 6 already installed the full insert trigger. Drain earlier Auth
-- writers first, then reconcile anything they missed. Subsequent registrations
-- provision all three records atomically. Never overwrite a customized profile.
do $$
begin
  lock table auth.users in share mode;

  insert into public.workspaces (owner_id)
  select u.id from auth.users u
  where not exists (select 1 from public.workspaces w where w.owner_id = u.id)
  on conflict (owner_id) do nothing;

  insert into public.profiles (id, workspace_id, name, email)
  select u.id, w.id,
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''),
                  nullif(u.raw_user_meta_data ->> 'name', ''),
                  nullif(u.raw_user_meta_data ->> 'display_name', ''), ''),
         coalesce(u.email, '')
  from auth.users u
  join public.workspaces w on w.owner_id = u.id
  where not exists (select 1 from public.profiles p where p.id = u.id)
  on conflict (id) do nothing;

  insert into public.workspace_preferences (workspace_id)
  select w.id from public.workspaces w
  where not exists (select 1 from public.workspace_preferences p where p.workspace_id = w.id)
  on conflict (workspace_id) do nothing;
end;
$$;

-- Enforce the same owner even for privileged writes outside RLS.
alter table public.workspaces
  add constraint workspaces_id_owner_key unique (id, owner_id);
alter table public.profiles
  drop constraint profiles_workspace_id_fkey,
  add constraint profiles_workspace_owner_fk foreign key (workspace_id, id)
    references public.workspaces (id, owner_id) on delete cascade;

-- Client removal only needs the existing column-specific SET NULL actions.
-- Writing invoices from the client cascade can reference a deleted workspace.
drop trigger snapshot_client_before_delete on public.clients;
drop function private.snapshot_client_before_delete();

create or replace function private.snapshot_invoice_client()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog
as $$
declare
  client record;
begin
  if new.client_id is null or
     (tg_op = 'UPDATE' and new.client_id is not distinct from old.client_id) then
    return new;
  end if;

  select c.name, c.company, c.email, c.phone, c.address into client
  from public.clients c
  where c.workspace_id = new.workspace_id and c.id = new.client_id;

  -- Leave a missing or out-of-scope client to the composite foreign key.
  if not found then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Honor explicitly supplied historical fields, filling only gaps.
    new.billing_client_name := coalesce(nullif(new.billing_client_name, ''), client.name);
    new.billing_client_company := coalesce(nullif(new.billing_client_company, ''), client.company);
    new.billing_client_email := coalesce(nullif(new.billing_client_email, ''), client.email);
    new.billing_client_phone := coalesce(nullif(new.billing_client_phone, ''), client.phone);
    new.billing_client_address := coalesce(nullif(new.billing_client_address, ''), client.address);
  else
    -- An intentional reassignment must not carry over another client's details.
    new.billing_client_name := client.name;
    new.billing_client_company := client.company;
    new.billing_client_email := client.email;
    new.billing_client_phone := client.phone;
    new.billing_client_address := client.address;
  end if;
  return new;
end;
$$;

-- ISO 4217 List One, 2026-09-17 (SIX). Exclude XTS (test) and XXX (no currency).
create or replace function private.is_iso4217_currency(p_currency text)
returns boolean
language sql immutable strict
set search_path = pg_catalog
as $$
  select p_currency in (
    'AED','AFN','ALL','AMD','AOA','ARS','AUD','AWG','AZN','BAM',
    'BBD','BDT','BHD','BIF','BMD','BND','BOB','BOV','BRL','BSD',
    'BTN','BWP','BYN','BZD','CAD','CDF','CHE','CHF','CHW','CLF',
    'CLP','CNY','COP','COU','CRC','CUP','CVE','CZK','DJF','DKK',
    'DOP','DZD','EGP','ERN','ETB','EUR','FJD','FKP','GBP','GEL',
    'GHS','GIP','GMD','GNF','GTQ','GYD','HKD','HNL','HTG','HUF',
    'IDR','ILS','INR','IQD','IRR','ISK','JMD','JOD','JPY','KES',
    'KGS','KHR','KMF','KPW','KRW','KWD','KYD','KZT','LAK','LBP',
    'LKR','LRD','LSL','LYD','MAD','MDL','MGA','MKD','MMK','MNT',
    'MOP','MRU','MUR','MVR','MWK','MXN','MXV','MYR','MZN','NAD',
    'NGN','NIO','NOK','NPR','NZD','OMR','PAB','PEN','PGK','PHP',
    'PKR','PLN','PYG','QAR','RON','RSD','RUB','RWF','SAR','SBD',
    'SCR','SDG','SEK','SGD','SHP','SLE','SOS','SRD','SSP','STN',
    'SVC','SYP','SZL','THB','TJS','TMT','TND','TOP','TRY','TTD',
    'TWD','TZS','UAH','UGX','USD','USN','UYI','UYU','UYW','UZS',
    'VED','VES','VND','VUV','WST','XAD','XAF','XAG','XAU','XBA',
    'XBB','XBC','XBD','XCD','XCG','XDR','XOF','XPD','XPF','XPT',
    'XSU','XUA','YER','ZAR','ZMW','ZWG'
  );
$$;

-- Recheck existing rows after changing an immutable check function. Invalid
-- legacy values must stop the upgrade for review, never be silently converted.
-- PostgreSQL sorts numeric NaN above Infinity. Existing percentage checks
-- already bound both sides. Keep the original numeric precision and scale.
alter table public.profiles
  drop constraint profiles_currency_check,
  add constraint profiles_currency_check check (private.is_iso4217_currency(currency));
alter table public.invoices
  drop constraint invoices_currency_check,
  add constraint invoices_currency_check check (private.is_iso4217_currency(currency));
alter table public.projects
  drop constraint projects_currency_check,
  add constraint projects_currency_check check (private.is_iso4217_currency(currency)),
  drop constraint projects_budget_check,
  add constraint projects_budget_check check (budget >= 0 and budget < 'Infinity'::numeric);
alter table public.expenses
  drop constraint expenses_currency_check,
  add constraint expenses_currency_check check (private.is_iso4217_currency(currency)),
  drop constraint expenses_amount_check,
  add constraint expenses_amount_check check (amount > 0 and amount < 'Infinity'::numeric);
alter table public.invoice_items
  drop constraint invoice_items_quantity_check,
  add constraint invoice_items_quantity_check check (quantity > 0 and quantity < 'Infinity'::numeric),
  drop constraint invoice_items_rate_check,
  add constraint invoice_items_rate_check check (rate >= 0 and rate < 'Infinity'::numeric);

create index projects_workspace_client_idx on public.projects (workspace_id, client_id);
create index invoices_workspace_client_idx on public.invoices (workspace_id, client_id);
create index invoices_workspace_project_idx on public.invoices (workspace_id, project_id);
create index expenses_workspace_project_idx on public.expenses (workspace_id, project_id);

-- The corresponding UNIQUE constraints already provide these two indexes.
drop index public.milestones_project_position_idx;
drop index public.invoice_items_invoice_position_idx;

-- Clear platform defaults (including TRUNCATE, TRIGGER, REFERENCES and MAINTAIN).
revoke all on table public.workspaces, public.profiles, public.workspace_preferences,
  public.clients, public.projects, public.tasks, public.project_milestones,
  public.invoices, public.invoice_items, public.expenses, public.activity_events
from public, anon, authenticated;

grant select, update on table public.workspaces, public.profiles,
  public.workspace_preferences to authenticated;
grant select, insert, update, delete on table public.clients, public.projects,
  public.tasks, public.project_milestones, public.invoices, public.invoice_items,
  public.expenses, public.activity_events to authenticated;

-- Creation of the singleton rows belongs to Auth provisioning alone.
drop policy workspaces_insert_own on public.workspaces;
drop policy profiles_insert_own on public.profiles;
drop policy preferences_insert_own on public.workspace_preferences;

alter function private.handle_new_user() set search_path = pg_catalog;
alter function private.owns_workspace(uuid) set search_path = pg_catalog;
alter function private.set_updated_at() set search_path = pg_catalog;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;
revoke all on function private.handle_new_user(), private.set_updated_at(),
  private.snapshot_invoice_client(), private.owns_workspace(uuid),
  private.is_iso4217_currency(text) from public, anon, authenticated, service_role;
grant execute on function private.owns_workspace(uuid) to authenticated;
grant execute on function private.is_iso4217_currency(text) to authenticated, service_role;
