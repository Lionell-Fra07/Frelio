-- Only administrator-controlled policy data. No authenticated write privileges.
create table private.ai_catalog (
  tool text primary key,
  tiers text[] not null check (tiers <@ array['free','pro','premium']),
  sections text not null check (sections ~ '^[cptie]+$'),
  direct boolean not null
);
alter table private.ai_catalog enable row level security;
revoke all on private.ai_catalog from public, anon, authenticated, service_role;
grant select on private.ai_catalog to service_role;
insert into private.ai_catalog values
  ('get_workspace_summary','{free,pro,premium}','cptie',false),
  ('get_client_summary','{pro,premium}','cpt',false),
  ('get_client_revenue','{pro,premium}','ci',false),
  ('get_client_outstanding_invoices','{pro,premium}','ci',false),
  ('get_project_summary','{pro,premium}','cptei',false),
  ('get_project_progress','{free,pro,premium}','pt',false),
  ('get_project_risks','{pro,premium}','pt',false),
  ('get_overdue_tasks','{free,pro,premium}','pt',false),
  ('get_upcoming_tasks','{free,pro,premium}','pt',false),
  ('get_tasks','{free,pro,premium}','pt',false),
  ('get_task_priorities','{premium}','pt',false),
  ('get_upcoming_deadlines','{free,pro,premium}','pt',false),
  ('get_invoice_summary','{free,pro,premium}','i',false),
  ('get_outstanding_invoices','{free,pro,premium}','i',false),
  ('get_overdue_invoices','{free,pro,premium}','i',false),
  ('get_revenue_summary','{free,pro,premium}','i',false),
  ('compare_revenue_periods','{pro,premium}','i',false),
  ('get_expense_summary','{free,pro,premium}','e',false),
  ('get_expense_breakdown','{pro,premium}','e',false),
  ('compare_expense_periods','{pro,premium}','e',false),
  ('get_net_income_summary','{free,pro,premium}','ie',false),
  ('get_financial_trends','{premium}','ie',false),
  ('get_business_insights','{pro,premium}','cptie',true),
  ('get_daily_briefing','{free,pro,premium}','pti',true),
  ('get_weekly_briefing','{pro,premium}','ptie',true),
  ('get_monthly_summary','{premium}','cptie',true);

-- One decimal ledger calculation for earlier Phase 01 totals and new analyses.
create function private.ai_bills(w uuid, kind text, since_day date, through_day date)
returns table(id uuid, currency text, total numeric)
language sql stable security invoker set search_path = pg_catalog as $$
  with bills as (
    select i.id, i.currency, i.discount_percentage, i.tax_percentage,
      coalesce(sum(round(l.quantity*l.rate,2)),0) subtotal
    from public.invoices i left join public.invoice_items l on l.invoice_id=i.id
    where i.workspace_id=w and i.status in ('Sent','Paid') and
      (kind='all' or (kind='outstanding' and i.status='Sent') or
       (kind='revenue' and i.status='Paid' and i.paid_on between since_day and through_day))
    group by i.id
  ), net as (
    select id,currency,tax_percentage,subtotal-round(subtotal*discount_percentage/100,2) base from bills
  )
  select id,currency,base+round(base*tax_percentage/100,2) from net;
$$;
revoke all on function private.ai_bills(uuid,text,date,date) from public,anon,authenticated;
grant execute on function private.ai_bills(uuid,text,date,date) to service_role;

create or replace function private.ai_facts(w uuid, topic text, today date)
returns jsonb language plpgsql stable security invoker set search_path = pg_catalog as $$
declare
  first_day date := date_trunc('month',today::timestamp)::date;
  facts jsonb;
