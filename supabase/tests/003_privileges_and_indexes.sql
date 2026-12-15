begin;
select plan(39);

-- A missing table must fail the plan as well as the catalog suite.
select ok(c.relrowsecurity and not has_table_privilege('anon', c.oid,
          'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN'),
          c.relname || ' has RLS and no anonymous grants')
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';

select ok(not has_table_privilege('authenticated', c.oid, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
          and has_table_privilege('authenticated', c.oid, 'SELECT')
          and has_table_privilege('authenticated', c.oid, 'UPDATE')
          and has_table_privilege('authenticated', c.oid, 'INSERT') = (c.relname not in ('workspaces','profiles','workspace_preferences'))
          and has_table_privilege('authenticated', c.oid, 'DELETE') = (c.relname not in ('workspaces','profiles','workspace_preferences')),
          c.relname || ' grants only the intended authenticated operations')
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';

select ok(not has_schema_privilege('anon', 'private', 'USAGE')
          and not has_schema_privilege('authenticated', 'private', 'CREATE'),
          'anonymous cannot use private and authenticated cannot create helpers');
select ok(not exists (
  select 1 from pg_proc p
  where p.pronamespace = 'private'::regnamespace
    and (has_function_privilege('anon', p.oid, 'EXECUTE')
         or has_function_privilege('authenticated', p.oid, 'EXECUTE')
            <> (p.proname in ('owns_workspace', 'is_iso4217_currency'))
         or p.prosecdef <> (p.proname = 'handle_new_user')
         or not coalesce(p.proconfig @> array['search_path=pg_catalog'], false))
), 'private functions have fixed search paths, restricted EXECUTE and a single definer');

select is((select count(*) from pg_constraint fk
  where fk.connamespace = 'public'::regnamespace and fk.contype = 'f'
    and fk.conname in ('profiles_workspace_owner_fk','projects_client_same_workspace_fk','invoices_client_same_workspace_fk',
                       'invoices_project_same_workspace_fk','expenses_project_same_workspace_fk')
    and exists (select 1 from pg_index i where i.indrelid = fk.conrelid
      and i.indisvalid and i.indisready and i.indpred is null and i.indnkeyatts >= 2
      and i.indkey[0] = fk.conkey[1] and i.indkey[1] = fk.conkey[2])),
  5::bigint, 'all five composite references have covering indexes');
select ok(to_regclass('public.milestones_project_position_idx') is null
          and to_regclass('public.invoice_items_invoice_position_idx') is null
          and to_regclass('public.milestones_project_position_key') is not null
          and to_regclass('public.invoice_items_invoice_position_key') is not null,
          'unique position indexes remain without redundant copies');

set local role anon;
select throws_ok(format('select * from public.%I limit 1', c.relname), '42501', null,
                 'anonymous cannot read ' || c.relname)
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';
select throws_ok($$insert into public.clients (workspace_id, name) values (gen_random_uuid(), 'Anonymous')$$,
                 '42501', null, 'anonymous writes are denied');
select throws_ok($$select private.is_iso4217_currency('USD')$$, '42501', null,
                 'anonymous cannot invoke currency helper');

reset role;
select * from finish();
rollback;
