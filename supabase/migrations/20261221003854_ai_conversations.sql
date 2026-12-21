-- Preserve Phase 01 transcripts. Older assistant replies have no verified snapshot.
alter table private.ai_messages add column snapshot jsonb
  check (snapshot is null or (role = 'assistant' and jsonb_typeof(snapshot) = 'object'
    and snapshot ?& array['topic','asOf','rows'] and jsonb_typeof(snapshot->'rows') = 'array'));
grant update(snapshot), delete on private.ai_messages to service_role;
grant delete on private.ai_conversations to service_role;

-- Keep quota and replay protection after erasure. Never retain a title or prompt in usage.
alter table private.ai_usage add column erased_at timestamptz;
alter table private.ai_usage add constraint ai_usage_thread_or_erased check (
  (erased_at is null and (status <> 'succeeded' or conversation_id is not null))
  or (erased_at is not null and conversation_id is null and status <> 'pending')
);
-- Replace only the old check after validating the stricter replacement. No rows are removed.
alter table private.ai_usage drop constraint ai_usage_check1;

-- RLS-scoped reads. Search covers titles and message bodies across the entire workspace.
create function public.ai_threads(p_workspace uuid,p_conversation uuid,p_query text,
  p_offset integer,p_before bigint,p_request uuid)
returns jsonb language plpgsql stable security invoker set search_path = pg_catalog as $$
declare
  threads jsonb;
  messages jsonb;
  receipt jsonb;
begin
  if not private.owns_workspace(p_workspace) or (p_conversation is not null and not exists (
    select from private.ai_conversations where workspace_id=p_workspace and id=p_conversation
  )) then return jsonb_build_object('error','not_found'); end if;
  if p_request is not null then
    select jsonb_build_object('state',case
      when erased_at is not null then 'deleted'
      when status='pending' and created_at <= now()-interval '60 seconds' then 'failed'
      else status end,'conversationId',conversation_id) into receipt
    from private.ai_usage where workspace_id=p_workspace and request_id=p_request;
    return coalesce(receipt,jsonb_build_object('state','unknown'));
  end if;

  select coalesce(jsonb_agg(q order by updated_at desc,id),'[]') into threads from (
    select c.id,c.title,c.updated_at from private.ai_conversations c
    where c.workspace_id=p_workspace and (coalesce(p_query,'')='' or
      strpos(lower(c.title),lower(left(p_query,100)))>0 or exists (
        select from private.ai_messages m where m.conversation_id=c.id
          and m.workspace_id=c.workspace_id and m.user_id=c.user_id
          and strpos(lower(m.content),lower(left(p_query,100)))>0))
    order by c.updated_at desc,c.id limit 31 offset greatest(0,p_offset)
  ) q;
  select coalesce(jsonb_agg(to_jsonb(q) - 'seq' order by seq),'[]') into messages from (
    select m.id seq,m.id::text id,m.request_id,m.created_at,m.role,m.content,m.snapshot,u.provider
    from private.ai_messages m join private.ai_usage u using (user_id,request_id)
    where m.workspace_id=p_workspace and m.conversation_id=p_conversation
      and (p_before is null or m.id<p_before)
    order by m.id desc limit 41
  ) q;
  return jsonb_build_object('conversations',threads - 30,'hasMore',jsonb_array_length(threads)>30,
    'title',(select title from private.ai_conversations where workspace_id=p_workspace and id=p_conversation),
    'messages',case when jsonb_array_length(messages)>40 then messages - 0 else messages end,
    'hasOlder',jsonb_array_length(messages)>40);
end;
$$;
revoke all on function public.ai_threads(uuid,uuid,text,integer,bigint,uuid) from public,anon,authenticated;
grant execute on function public.ai_threads(uuid,uuid,text,integer,bigint,uuid) to authenticated;

-- The service verifies the caller first. Only return activity counts and the server's own limits.
create function public.ai_overview(p_user uuid,p_workspace uuid)
returns jsonb language plpgsql stable security invoker set search_path = pg_catalog as $$
declare
  today date := (now() at time zone 'Africa/Johannesburg')::date;
  first_day date := date_trunc('month',today::timestamp)::date;
  start_utc timestamp := date_trunc('month',now() at time zone 'UTC');
  summary jsonb;