begin
  if topic in ('outstanding','revenue') then
    select jsonb_agg(t order by currency) into facts from (
      select currency,count(*) count,sum(total)::text total
      from private.ai_bills(w,topic,first_day,today) group by currency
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


-- One consistent snapshot per tool. Never return notes, contact details or descriptions.
create function public.ai_intel(p_user uuid,p_workspace uuid,p_conversation uuid,
  p_request uuid,p_source uuid,p_tool text)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $$
declare
  plan text;
  prior jsonb;
  chosen text := p_tool;
  spec private.ai_catalog%rowtype;
  result jsonb;
  dataset jsonb;
  cap constant integer := 2000;
begin
  if not exists(select from public.workspaces where owner_id=p_user and id=p_workspace)
    or (p_conversation is not null and not exists(select from private.ai_conversations
      where id=p_conversation and workspace_id=p_workspace and user_id=p_user))
    then return jsonb_build_object('error','not_found'); end if;
  select l.tier into plan from private.ai_limits l left join private.ai_access a on a.user_id=p_user
    where l.tier=coalesce(a.tier,'free') and coalesce(a.enabled,true);
  if not found then return jsonb_build_object('error','disabled'); end if;
  if p_request is not null and not exists(
    select from private.ai_usage where user_id=p_user and workspace_id=p_workspace
      and request_id=p_request and conversation_id is not distinct from p_conversation
      and status='pending' and created_at>now()-interval '60 seconds'
  ) then return jsonb_build_object('error','conflict'); end if;
  if p_conversation is not null then
    select coalesce(snapshot->'scope',jsonb_build_object('tool',case snapshot->>'topic'
      when 'revenue' then 'get_revenue_summary' when 'expenses' then 'get_expense_summary'
      when 'outstanding' then 'get_outstanding_invoices' when 'progress' then 'get_project_progress'
      when 'overdue' then 'get_overdue_tasks' when 'deadlines' then 'get_upcoming_deadlines' end,
      'currency',snapshot->>'currency'))
    into prior from private.ai_messages where user_id=p_user and workspace_id=p_workspace
      and conversation_id=p_conversation and role='assistant' and (p_source is null or request_id=p_source)
      order by id desc limit 1;
  end if;
  if p_source is not null or chosen='resume' then chosen:=prior->>'tool';
  elsif chosen='compare' then
    chosen:=case when prior->>'tool' in ('get_expense_summary','get_expense_breakdown','compare_expense_periods')
      then 'compare_expense_periods' when prior->>'tool' in ('get_revenue_summary','compare_revenue_periods','get_client_revenue')
      then 'compare_revenue_periods' end;
  end if;
  select * into spec from private.ai_catalog where tool=chosen;
  if not found then return jsonb_build_object('error','clarify'); end if;
  if not(plan=any(spec.tiers)) or (p_request is null and (not spec.direct or p_conversation is not null or p_source is not null))
    then return jsonb_build_object('error','entitlement'); end if;
  result:=jsonb_build_object('tool',chosen,'prior',prior,'today',(now() at time zone 'Africa/Johannesburg')::date);
  if strpos(spec.sections,'c')>0 then
    select jsonb_agg(x order by id) into dataset from (select id,name from public.clients
      where workspace_id=p_workspace limit cap+1) x;
    result:=result||jsonb_build_object('clients',coalesce(dataset,'[]'));
  end if;
  if strpos(spec.sections,'p')>0 then
    with milestones as (
      select m.project_id,count(*) milestones,count(*) filter(where m.completed) achieved,
        min(m.due_date) filter(where not m.completed) milestone_due
      from public.project_milestones m join public.projects p on p.id=m.project_id
      where p.workspace_id=p_workspace group by m.project_id
    )
    select jsonb_agg(x order by id) into dataset from (
      select p.id,p.name,p.client_id,p.status,p.due_date due,p.priority,p.currency,p.budget::text budget,
        coalesce(milestones,0) milestones,coalesce(achieved,0) achieved,milestone_due
      from public.projects p left join milestones m on p.id=m.project_id
      where p.workspace_id=p_workspace limit cap+1) x;
    result:=result||jsonb_build_object('projects',coalesce(dataset,'[]'));
  end if;
  if strpos(spec.sections,'t')>0 then
    select jsonb_agg(x order by id) into dataset from (
      select t.id,t.name,t.project_id,t.priority,t.done,t.due_date due
      from public.tasks t join public.projects p on p.id=t.project_id where p.workspace_id=p_workspace limit cap+1) x;
    result:=result||jsonb_build_object('tasks',coalesce(dataset,'[]'));
  end if;
  if strpos(spec.sections,'i')>0 then
    select jsonb_agg(x order by id) into dataset from (
      select i.id,i.client_id,i.project_id,i.number,i.status,i.issue_date issued,i.due_date due,
        i.paid_on paid,b.currency,b.total::text total
      from private.ai_bills(p_workspace,'all',null,null) b join public.invoices i on i.id=b.id
      where i.workspace_id=p_workspace limit cap+1) x;
    result:=result||jsonb_build_object('invoices',coalesce(dataset,'[]'));
  end if;
  if strpos(spec.sections,'e')>0 then
    select jsonb_agg(x order by id) into dataset from (select id,project_id,category,expense_date as "day",
      currency,amount::text total from public.expenses where workspace_id=p_workspace limit cap+1) x;
    result:=result||jsonb_build_object('expenses',coalesce(dataset,'[]'));
  end if;
  if exists(select from jsonb_each(result - 'prior' - 'tool' - 'today') where jsonb_array_length(value)>cap)
    then return jsonb_build_object('error','too_large'); end if;
  return result;
end;
$$;
revoke all on function public.ai_intel(uuid,uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.ai_intel(uuid,uuid,uuid,uuid,uuid,text) to service_role;
