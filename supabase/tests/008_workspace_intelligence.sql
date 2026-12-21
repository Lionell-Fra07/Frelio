begin;
select plan(13);
select is((select count(*) from private.ai_catalog),26::bigint,'26 allowlisted tools');
select ok((select relrowsecurity from pg_class where oid='private.ai_catalog'::regclass),'catalog RLS');
select ok(not has_table_privilege('authenticated','private.ai_catalog','UPDATE')
  and not has_table_privilege('anon','private.ai_catalog','SELECT')
  and not has_table_privilege('service_role','private.ai_catalog','UPDATE'),'policy administration isolated');
select ok(not has_function_privilege('authenticated','public.ai_intel(uuid,uuid,uuid,uuid,uuid,text)','execute')
  and not has_function_privilege('anon','public.ai_intel(uuid,uuid,uuid,uuid,uuid,text)','execute')
  and not has_function_privilege('authenticated','private.ai_bills(uuid,text,date,date)','execute'),'no public data bypass');
select ok((select provolatile='s' and not prosecdef from pg_proc
  where oid='public.ai_intel(uuid,uuid,uuid,uuid,uuid,text)'::regprocedure),'stable invoker-only reader');
insert into auth.users (id,email,raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f3','report-a@example.test','{"tier":"premium"}');
select set_config('test.ai_owner','00000000-0000-0000-0000-0000000000f3',true);
select set_config('test.ai_space',(select id::text from public.workspaces
  where owner_id=current_setting('test.ai_owner')::uuid),true);
create function pg_temp.inspect_report(t text) returns jsonb language sql as $$
  select public.ai_intel(current_setting('test.ai_owner')::uuid,current_setting('test.ai_space')::uuid,
    null,null,null,t)
$$;
select is(pg_temp.inspect_report('get_monthly_summary')->>'error','entitlement','metadata cannot grant premium');
select is(pg_temp.inspect_report('get_daily_briefing')->>'tool','get_daily_briefing','direct daily briefing for Free');
select is(pg_temp.inspect_report('get_revenue_summary')->>'error','entitlement','chat tools require pending request');
select is(public.ai_intel(gen_random_uuid(),current_setting('test.ai_space')::uuid,null,null,null,
  'get_daily_briefing')->>'error','not_found','workspace mismatches rejected');
select is(public.ai_intel(current_setting('test.ai_owner')::uuid,current_setting('test.ai_space')::uuid,
  null,gen_random_uuid(),null,'get_daily_briefing')->>'error','conflict','reservation cannot be forged');
update private.ai_catalog set tiers=array['free'] where tool='get_monthly_summary';
select is(pg_temp.inspect_report('get_monthly_summary')->>'tool','get_monthly_summary','server entitlement configurable');
select is((select count(*) from private.ai_usage where user_id=current_setting('test.ai_owner')::uuid),0::bigint,
  'direct reads do not charge');
select is((select count(*) from private.ai_messages where user_id=current_setting('test.ai_owner')::uuid),0::bigint,
  'direct reads create no transcript');
select * from finish();
rollback;
