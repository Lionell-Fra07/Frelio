-- Run via scripts/verify-beta-local.ps1 after approving invited@example.test twice.
do $$
begin
  if has_schema_privilege('anon','beta_access','usage')
     or has_schema_privilege('authenticated','beta_access','usage')
     or has_table_privilege('authenticated','beta_access.invited','insert')
     or has_function_privilege('anon','beta_access.before_signup(jsonb)','execute')
  then raise exception 'Unexpected client access'; end if;
end $$;
set local role supabase_auth_admin;
do $$
begin
  if beta_access.before_signup('{"user":{"email":"INVITED@example.test"}}') is distinct from '{}'::jsonb
     or beta_access.before_signup('{"user":{"email":"other@example.test"}}') #>> '{error,http_code}' is distinct from '403'
     or beta_access.before_signup('{"user":{"email":"invited+other@example.test","user_metadata":{"email":"invited@example.test"}}}') #>> '{error,http_code}' is distinct from '403'
     or beta_access.before_signup('{}') #>> '{error,http_code}' is distinct from '403'
  then raise exception 'Invalid hook decision'; end if;
end $$;
rollback;
