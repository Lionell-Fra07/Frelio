create table public.workspace_preferences (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  appearance text not null default 'System',
  deadline_reminders boolean not null default true,
  invoice_reminders boolean not null default true,
  payment_notifications boolean not null default true,
  last_seen_activity_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint workspace_preferences_appearance_check check (appearance in ('System', 'Light', 'Dark'))
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null,
  title text not null,
  entity_id uuid,
  occurred_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  constraint activity_events_kind_check check (kind in ('project', 'client', 'invoice', 'expense', 'task')),
  constraint activity_events_title_not_blank check (length(btrim(title)) between 1 and 300)
);

insert into public.workspace_preferences (workspace_id)
select id from public.workspaces
on conflict (workspace_id) do nothing;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  new_workspace_id uuid;
begin
  insert into public.workspaces (owner_id)
  values (new.id)
  on conflict (owner_id) do update
    set updated_at = timezone('utc', now())
  returning id into new_workspace_id;

  insert into public.profiles (id, workspace_id, name, email)
  values (
    new.id,
    new_workspace_id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      ''
    ),
    coalesce(new.email, '')
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = timezone('utc', now());

  insert into public.workspace_preferences (workspace_id)
  values (new_workspace_id)
  on conflict (workspace_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