begin
  if not exists (select from public.workspaces where id=p_workspace and owner_id=p_user)
    then return jsonb_build_object('error','not_found'); end if;
  select jsonb_build_object('tier',l.tier,'limit',l.monthly,'enabled',coalesce(a.enabled,true),
    'resetAt',(start_utc+interval '1 month') at time zone 'UTC',
    'used',(select count(*) from private.ai_usage where user_id=p_user
      and created_at >= start_utc at time zone 'UTC'
      and (status='succeeded' or (status='pending' and created_at>now()-interval '60 seconds'))))
  into summary from private.ai_limits l left join private.ai_access a on a.user_id=p_user
    where l.tier=coalesce(a.tier,'free');

  return jsonb_build_object('usage',summary,
    'plans',(select jsonb_object_agg(tier,monthly) from private.ai_limits),
    'activity',jsonb_build_object(
      'outstanding',(select count(*) from public.invoices where workspace_id=p_workspace and status='Sent'),
      'revenue',(select count(*) from public.invoices where workspace_id=p_workspace and status='Paid'
        and paid_on between first_day and today),
      'expenses',(select count(*) from public.expenses where workspace_id=p_workspace
        and expense_date between first_day and today),
      'progress',(select count(*) from public.projects where workspace_id=p_workspace),
      'overdue',(select count(*) from public.tasks t join public.projects p on p.id=t.project_id
        where p.workspace_id=p_workspace and p.status<>'Completed' and not t.done and t.due_date<today),
      'deadlines',(select count(*) from public.projects where workspace_id=p_workspace
        and status<>'Completed' and due_date between today and today+6) +
        (select count(*) from public.tasks t join public.projects p on p.id=t.project_id
          where p.workspace_id=p_workspace and p.status<>'Completed' and not t.done
            and t.due_date between today and today+6)
    ));
end;
$$;
revoke all on function public.ai_overview(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ai_overview(uuid,uuid) to service_role;

create function public.ai_manage(p_user uuid,p_workspace uuid,p_conversation uuid,p_action text,p_title text)
returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  perform 1 from private.ai_conversations where workspace_id=p_workspace
    and user_id=p_user and id=p_conversation for update;
  if not found then return jsonb_build_object('error','not_found'); end if;
  if p_action='rename' and length(btrim(p_title)) between 1 and 100 then
    update private.ai_conversations set title=btrim(p_title),updated_at=now()
      where id=p_conversation and user_id=p_user and workspace_id=p_workspace;
  elsif p_action='delete' then
    if exists(select from private.ai_usage where user_id=p_user and conversation_id=p_conversation
        and status='pending' and created_at>now()-interval '60 seconds')
      then return jsonb_build_object('error','conflict'); end if;
    delete from private.ai_messages where workspace_id=p_workspace and user_id=p_user
      and conversation_id=p_conversation;
    update private.ai_usage set conversation_id=null,erased_at=now(),
      status=case when status='pending' then 'failed' else status end,finished_at=coalesce(finished_at,now())
      where workspace_id=p_workspace and user_id=p_user and conversation_id=p_conversation;
    delete from private.ai_conversations where id=p_conversation and user_id=p_user and workspace_id=p_workspace;
  else return jsonb_build_object('error','invalid'); end if;
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.ai_manage(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ai_manage(uuid,uuid,uuid,text,text) to service_role;

-- Resolve follow-ups under the same per-owner lock as the Phase 01 reservation.
-- Previous prompts are bounded, and prior amounts are never reused as financial facts.
create function public.ai_begin(p_user uuid,p_workspace uuid,p_conversation uuid,p_request uuid,
  p_provider text,p_topic text,p_source uuid)
returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  previous jsonb;
  original text;
  resolved text := p_topic;
  reserved jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  if not exists (select from public.workspaces where id=p_workspace and owner_id=p_user)
    then return jsonb_build_object('error','not_found'); end if;
  select coalesce(jsonb_agg(q order by q.seq desc),'[]') into previous from (
    select m.id seq,left(u.content,300) prompt,m.snapshot->>'topic' topic
    from private.ai_messages m join private.ai_messages u using(workspace_id,user_id,conversation_id,request_id)
    where m.user_id=p_user and m.workspace_id=p_workspace and m.conversation_id=p_conversation
      and m.role='assistant' and u.role='user' and (p_source is null or m.request_id=p_source)
    order by m.id desc limit 3
  ) q;
  if p_source is not null then
    select content into original from private.ai_messages where user_id=p_user
      and workspace_id=p_workspace and conversation_id=p_conversation and request_id=p_source and role='user';
    if original is null or previous->0->>'topic' is null then return jsonb_build_object('error','not_found'); end if;
  end if;
  if p_source is not null or p_topic='previous' then
    resolved := coalesce(previous->0->>'topic','general');
  end if;
  reserved := public.ai_reserve(p_user,p_workspace,p_conversation,p_request,p_provider,resolved);
  if reserved ? 'error' then return reserved; end if;
  return reserved || jsonb_build_object('context',previous,'topic',resolved,'original',original);
end;
$$;
revoke all on function public.ai_begin(uuid,uuid,uuid,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.ai_begin(uuid,uuid,uuid,uuid,text,text,uuid) to service_role;

-- The snapshot and the pair commit in the same transaction. Provider text cannot supply this JSON.
create function public.ai_complete(p_user uuid,p_workspace uuid,p_request uuid,p_prompt text,
  p_answer text,p_snapshot jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  result jsonb;
  stamp timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  result := public.ai_finish(p_user,p_workspace,p_request,p_prompt,p_answer);
  if result ? 'error' then return result; end if;
  update private.ai_messages set snapshot=p_snapshot
    where user_id=p_user and workspace_id=p_workspace and request_id=p_request and role='assistant'
    returning created_at into strict stamp;
  return result || jsonb_build_object('createdAt',stamp);
end;
$$;
revoke all on function public.ai_complete(uuid,uuid,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.ai_complete(uuid,uuid,uuid,text,text,jsonb) to service_role;
