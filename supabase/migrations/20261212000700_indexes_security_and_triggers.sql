create index clients_workspace_name_idx on public.clients (workspace_id, lower(name));
create index projects_workspace_status_due_idx on public.projects (workspace_id, status, due_date);
create index tasks_project_done_due_idx on public.tasks (project_id, done, due_date);
create index milestones_project_position_idx on public.project_milestones (project_id, position);
create index invoices_workspace_status_due_idx on public.invoices (workspace_id, status, due_date);
create index invoice_items_invoice_position_idx on public.invoice_items (invoice_id, position);
create index expenses_workspace_date_idx on public.expenses (workspace_id, expense_date);
create index activity_events_workspace_occurred_idx on public.activity_events (workspace_id, occurred_at desc);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public;

create trigger set_workspaces_updated_at
  before update on public.workspaces
  for each row execute procedure private.set_updated_at();
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute procedure private.set_updated_at();
create trigger set_clients_updated_at
  before update on public.clients
  for each row execute procedure private.set_updated_at();
create trigger set_projects_updated_at
  before update on public.projects
  for each row execute procedure private.set_updated_at();
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute procedure private.set_updated_at();
create trigger set_project_milestones_updated_at
  before update on public.project_milestones
  for each row execute procedure private.set_updated_at();
create trigger set_invoices_updated_at
  before update on public.invoices
  for each row execute procedure private.set_updated_at();
create trigger set_invoice_items_updated_at
  before update on public.invoice_items
  for each row execute procedure private.set_updated_at();
create trigger set_expenses_updated_at
  before update on public.expenses
  for each row execute procedure private.set_updated_at();
create trigger set_workspace_preferences_updated_at
  before update on public.workspace_preferences
  for each row execute procedure private.set_updated_at();

create or replace function private.snapshot_invoice_client()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if new.client_id is not null
     and (
       new.billing_client_name = ''
       or new.billing_client_company = ''
       or new.billing_client_email = ''
       or new.billing_client_phone = ''
       or new.billing_client_address = ''
     ) then
    select c.name, c.company, c.email, c.phone, c.address
      into new.billing_client_name,
           new.billing_client_company,
           new.billing_client_email,
           new.billing_client_phone,
           new.billing_client_address
    from public.clients c
    where c.id = new.client_id
      and c.workspace_id = new.workspace_id;
  end if;
  return new;
end;
$$;

revoke all on function private.snapshot_invoice_client() from public;

create trigger snapshot_invoice_client_before_write
  before insert or update of client_id, workspace_id on public.invoices
  for each row execute procedure private.snapshot_invoice_client();

create or replace function private.snapshot_client_before_delete()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  update public.invoices i
  set billing_client_name = old.name,
      billing_client_company = old.company,
      billing_client_email = old.email,
      billing_client_phone = old.phone,
      billing_client_address = old.address
  where i.workspace_id = old.workspace_id
    and i.client_id = old.id;
  return old;
end;
$$;

revoke all on function private.snapshot_client_before_delete() from public;

create trigger snapshot_client_before_delete
  before delete on public.clients
  for each row execute procedure private.snapshot_client_before_delete();

create or replace function private.owns_workspace(p_workspace_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.workspaces w
    where w.id = p_workspace_id
      and w.owner_id = (select auth.uid())
  );
$$;

revoke all on function private.owns_workspace(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.owns_workspace(uuid) to authenticated;

alter table public.workspaces enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.project_milestones enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.expenses enable row level security;
alter table public.workspace_preferences enable row level security;
alter table public.activity_events enable row level security;

create policy workspaces_select_own on public.workspaces
  for select to authenticated using (owner_id = (select auth.uid()));
create policy workspaces_insert_own on public.workspaces
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy workspaces_update_own on public.workspaces
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and private.owns_workspace(workspace_id));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and private.owns_workspace(workspace_id));
create policy clients_select_own on public.clients
  for select to authenticated using (private.owns_workspace(workspace_id));
create policy clients_insert_own on public.clients
  for insert to authenticated with check (private.owns_workspace(workspace_id));
create policy clients_update_own on public.clients
  for update to authenticated
  using (private.owns_workspace(workspace_id))
  with check (private.owns_workspace(workspace_id));
create policy clients_delete_own on public.clients
  for delete to authenticated using (private.owns_workspace(workspace_id));

create policy projects_select_own on public.projects
  for select to authenticated using (private.owns_workspace(workspace_id));
create policy projects_insert_own on public.projects
  for insert to authenticated with check (private.owns_workspace(workspace_id));
create policy projects_update_own on public.projects
  for update to authenticated
  using (private.owns_workspace(workspace_id))
  with check (private.owns_workspace(workspace_id));
create policy projects_delete_own on public.projects
  for delete to authenticated using (private.owns_workspace(workspace_id));

create policy tasks_select_own on public.tasks
  for select to authenticated using (
    exists (
      select 1 from public.projects p
      where p.id = tasks.project_id and private.owns_workspace(p.workspace_id)
    )
  );
