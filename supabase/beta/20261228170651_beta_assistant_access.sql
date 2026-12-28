-- Beta overlay only. Requires beta/access.sql. Run transactionally as postgres.
alter table private.ai_access add column beta_premium_until timestamptz
  check (isfinite(beta_premium_until));

-- Only confirmed, currently invited IDs. No Auth columns or invitation addresses
-- are granted to service_role. Clients have no access to either private view.
create view private.beta_assistant_eligible with (security_barrier=true) as
  select u.id from auth.users u join beta_access.invited i on lower(u.email)=i.email
  where u.email_confirmed_at is not null and not u.is_anonymous
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now());
create view private.ai_effective_access with (security_invoker=true) as
  select a.user_id, a.enabled,
    case when a.enabled and a.beta_premium_until > now() and e.id is not null
         then 'premium' else a.tier end as tier
  from private.ai_access a left join private.beta_assistant_eligible e on e.id=a.user_id;
revoke all on private.beta_assistant_eligible, private.ai_effective_access
  from public, anon, authenticated, service_role;
grant select on private.beta_assistant_eligible, private.ai_effective_access to service_role;

-- Founder-only SQL Editor operation. NULL revokes even after invitation removal.
create function beta_access.set_assistant_premium(target uuid, until_at timestamptz)
returns void language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if until_at is null then
    update private.ai_access set beta_premium_until=null where user_id=target;
    return;
  end if;
  if not isfinite(until_at) or until_at <= now() or
     not exists(select from private.beta_assistant_eligible where id=target)
  then raise exception 'Confirmed invited user and finite future expiry required'; end if;
  insert into private.ai_access(user_id,tier,beta_premium_until)
    values(target,'free',until_at)
    on conflict(user_id) do update set beta_premium_until=excluded.beta_premium_until
      where private.ai_access.enabled;
  if not found then raise exception 'Assistant disabled'; end if;
end $$;
revoke all on function beta_access.set_assistant_premium(uuid,timestamptz)
  from public, anon, authenticated, service_role, supabase_auth_admin;

-- Replace only the access join. Preserve the original owner, grants, quota
-- locks and workspace checks. Abort on unexpected schema drift.
do $$
declare
  fn regprocedure;
  definition text;
  needle constant text := 'left join private.ai_access a on';
begin
  foreach fn in array array[
    'public.ai_reserve(uuid,uuid,uuid,uuid,text,text)'::regprocedure,
    'public.ai_overview(uuid,uuid)'::regprocedure,
    'public.ai_intel(uuid,uuid,uuid,uuid,uuid,text)'::regprocedure
  ] loop
    definition := pg_get_functiondef(fn);
    if array_length(string_to_array(definition,needle),1) <> 2 then
      raise exception 'Unexpected plan lookup in %', fn;
    end if;
    execute replace(definition,needle,'left join private.ai_effective_access a on');
  end loop;
end $$;
