begin;
select plan(18);

insert into auth.users (id,email,raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1','ai-a@example.test','{"tier":"premium"}'),
  ('00000000-0000-0000-0000-0000000000e2','ai-b@example.test','{}');
select set_config('test.ai_user','00000000-0000-0000-0000-0000000000e1',true);
select set_config('test.ai_workspace',(select id::text from public.workspaces
  where owner_id = current_setting('test.ai_user')::uuid),true);

select is((select array_agg(relname::text order by relname) from pg_class where relnamespace = 'private'::regnamespace
  and relname like 'ai_%' and relkind = 'r' and relrowsecurity),
  array['ai_access','ai_catalog','ai_conversations','ai_limits','ai_messages','ai_usage'],
  'RLS on all AI tables');
select ok(not has_table_privilege('authenticated','private.ai_access','UPDATE')
  and not has_table_privilege('authenticated','private.ai_limits','UPDATE')
  and not has_table_privilege('authenticated','private.ai_usage','INSERT')
  and not has_table_privilege('authenticated','private.ai_messages','INSERT')
  and not has_table_privilege('anon','private.ai_messages','SELECT'),'clients cannot forge usage, plans or messages');
select ok(not has_function_privilege('anon','public.ai_history(uuid,uuid)','execute')
  and not has_function_privilege('authenticated','private.ai_facts(uuid,text,date)','execute')
  and not has_function_privilege('authenticated','public.ai_reserve(uuid,uuid,uuid,uuid,text,text)','execute')
  and not has_function_privilege('authenticated','public.ai_finish(uuid,uuid,uuid,text,text)','execute'),
  'no direct authenticated access to privileged RPCs');

-- Exercise a one-slot tier with a failed, expired and completed request.
update private.ai_limits set monthly = 1 where tier = 'free';
create function pg_temp.reserve_ai(n integer) returns jsonb language sql as $$
  select public.ai_reserve(current_setting('test.ai_user')::uuid,
    current_setting('test.ai_workspace')::uuid,null,md5(n::text)::uuid,'mock','general');
$$;
create function pg_temp.finish_ai(n integer,answer text) returns jsonb language sql as $$
  select public.ai_finish(current_setting('test.ai_user')::uuid,
    current_setting('test.ai_workspace')::uuid,md5(n::text)::uuid,'Question',answer);
$$;
select is(pg_temp.reserve_ai(1)->'usage','{"tier":"free","used":1,"limit":1}'::jsonb,
  'metadata cannot grant a paid tier and server configuration applies');
select is(pg_temp.reserve_ai(2)->>'error','month_limit','in-flight work reserves capacity');
select is(pg_temp.finish_ai(1,null)->>'error','failed','provider failure recorded');
select is((select count(*) from private.ai_conversations where user_id = current_setting('test.ai_user')::uuid),
  0::bigint,'no empty thread on provider failure');
select is(pg_temp.reserve_ai(2)#>>'{usage,used}','1','failed requests release quota');
update private.ai_usage set created_at = now() - interval '61 seconds'
  where user_id = current_setting('test.ai_user')::uuid and status = 'pending';
select is(pg_temp.reserve_ai(3)#>>'{usage,used}','1','expired reservations are reclaimed');
select is(pg_temp.finish_ai(2,'Stale answer')->>'error','conflict','late reply cannot append');
select ok(pg_temp.finish_ai(3,'Reply') ? 'conversationId','successful reply creates a thread');

set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.ai_user'),true);
select is((select count(*) from private.ai_messages),2::bigint,'owner reads exactly one pair');
select is((select count(*) from private.ai_usage),3::bigint,'owner sees both failures and one success');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000e2',true);
select is((select count(*) from private.ai_messages) + (select count(*) from private.ai_usage)
  + (select count(*) from private.ai_conversations),0::bigint,'second account cannot read any first-account data');

reset role;
update private.ai_usage set created_at = date_trunc('month',now(),'UTC') - interval '1 second'
  where user_id = current_setting('test.ai_user')::uuid and status = 'succeeded';
select is(pg_temp.reserve_ai(4)#>>'{usage,used}','1','previous UTC calendar month excluded');
select is(pg_temp.finish_ai(4,'Reply')->>'error',null,'new month accepts a new turn');
insert into private.ai_access values (current_setting('test.ai_user')::uuid,'premium',true);
delete from auth.users where id = current_setting('test.ai_user')::uuid;
select is((select count(*) from private.ai_messages where user_id = current_setting('test.ai_user')::uuid)
  + (select count(*) from private.ai_conversations where user_id = current_setting('test.ai_user')::uuid),
  0::bigint,'account deletion cascades to messages and conversations');
select is((select count(*) from private.ai_usage where user_id = current_setting('test.ai_user')::uuid)
  + (select count(*) from private.ai_access where user_id = current_setting('test.ai_user')::uuid),
  0::bigint,'account deletion cascades to usage and overrides');

select * from finish();
rollback;