create policy tasks_insert_own on public.tasks
  for insert to authenticated with check (
    exists (
      select 1 from public.projects p
      where p.id = tasks.project_id and private.owns_workspace(p.workspace_id)
    )
  );
create policy tasks_update_own on public.tasks
  for update to authenticated
  using (exists (select 1 from public.projects p where p.id = tasks.project_id and private.owns_workspace(p.workspace_id)))
  with check (exists (select 1 from public.projects p where p.id = tasks.project_id and private.owns_workspace(p.workspace_id)));
create policy tasks_delete_own on public.tasks
  for delete to authenticated using (
    exists (
      select 1 from public.projects p
      where p.id = tasks.project_id and private.owns_workspace(p.workspace_id)
    )
  );

create policy milestones_select_own on public.project_milestones
  for select to authenticated using (
    exists (select 1 from public.projects p where p.id = project_milestones.project_id and private.owns_workspace(p.workspace_id))
  );
create policy milestones_insert_own on public.project_milestones
  for insert to authenticated with check (
    exists (select 1 from public.projects p where p.id = project_milestones.project_id and private.owns_workspace(p.workspace_id))
  );
create policy milestones_update_own on public.project_milestones
  for update to authenticated
  using (exists (select 1 from public.projects p where p.id = project_milestones.project_id and private.owns_workspace(p.workspace_id)))
  with check (exists (select 1 from public.projects p where p.id = project_milestones.project_id and private.owns_workspace(p.workspace_id)));
create policy milestones_delete_own on public.project_milestones
  for delete to authenticated using (
    exists (select 1 from public.projects p where p.id = project_milestones.project_id and private.owns_workspace(p.workspace_id))
  );

create policy invoices_select_own on public.invoices
  for select to authenticated using (private.owns_workspace(workspace_id));
create policy invoices_insert_own on public.invoices
  for insert to authenticated with check (private.owns_workspace(workspace_id));
create policy invoices_update_own on public.invoices
  for update to authenticated
  using (private.owns_workspace(workspace_id))
  with check (private.owns_workspace(workspace_id));
create policy invoices_delete_own on public.invoices
  for delete to authenticated using (private.owns_workspace(workspace_id));

create policy invoice_items_select_own on public.invoice_items
  for select to authenticated using (
    exists (select 1 from public.invoices i where i.id = invoice_items.invoice_id and private.owns_workspace(i.workspace_id))
  );
create policy invoice_items_insert_own on public.invoice_items
  for insert to authenticated with check (
    exists (select 1 from public.invoices i where i.id = invoice_items.invoice_id and private.owns_workspace(i.workspace_id))
  );
create policy invoice_items_update_own on public.invoice_items
  for update to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_items.invoice_id and private.owns_workspace(i.workspace_id)))
  with check (exists (select 1 from public.invoices i where i.id = invoice_items.invoice_id and private.owns_workspace(i.workspace_id)));
create policy invoice_items_delete_own on public.invoice_items
  for delete to authenticated using (
    exists (select 1 from public.invoices i where i.id = invoice_items.invoice_id and private.owns_workspace(i.workspace_id))
  );

create policy expenses_select_own on public.expenses
  for select to authenticated using (private.owns_workspace(workspace_id));
create policy expenses_insert_own on public.expenses
  for insert to authenticated with check (private.owns_workspace(workspace_id));
create policy expenses_update_own on public.expenses
  for update to authenticated
  using (private.owns_workspace(workspace_id))
  with check (private.owns_workspace(workspace_id));
create policy expenses_delete_own on public.expenses
  for delete to authenticated using (private.owns_workspace(workspace_id));

create policy preferences_select_own on public.workspace_preferences
  for select to authenticated using (private.owns_workspace(workspace_id));
create policy preferences_insert_own on public.workspace_preferences
  for insert to authenticated with check (private.owns_workspace(workspace_id));
create policy preferences_update_own on public.workspace_preferences
  for update to authenticated
  using (private.owns_workspace(workspace_id))
  with check (private.owns_workspace(workspace_id));
create policy activity_select_own on public.activity_events
  for select to authenticated using (private.owns_workspace(workspace_id));
create policy activity_insert_own on public.activity_events
  for insert to authenticated with check (private.owns_workspace(workspace_id));
create policy activity_update_own on public.activity_events
  for update to authenticated
  using (private.owns_workspace(workspace_id))
  with check (private.owns_workspace(workspace_id));
create policy activity_delete_own on public.activity_events
  for delete to authenticated using (private.owns_workspace(workspace_id));

grant usage on schema public to authenticated;

revoke all on table
  public.workspaces,
  public.profiles,
  public.clients,
  public.projects,
  public.tasks,
  public.project_milestones,
  public.invoices,
  public.invoice_items,
  public.expenses,
  public.workspace_preferences,
  public.activity_events
from anon;

grant select, insert, update, delete on table
  public.workspaces,
  public.profiles,
  public.clients,
  public.projects,
  public.tasks,
  public.project_milestones,
  public.invoices,
  public.invoice_items,
  public.expenses,
  public.workspace_preferences,
  public.activity_events
to authenticated;

