-- AI Phase 01. Only the Edge runtime can reserve turns or persist messages.
-- Keep application data outside PostgREST's exposed schemas.
create table private.ai_limits (
  tier text primary key check (tier in ('free','pro','premium')),
  monthly integer not null check (monthly between 0 and 100000),
  per_minute integer not null default 10 check (per_minute between 1 and 1000)
);
insert into private.ai_limits (tier, monthly) values ('free',5), ('pro',50), ('premium',150);

create table private.ai_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null references private.ai_limits(tier),
  enabled boolean not null default true
);
create index ai_access_tier on private.ai_access(tier);

create table private.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, user_id) references public.workspaces(id, owner_id) on delete cascade,
  unique (workspace_id, user_id, id)
);
create index ai_recent on private.ai_conversations (user_id, updated_at desc, id);

create table private.ai_usage (
  workspace_id uuid not null,
  user_id uuid not null,
  request_id uuid not null,
  conversation_id uuid,
  provider text not null check (provider in ('mock','openai')),
  tier text not null references private.ai_limits(tier),
  status text not null default 'pending' check (status in ('pending','succeeded','failed')),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (user_id, request_id),
  foreign key (workspace_id, user_id) references public.workspaces(id, owner_id) on delete cascade,
  foreign key (workspace_id, user_id, conversation_id)
    references private.ai_conversations(workspace_id, user_id, id) on delete cascade,
  unique (workspace_id, user_id, conversation_id, request_id),
  check ((status = 'pending') = (finished_at is null)),
  check (status <> 'succeeded' or conversation_id is not null)
);
create index ai_usage_window on private.ai_usage (user_id, created_at desc);
create index ai_usage_tier on private.ai_usage(tier);

create table private.ai_messages (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  user_id uuid not null,
  conversation_id uuid not null,
  request_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (length(btrim(content)) between 1 and
    case when role = 'user' then 2000 else 6000 end),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, user_id, conversation_id, request_id)
    references private.ai_usage(workspace_id, user_id, conversation_id, request_id) on delete cascade,
  unique (workspace_id, user_id, conversation_id, request_id, role)
);
create index ai_transcript on private.ai_messages (user_id, conversation_id, id desc);

alter table private.ai_access enable row level security;
alter table private.ai_limits enable row level security;
alter table private.ai_usage enable row level security;
alter table private.ai_messages enable row level security;
alter table private.ai_conversations enable row level security;

revoke all on private.ai_access, private.ai_limits, private.ai_usage,
  private.ai_messages, private.ai_conversations from public, anon, authenticated, service_role;
grant select on private.ai_access, private.ai_limits to service_role;
grant select, insert, update on private.ai_usage, private.ai_conversations to service_role;
grant select, insert on private.ai_messages to service_role;
grant usage on sequence private.ai_messages_id_seq to service_role;
grant select on private.ai_messages, private.ai_conversations, private.ai_usage to authenticated;

create policy ai_conversations_owner on private.ai_conversations for select to authenticated
  using (user_id = (select auth.uid()) and private.owns_workspace(workspace_id));
create policy ai_messages_owner on private.ai_messages for select to authenticated
  using (user_id = (select auth.uid()) and private.owns_workspace(workspace_id));
create policy ai_usage_owner on private.ai_usage for select to authenticated
  using (user_id = (select auth.uid()) and private.owns_workspace(workspace_id));

-- The invoker is the signed-in user. RLS also covers the history join.
create function public.ai_history(p_workspace uuid, p_conversation uuid)
returns jsonb language plpgsql stable security invoker set search_path = pg_catalog as $$
begin
  if not private.owns_workspace(p_workspace) or (p_conversation is not null and not exists (
    select 1 from private.ai_conversations where workspace_id = p_workspace and id = p_conversation
  )) then return jsonb_build_object('error','not_found'); end if;
  return jsonb_build_object(
    'conversations', coalesce((select jsonb_agg(c order by c.updated_at desc,c.id) from (
      select id, title, updated_at from private.ai_conversations
      where workspace_id = p_workspace order by updated_at desc,id limit 30
    ) c),'[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) - 'id' order by m.id) from (
      select m.id, m.role, m.content, m.created_at, u.provider
      from private.ai_messages m join private.ai_usage u using (user_id,request_id)
      where m.workspace_id = p_workspace and m.conversation_id = p_conversation
      order by m.id desc limit 40
    ) m),'[]'::jsonb)
  );
end;
$$;
revoke all on function public.ai_history(uuid,uuid) from public, anon, authenticated;
grant execute on function public.ai_history(uuid,uuid) to authenticated;

-- Only supply facts for the requested topic. Keep exact numeric totals as strings.
create function private.ai_facts(w uuid, topic text, today date)
returns jsonb language plpgsql stable security invoker set search_path = pg_catalog as $$
declare
  first_day date := date_trunc('month',today::timestamp)::date;
  facts jsonb;
