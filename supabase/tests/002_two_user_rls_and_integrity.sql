begin;

select plan(42);

-- These users exist only inside the disposable local test database.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'rls-a@example.test', 'not-a-real-password', now(), '{"full_name":"User A"}'::jsonb),
  ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'rls-b@example.test', 'not-a-real-password', now(), '{"full_name":"User B"}'::jsonb);

select set_config('test.workspace_a', (select id::text from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000a1'), false);
select set_config('test.workspace_b', (select id::text from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000b1'), false);
insert into public.clients (workspace_id, name) values (current_setting('test.workspace_b')::uuid, 'Client B');
insert into public.projects (workspace_id, client_id, name)
values (current_setting('test.workspace_b')::uuid, (select id from public.clients where name = 'Client B'), 'Project B');
select set_config('test.client_b', (select id::text from public.clients where name = 'Client B'), false);
select set_config('test.project_b', (select id::text from public.projects where name = 'Project B'), false);

-- A recovery rehearsal can already contain provisioned accounts. Count only
-- the fixtures here, keeping the visibility checks below unfiltered.
select is((select count(*)::integer from public.profiles
  where workspace_id in (current_setting('test.workspace_a')::uuid, current_setting('test.workspace_b')::uuid)),
  2, 'two profiles are provisioned');
select is((select count(*)::integer from public.workspaces
  where id in (current_setting('test.workspace_a')::uuid, current_setting('test.workspace_b')::uuid)),
  2, 'two workspaces are provisioned');
select is((select count(*)::integer from public.workspace_preferences
  where workspace_id in (current_setting('test.workspace_a')::uuid, current_setting('test.workspace_b')::uuid)),
  2, 'two preference rows are provisioned');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
set local role authenticated;

insert into public.clients (workspace_id, name, company)
select id, 'Client A', 'A Company' from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000a1';
select set_config('test.client_a', (select id::text from public.clients where name = 'Client A'), false);
insert into public.projects (workspace_id, client_id, name, currency, budget)
select w.id, c.id, 'Project A', 'JPY', 1000.25
from public.workspaces w join public.clients c on c.workspace_id = w.id
where w.owner_id = '00000000-0000-0000-0000-0000000000a1';
insert into public.tasks (project_id, name) select id, 'Task A' from public.projects where name = 'Project A';
insert into public.project_milestones (project_id, name) select id, 'Milestone A' from public.projects where name = 'Project A';
select set_config('test.project_a', (select id::text from public.projects where name = 'Project A'), false);
insert into public.invoices (workspace_id, client_id, project_id, number, issue_date, due_date, currency, discount_percentage, tax_percentage)
select w.id, c.id, p.id, 'INV-A-001', current_date, current_date, 'CHF', 10, 15
from public.workspaces w
join public.clients c on c.workspace_id = w.id
join public.projects p on p.workspace_id = w.id
where w.owner_id = '00000000-0000-0000-0000-0000000000a1';
select set_config('test.invoice_a', (select id::text from public.invoices where number = 'INV-A-001'), false);
insert into public.invoice_items (invoice_id, name, quantity, rate)
select id, 'Design', 0.125, 20.15 from public.invoices where number = 'INV-A-001';
insert into public.expenses (workspace_id, project_id, name, category, amount, currency)
select w.id, p.id, 'Expense A', 'Conference registration', 12.34, 'ZAR'
from public.workspaces w join public.projects p on p.workspace_id = w.id
where w.owner_id = '00000000-0000-0000-0000-0000000000a1';
insert into public.activity_events (workspace_id, kind, title)
select id, 'invoice', 'Invoice created' from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000a1';

select is((select count(*)::integer from public.clients), 1, 'User A can create a client');
select is((select count(*)::integer from public.invoice_items), 1, 'User A can create invoice items');
select is((select quantity from public.invoice_items), 0.125::numeric, 'fractional quantities are preserved');
select is((select rate from public.invoice_items), 20.15::numeric, 'two-decimal rates are preserved');
select is((select billing_client_name from public.invoices where number = 'INV-A-001'), 'Client A', 'invoice billing snapshot is populated');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true);
select is((select count(*)::integer from public.clients where name = 'Client A'), 0, 'User B cannot read User A clients');
select is((select count(*)::integer from public.invoices), 0, 'User B cannot read User A invoices');
select is((select count(*)::integer from public.tasks), 0, 'User B cannot read User A tasks');
select is((select count(*) from public.workspace_preferences), 1::bigint, 'B sees only the provisioned preferences for B');
select is((select count(*) from public.profiles where id <> auth.uid()), 0::bigint, 'B cannot see another profile');
select is((select count(*) from public.workspaces where owner_id <> auth.uid()), 0::bigint, 'B cannot see another workspace');
select is((select count(*) from public.invoice_items) + (select count(*) from public.project_milestones)
          + (select count(*) from public.expenses) + (select count(*) from public.activity_events),
          0::bigint, 'B cannot read A items, milestones, expenses or activity');
select throws_ok($$insert into public.clients (workspace_id, name) values (current_setting('test.workspace_a')::uuid, 'Cross-workspace client')$$, '42501', null, 'User B cannot insert into User A workspace');
select throws_ok($$insert into public.tasks (project_id, name) values (current_setting('test.project_a')::uuid, 'Cross-workspace task')$$, '42501', null, 'User B cannot reference User A project');
select throws_ok($$insert into public.invoice_items (invoice_id, name, quantity, rate) values (current_setting('test.invoice_a')::uuid, 'Cross-workspace item', 1, 1)$$, '42501', null, 'User B cannot reference User A invoice');
with changed as (
  update public.projects set name = 'Hijacked' where id = current_setting('test.project_a')::uuid returning id
)
select is(count(*), 0::bigint, 'User B cannot update User A project') from changed;
with removed as (
  delete from public.projects where id = current_setting('test.project_a')::uuid returning id
)
select is(count(*), 0::bigint, 'User B cannot delete User A project') from removed;
select throws_ok($$update public.clients set workspace_id = current_setting('test.workspace_a')::uuid where id = current_setting('test.client_b')::uuid$$, '42501', null, 'B cannot move a client to A');
select throws_ok($$insert into public.project_milestones (project_id, name) values (current_setting('test.project_a')::uuid, 'Cross-workspace milestone')$$, '42501', null, 'B cannot add milestones to A');
select throws_ok($$insert into public.expenses (workspace_id, project_id, name, amount) values (current_setting('test.workspace_b')::uuid, current_setting('test.project_a')::uuid, 'Invalid', 1)$$, '23503', null, 'B cannot link an expense to A');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select throws_ok($$update public.tasks set project_id = current_setting('test.project_b')::uuid$$, '42501', null, 'A cannot reparent a task to B');
select throws_ok($$insert into public.projects (workspace_id, client_id, name) values (current_setting('test.workspace_a')::uuid, current_setting('test.client_b')::uuid, 'Invalid cross-workspace project')$$, '23503', null, 'composite foreign key rejects cross-workspace client');
select throws_ok($$insert into public.invoices (workspace_id, project_id, number, issue_date, due_date) values (current_setting('test.workspace_a')::uuid, current_setting('test.project_b')::uuid, 'INV-B-INVALID', current_date, current_date)$$, '23503', null, 'composite foreign key rejects cross-workspace project');

set local role anon;
select throws_ok($$select count(*) from public.clients$$, '42501', null, 'anonymous users cannot read clients');
select throws_ok($$select count(*) from public.invoices$$, '42501', null, 'anonymous users cannot read invoices');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select throws_ok($$delete from public.workspaces where owner_id = auth.uid()$$, '42501', null, 'ordinary users cannot delete workspaces');
select throws_ok($$delete from public.profiles where id = auth.uid()$$, '42501', null, 'ordinary users cannot delete profiles');
select throws_ok($$delete from public.workspace_preferences$$, '42501', null, 'ordinary users cannot delete preferences');
select throws_ok($$update public.workspaces set owner_id = '00000000-0000-0000-0000-0000000000b1'$$, '42501', null, 'owner reassignment is blocked');
select throws_ok($$insert into public.expenses (workspace_id, name, amount, currency) values (current_setting('test.workspace_a')::uuid, 'Invalid currency', 1, 'ZZZ')$$, '23514', null, 'invalid ISO currency is rejected');
select lives_ok($$insert into public.expenses (workspace_id, name, category, amount, currency) select id, 'Flexible category', 'Any legitimate business category', 1, 'GBP' from public.workspaces where owner_id = '00000000-0000-0000-0000-0000000000a1'$$, 'expense categories are not unnecessarily restricted');
select throws_ok($$update public.profiles set payment_terms_days = 3651 where id = '00000000-0000-0000-0000-0000000000a1'$$, '23514', null, 'payment terms have an upper bound');

delete from public.clients where name = 'Client A';
select is((select count(*)::integer from public.clients where name = 'Client A'), 0, 'User A can delete a client');
select is((select client_id from public.invoices where number = 'INV-A-001'), null, 'client deletion clears invoice relationship');
select is((select billing_client_name from public.invoices where number = 'INV-A-001'), 'Client A', 'client deletion preserves invoice billing snapshot');
select is((select client_id from public.projects where name = 'Project A'), null, 'client deletion clears project relationship');
delete from public.projects where name = 'Project A';
select is((select count(*)::integer from public.tasks where name = 'Task A'), 0, 'project deletion cascades tasks');
select is((select count(*)::integer from public.project_milestones where name = 'Milestone A'), 0, 'project deletion cascades milestones');

set local role postgres;
select is((select count(*)::integer from public.workspaces
  where id in (current_setting('test.workspace_a')::uuid, current_setting('test.workspace_b')::uuid)),
  2, 'both fixture workspaces remain after blocked deletes');

select * from finish();
rollback;
