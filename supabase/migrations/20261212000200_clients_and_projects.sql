create table public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  company text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint clients_name_not_blank check (length(btrim(name)) between 1 and 200),
  constraint clients_workspace_id_id_key unique (workspace_id, id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  client_id uuid,
  name text not null,
  description text not null default '',
  start_date date not null default current_date,
  due_date date,
  currency text not null default 'USD',
  budget numeric(18, 2) not null default 0,
  status text not null default 'Planning',
  priority text not null default 'Normal',
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint projects_name_not_blank check (length(btrim(name)) between 1 and 200),
  constraint projects_currency_check check (private.is_iso4217_currency(currency)),
  constraint projects_budget_check check (budget >= 0),
  constraint projects_status_check check (status in ('Active', 'Planning', 'Completed', 'On hold')),
  constraint projects_priority_check check (priority in ('Normal', 'High', 'Low')),
  constraint projects_dates_check check (due_date is null or due_date >= start_date),
  constraint projects_workspace_id_id_key unique (workspace_id, id),
  constraint projects_client_same_workspace_fk
    foreign key (workspace_id, client_id)
    references public.clients (workspace_id, id)
    on delete set null (client_id)
);

