-- Beta-only overlay. Never include this file in shared migrations.
begin;
create schema beta_access;
revoke all on schema beta_access from public, anon, authenticated;
grant usage on schema beta_access to supabase_auth_admin;

create table beta_access.invited (
  email text primary key check (email = lower(btrim(email)) and position('@' in email) > 1)
);
alter table beta_access.invited enable row level security;
revoke all on beta_access.invited from public, anon, authenticated;
grant select on beta_access.invited to supabase_auth_admin;
create policy auth_invites on beta_access.invited for select to supabase_auth_admin using (true);

create function beta_access.before_signup(event jsonb) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select case when exists (
    select 1 from beta_access.invited
    where email = lower(event #>> '{user,email}')
  ) then '{}'::jsonb
  else '{"error":{"http_code":403,"message":"Registration is restricted to invited beta accounts."}}'::jsonb end
$$;
revoke all on function beta_access.before_signup(jsonb) from public, anon, authenticated;
grant execute on function beta_access.before_signup(jsonb) to supabase_auth_admin;
commit;
