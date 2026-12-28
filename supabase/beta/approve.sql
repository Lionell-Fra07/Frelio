-- Run only in the glrvpyvyiprhsfyhuhzh beta SQL Editor as postgres.
-- Replace the empty string once. Never commit an actual address.
do $approve$
declare
  tester constant text := lower(btrim(''));
begin
  if tester !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$' then
    raise exception 'Supply one complete tester email address';
  end if;

  insert into beta_access.invited (email) values (tester)
    on conflict (email) do nothing;

  if beta_access.before_signup(jsonb_build_object('user', jsonb_build_object('email', tester)))
       is distinct from '{}'::jsonb then
    raise exception 'Invitation check failed';
  end if;
end
$approve$;
