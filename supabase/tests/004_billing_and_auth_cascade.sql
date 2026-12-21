begin;
select plan(18);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'cascade@example.test', '{"display_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'survivor@example.test', '{}');

select is((select count(*) from auth.users u
  join public.workspaces w on w.owner_id = u.id
  join public.profiles p on p.id = u.id and p.workspace_id = w.id
  join public.workspace_preferences q on q.workspace_id = w.id
  where u.id in ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1')),
  2::bigint, 'each registration provisions a complete matching set');

-- Remember both fixture workspaces across the cascade, without counting
-- unrelated accounts that were restored before the test.
create temporary table fixture_workspaces on commit drop as
select id from public.workspaces where owner_id in
  ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1');

-- Remove one synthetic profile temporarily to ensure uniqueness cannot mask
-- a missing owner FK. Even a privileged user must not create a mismatched pair.
savepoint mismatch;
delete from public.profiles where id = '00000000-0000-0000-0000-0000000000d1';
select throws_ok($$update public.profiles set workspace_id =
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000d1')
  where id = '00000000-0000-0000-0000-0000000000c1'$$, '23503', null,
  'composite FK rejects a mismatched owner even outside RLS');
rollback to mismatch;

insert into public.clients (workspace_id, name)
select id, 'Survivor' from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000d1';

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1', true);
select is((select name from public.profiles), 'Owner', 'display name fallback is provisioned');

insert into public.clients (workspace_id, name, company, email, phone, address)
select id, 'First', 'Original', 'old@example.test', '111', 'Old' from public.workspaces;
insert into public.clients (workspace_id, name, company, email, phone, address)
select id, 'Second', 'Other', 'other@example.test', '222', 'Other' from public.workspaces;

insert into public.projects (workspace_id, name, client_id)
select workspace_id, 'Linked', id from public.clients where name = 'Second';
insert into public.tasks (project_id, name) select id, 'Task' from public.projects;
insert into public.project_milestones (project_id, name) select id, 'Stage' from public.projects;
insert into public.expenses (workspace_id, project_id, name, amount)
select workspace_id, id, 'Travel', 12.34 from public.projects;
insert into public.activity_events (workspace_id, kind, title) select id, 'task', 'Created' from public.workspaces;

insert into public.invoices (workspace_id, client_id, project_id, number, due_date, billing_client_name)
select c.workspace_id, c.id, p.id, 'HISTORY', current_date, 'Printed name'
from public.clients c join public.projects p using (workspace_id) where c.name = 'First';
insert into public.invoices (workspace_id, client_id, project_id, number, due_date)
select c.workspace_id, c.id, p.id, 'CASCADE', current_date
from public.clients c join public.projects p using (workspace_id) where c.name = 'First';
insert into public.invoice_items (invoice_id, name, quantity, rate)
select id, 'Item', 0.125, 20.15 from public.invoices;

select is((select array[billing_client_name,billing_client_company,billing_client_email,
                       billing_client_phone,billing_client_address] from public.invoices where number = 'HISTORY'),
          array['Printed name','Original','old@example.test','111','Old'], 'insert fills gaps without replacing an explicit field');

update public.clients set name = 'Edited', company = 'Changed', email = 'new@example.test',
  phone = '333', address = 'New' where name = 'First';
update public.invoices set client_id = client_id, workspace_id = workspace_id where number = 'HISTORY';
select is((select billing_client_company from public.invoices where number = 'HISTORY'), 'Original',
          'renaming and re-saving the same link preserve the snapshot');

update public.invoices set client_id = (select id from public.clients where name = 'Second') where number = 'CASCADE';
select is((select array[billing_client_name,billing_client_company,billing_client_email,
                       billing_client_phone,billing_client_address] from public.invoices where number = 'CASCADE'),
          array['Second','Other','other@example.test','222','Other'], 'intentional reassignment replaces all five fields');

delete from public.clients where name = 'Edited';
select is((select array[billing_client_name,billing_client_company,billing_client_email,
                       billing_client_phone,billing_client_address] from public.invoices where number = 'HISTORY'),
          array['Printed name','Original','old@example.test','111','Old'], 'client deletion preserves all five historical fields');
select ok((select client_id is null and project_id is not null from public.invoices where number = 'HISTORY'),
          'client deletion clears only its own relationship');

-- Exercise project unlinking separately, keeping the linked project for teardown.
savepoint unlink;
delete from public.projects;
select is((select count(*) from public.invoices where project_id is null), 2::bigint, 'project deletion unlinks both invoices');
select is((select count(*) from public.expenses where project_id is null), 1::bigint, 'project deletion unlinks expenses');
rollback to unlink;

select is((select count(*) from public.invoices i join public.invoice_items it on it.invoice_id = i.id
  join public.clients c on c.id = i.client_id join public.projects p on p.id = i.project_id and p.client_id = c.id
  join public.tasks t on t.project_id = p.id join public.project_milestones m on m.project_id = p.id
  join public.expenses e on e.project_id = p.id join public.activity_events a on a.workspace_id = i.workspace_id),
  1::bigint, 'Auth deletion starts with a fully populated linked graph');

reset role;
-- Remember child keys before deletion so unrelated development data is never counted.
create temporary table fixture_projects on commit drop as
select id from public.projects where workspace_id in (select id from fixture_workspaces);
create temporary table fixture_invoices on commit drop as
select id from public.invoices where workspace_id in (select id from fixture_workspaces);
select lives_ok($$delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1'$$,
                'hard deletion of a populated Auth user succeeds');
select is((select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000c1'), 0::bigint, 'Auth row removed');
select is((select count(*) from public.workspaces where id in (select id from fixture_workspaces)),
  1::bigint, 'only the survivor fixture workspace remains');
select is((select count(*) from public.profiles where workspace_id in (select id from fixture_workspaces)),
  1::bigint, 'only the survivor fixture profile remains');
select is((select count(*) from public.workspace_preferences where workspace_id in (select id from fixture_workspaces)),
  1::bigint, 'only the survivor fixture preferences remain');
select is((select count(*) from public.clients where name = 'Survivor' and workspace_id =
  (select id from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000d1')),
  1::bigint, 'unrelated owner and client survive');
select is(
    (select count(*) from public.clients where workspace_id in (select id from fixture_workspaces))
  + (select count(*) from public.projects where workspace_id in (select id from fixture_workspaces))
  + (select count(*) from public.tasks where project_id in (select id from fixture_projects))
  + (select count(*) from public.project_milestones where project_id in (select id from fixture_projects))
  + (select count(*) from public.invoices where workspace_id in (select id from fixture_workspaces))
  + (select count(*) from public.invoice_items where invoice_id in (select id from fixture_invoices))
  + (select count(*) from public.expenses where workspace_id in (select id from fixture_workspaces))
  + (select count(*) from public.activity_events where workspace_id in (select id from fixture_workspaces)),
  1::bigint, 'all fixture business records except the survivor client are removed');

select * from finish();
rollback;