begin
  if topic in ('outstanding','revenue') then
    -- Match ledger.ts: round lines, discount, then tax on the discounted subtotal.
    with bills as (
      select i.id, i.currency, i.discount_percentage, i.tax_percentage,
             coalesce(sum(round(l.quantity * l.rate,2)),0) subtotal
      from public.invoices i left join public.invoice_items l on l.invoice_id = i.id
      where i.workspace_id = w and
       ((topic = 'outstanding' and i.status = 'Sent') or
        (topic = 'revenue' and i.status = 'Paid' and i.paid_on between first_day and today))
      group by i.id
    ), net as (
      select currency, tax_percentage, subtotal - round(subtotal * discount_percentage / 100,2) base from bills
    )
    select jsonb_agg(t order by currency) into facts from (
      select currency, count(*) count, sum(base + round(base * tax_percentage / 100,2))::text total
      from net group by currency
    ) t;
  elsif topic = 'expenses' then
    select jsonb_agg(t order by currency) into facts from (
      select currency, count(*) count, sum(amount)::text total from public.expenses
      where workspace_id = w and expense_date between first_day and today group by currency
    ) t;
  elsif topic = 'progress' then
    select jsonb_agg(t order by name,id) into facts from (
      select p.name, p.id, p.status, count(t.id) tasks, count(t.id) filter (where t.done) done
      from public.projects p left join public.tasks t on t.project_id = p.id
      where p.workspace_id = w group by p.id order by p.name,p.id limit 8
    ) t;
  elsif topic in ('overdue','deadlines') then
    with dates as (
      select t.name, p.name project, t.due_date due, t.id
      from public.tasks t join public.projects p on p.id = t.project_id
      where p.workspace_id = w and not t.done and p.status <> 'Completed'
      union all
      select p.name, null, p.due_date, p.id from public.projects p
      where topic = 'deadlines' and p.workspace_id = w and p.status <> 'Completed'
    )
    select jsonb_agg(t order by due,id) into facts from (
      select * from dates where case when topic = 'overdue' then due < today
        else due between today and today + 6 end order by due,id limit 8
    ) t;
  end if;
  return jsonb_build_object('asOf',today,'rows',coalesce(facts,'[]'::jsonb));
end;
$$;
revoke all on function private.ai_facts(uuid,text,date) from public, anon, authenticated;
grant execute on function private.ai_facts(uuid,text,date) to service_role;

-- Serialize reservations per verified account, including simultaneous requests on different devices.
create function public.ai_reserve(
  p_user uuid, p_workspace uuid, p_conversation uuid, p_request uuid, p_provider text, p_topic text
) returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  plan private.ai_limits%rowtype;
  used integer;
  month_start timestamptz := date_trunc('month',now(),'UTC');
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  if not exists (select from public.workspaces where id = p_workspace and owner_id = p_user)
    or (p_conversation is not null and not exists (
      select from private.ai_conversations where workspace_id = p_workspace
        and user_id = p_user and id = p_conversation
    )) then return jsonb_build_object('error','not_found'); end if;

  select l.* into plan from private.ai_limits l left join private.ai_access a on a.user_id = p_user
    where l.tier = coalesce(a.tier,'free') and coalesce(a.enabled,true);
  if not found then return jsonb_build_object('error','disabled'); end if;

  update private.ai_usage set status = 'failed', finished_at = now()
    where user_id = p_user and status = 'pending' and created_at <= now() - interval '60 seconds';
  if exists (select from private.ai_usage where user_id = p_user and
     (request_id = p_request or (conversation_id = p_conversation and status = 'pending')))
    then return jsonb_build_object('error','conflict'); end if;
  if (select count(*) from private.ai_usage where user_id = p_user
        and created_at > now() - interval '60 seconds') >= plan.per_minute
    then return jsonb_build_object('error','rate_limit'); end if;
  select count(*) into used from private.ai_usage where user_id = p_user
    and created_at >= month_start and status <> 'failed';
  if used >= plan.monthly then return jsonb_build_object('error','month_limit'); end if;

  insert into private.ai_usage(workspace_id,user_id,conversation_id,request_id,provider,tier)
    values (p_workspace,p_user,p_conversation,p_request,p_provider,plan.tier);
  return jsonb_build_object(
    'facts',private.ai_facts(p_workspace,p_topic,(now() at time zone 'Africa/Johannesburg')::date),
    'usage',jsonb_build_object('tier',plan.tier,'limit',plan.monthly,'used',used+1)
  );
end;
$$;
revoke all on function public.ai_reserve(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ai_reserve(uuid,uuid,uuid,uuid,text,text) to service_role;

-- Missing reply means failure. A timed out or replayed request cannot append a partial turn.
create function public.ai_finish(
  p_user uuid, p_workspace uuid, p_request uuid, p_prompt text, p_answer text
) returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  turn private.ai_usage%rowtype;
  conversation uuid;
begin
  select * into turn from private.ai_usage where user_id = p_user and workspace_id = p_workspace
    and request_id = p_request and status = 'pending' for update;
  if not found then return jsonb_build_object('error','conflict'); end if;
  if p_answer is null or turn.created_at <= now() - interval '60 seconds' then
    update private.ai_usage set status = 'failed', finished_at = now()
      where user_id = p_user and request_id = p_request;
    return jsonb_build_object('error','failed');
  end if;
  conversation := turn.conversation_id;
  if conversation is null then
    insert into private.ai_conversations (workspace_id,user_id,title)
      values (p_workspace,p_user,left(p_prompt,100)) returning id into conversation;
  else
    update private.ai_conversations set updated_at = now() where id = conversation
      and workspace_id = p_workspace and user_id = p_user;
  end if;
  update private.ai_usage set status = 'succeeded', finished_at = now(), conversation_id = conversation
    where user_id = p_user and request_id = p_request;
  insert into private.ai_messages (workspace_id,user_id,conversation_id,request_id,role,content)
    values (p_workspace,p_user,conversation,p_request,'user',p_prompt),
           (p_workspace,p_user,conversation,p_request,'assistant',p_answer);
  return jsonb_build_object('conversationId',conversation);
end;
$$;
revoke all on function public.ai_finish(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ai_finish(uuid,uuid,uuid,text,text) to service_role;
