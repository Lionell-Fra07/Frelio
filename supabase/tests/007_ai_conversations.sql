begin;
select plan(16);

insert into auth.users (id,email,raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1','thread-a@example.test','{}'),
  ('00000000-0000-0000-0000-0000000000f2','thread-b@example.test','{}');
select set_config('test.owner','00000000-0000-0000-0000-0000000000f1',true);
select set_config('test.space',(select id::text from public.workspaces
  where owner_id = current_setting('test.owner')::uuid),true);
select ok(not has_function_privilege('authenticated','public.ai_manage(uuid,uuid,uuid,text,text)','execute')
  and not has_function_privilege('authenticated','public.ai_overview(uuid,uuid)','execute')
  and not has_function_privilege('authenticated','public.ai_begin(uuid,uuid,uuid,uuid,text,text,uuid)','execute')
  and not has_function_privilege('authenticated','public.ai_complete(uuid,uuid,uuid,text,text,jsonb)','execute'),
  'verified server alone controls management, context and snapshots');
select ok(not has_function_privilege('anon','public.ai_threads(uuid,uuid,text,integer,bigint,uuid)','execute')
  and not has_column_privilege('authenticated','private.ai_messages','snapshot','update'),
  'anonymous search and snapshot forgery blocked');

create function pg_temp.reserve_thread(n integer, thread uuid) returns jsonb language sql as $$
  select public.ai_begin(current_setting('test.owner')::uuid,current_setting('test.space')::uuid,
    thread,md5(n::text)::uuid,'mock','progress',null);
$$;
create function pg_temp.reply_thread(n integer) returns jsonb language sql as $$
  select public.ai_complete(current_setting('test.owner')::uuid,current_setting('test.space')::uuid,
    md5(n::text)::uuid,repeat('x',350),'Reply','{"topic":"progress","asOf":"2026-12-21","rows":[]}');
$$;
create function pg_temp.erase_thread() returns jsonb language sql as $$
  select public.ai_manage(current_setting('test.owner')::uuid,current_setting('test.space')::uuid,
    current_setting('test.thread')::uuid,'delete',null);
$$;
select is(pg_temp.reserve_thread(1,null)->'context','[]'::jsonb,'empty context on a new conversation');
select set_config('test.thread',pg_temp.reply_thread(1)->>'conversationId',true);
do $$
begin
  for n in 2..4 loop
    perform pg_temp.reserve_thread(n,current_setting('test.thread')::uuid);
    perform pg_temp.reply_thread(n);
  end loop;
end;
$$;
select set_config('test.context', (pg_temp.reserve_thread(5,current_setting('test.thread')::uuid)->'context')::text,true);
select is(jsonb_array_length(current_setting('test.context')::jsonb),3,'only three previous prompts');
select is(length(current_setting('test.context')::jsonb->0->>'prompt'),300,'context prompt length cap');
select is(pg_temp.erase_thread()->>'error','conflict','pending work prevents deletion');
select ok(pg_temp.reply_thread(5) ? 'createdAt','in-flight response still finishes');
select is((select count(*) from private.ai_messages where conversation_id=current_setting('test.thread')::uuid
  and snapshot is not null),5::bigint,'five assistant snapshots stored');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000f2',true);
set local role authenticated;
select is(public.ai_threads(current_setting('test.space')::uuid,null,'Reply',0,null,null)->>'error',
  'not_found','another account cannot search this workspace');
reset role;
select is(pg_temp.erase_thread()->>'ok','true','delete succeeds after completion');
select is((select count(*) from private.ai_messages where conversation_id=current_setting('test.thread')::uuid),
  0::bigint,'messages and snapshots erased');
select is((select count(*) from private.ai_conversations where id=current_setting('test.thread')::uuid),
  0::bigint,'title erased');
select is((select count(*) from private.ai_usage where user_id=current_setting('test.owner')::uuid
  and conversation_id is null and erased_at is not null and status='succeeded'),5::bigint,
  'unlinked usage retains all charges');
select is(pg_temp.reserve_thread(1,null)->>'error','conflict','replays remain blocked after deletion');
select is(pg_temp.reserve_thread(6,null)->>'error','month_limit','deletion cannot restore capacity');
delete from auth.users where id=current_setting('test.owner')::uuid;
select is((select count(*) from private.ai_usage where user_id=current_setting('test.owner')::uuid),
  0::bigint,'account removal still clears unlinked usage');
select * from finish();
rollback;
