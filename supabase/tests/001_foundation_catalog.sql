begin;

select plan(28);

select has_table('public', 'workspaces', 'workspaces exists');
select has_table('public', 'profiles', 'profiles exists');
select has_table('public', 'clients', 'clients exists');
select has_table('public', 'projects', 'projects exists');
select has_table('public', 'tasks', 'tasks exists');
select has_table('public', 'project_milestones', 'project_milestones exists');
select has_table('public', 'invoices', 'invoices exists');
select has_table('public', 'invoice_items', 'invoice_items exists');
select has_table('public', 'expenses', 'expenses exists');
select has_table('public', 'activity_events', 'activity_events exists');
select has_table('public', 'workspace_preferences', 'workspace_preferences exists');

select has_column('public', 'profiles', 'workspace_id', 'profiles belong to workspaces');
select has_column('public', 'projects', 'client_id', 'projects can reference clients');
select has_column('public', 'invoices', 'billing_client_name', 'invoices retain billing snapshots');
select has_column('public', 'invoice_items', 'rate', 'invoice items store rates');

select ok((select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'workspaces'), 'workspaces has RLS enabled');
select ok((select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'clients'), 'clients has RLS enabled');
select ok((select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'projects'), 'projects has RLS enabled');
select ok((select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'invoices'), 'invoices has RLS enabled');
select ok((select relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'expenses'), 'expenses has RLS enabled');

select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'clients' and policyname = 'clients_select_own'), 'clients SELECT policy exists');
select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'clients' and policyname = 'clients_insert_own'), 'clients INSERT policy exists');
select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'clients' and policyname = 'clients_update_own'), 'clients UPDATE policy exists');
select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'clients' and policyname = 'clients_delete_own'), 'clients DELETE policy exists');
select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'invoice_items' and policyname = 'invoice_items_select_own'), 'nested invoice item SELECT policy exists');
select ok(exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tasks' and policyname = 'tasks_insert_own'), 'nested task INSERT policy exists');

select ok(exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'handle_new_user'), 'user provisioning function exists');
select ok(exists (select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.oid = 'auth.users'::regclass and t.tgname = 'on_auth_user_created'), 'user provisioning trigger exists');

select * from finish();
rollback;

