-- Cover the full owner FK and expose the exact one-to-one key to schema tools.
-- Keep the original single-column uniqueness on workspace_id as well.
alter table public.profiles
  add constraint profiles_workspace_owner_key unique (workspace_id, id);
