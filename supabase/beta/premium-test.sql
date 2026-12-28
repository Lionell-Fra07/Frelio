-- Run inside the local invitation overlay transaction before access-test.sql.
do $$
declare
  owner_id_test uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  space uuid;
  req uuid := gen_random_uuid();
  expiry timestamptz := now()+interval '1 hour';
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id_test,'premium@example.test',null),(other_id,'other@example.test',now());
  insert into beta_access.invited values ('premium@example.test');
  select id into strict space from public.workspaces where owner_id=owner_id_test;
  foreach other_id in array array[other_id, owner_id_test] loop
    begin
      perform beta_access.set_assistant_premium(other_id,expiry);
      raise exception using errcode='23514', message='Ineligible user accepted';
    exception when raise_exception then null;
    end;
  end loop;
  update auth.users set email_confirmed_at=now() where id=owner_id_test;
  insert into private.ai_access(user_id,tier) values(owner_id_test,'pro');
  perform beta_access.set_assistant_premium(owner_id_test,expiry);
  perform set_config('test.beta_owner', owner_id_test::text,true);
  perform set_config('test.beta_space', space::text,true);
  perform set_config('test.beta_req', req::text,true);
  if has_function_privilege('authenticated','beta_access.set_assistant_premium(uuid,timestamptz)','execute')
     or has_function_privilege('service_role','beta_access.set_assistant_premium(uuid,timestamptz)','execute')
     or has_table_privilege('authenticated','private.ai_access','update,insert')
     or has_table_privilege('anon','private.beta_assistant_eligible','select')
  then raise exception 'Client privileges'; end if;
end $$;
set local role service_role;
do $$
declare
  u uuid := current_setting('test.beta_owner')::uuid;
  w uuid := current_setting('test.beta_space')::uuid;
  r uuid := current_setting('test.beta_req')::uuid;
begin
  if public.ai_overview(u,w)#>>'{usage,tier}' is distinct from 'premium'
     or public.ai_intel(u,w,null,null,null,'get_monthly_summary')->>'tool' is distinct from 'get_monthly_summary'
     or public.ai_overview(gen_random_uuid(),w)->>'error' is distinct from 'not_found'
     or public.ai_reserve(u,w,null,r,'mock','revenue')#>>'{usage,limit}' is distinct from '150'
  then raise exception 'Premium read or isolation failed'; end if;
  perform public.ai_finish(u,w,r,'Monthly revenue','Test');
end $$;
reset role;
do $$
declare
  u uuid := current_setting('test.beta_owner')::uuid;
  w uuid := current_setting('test.beta_space')::uuid;
begin
  update private.ai_access set beta_premium_until=now() where user_id=u;
  if public.ai_overview(u,w)#>>'{usage,tier}' is distinct from 'pro'
     or public.ai_intel(u,w,null,null,null,'get_monthly_summary')->>'error' is distinct from 'entitlement'
  then raise exception 'Expiration failed'; end if;
  perform beta_access.set_assistant_premium(u,now()+interval '1 day');
  perform beta_access.set_assistant_premium(u,null);
  if public.ai_overview(u,w)#>>'{usage,used}' is distinct from '1'
     or public.ai_overview(u,w)#>>'{usage,limit}' is distinct from '50'
  then raise exception 'Revocation or counter failed'; end if;
  update private.ai_access set enabled=false where user_id=u;
  begin
    perform beta_access.set_assistant_premium(u,now()+interval '1 day');
    raise exception using errcode='23514', message='Disabled account accepted';
  exception when raise_exception then null;
  end;
  if public.ai_overview(u,w)#>>'{usage,enabled}' is distinct from 'false'
  then raise exception 'Disabled account changed'; end if;
end $$;
