create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  due_date date,
  priority text not null default 'Normal',
  notes text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint tasks_name_not_blank check (length(btrim(name)) between 1 and 200),
  constraint tasks_priority_check check (priority in ('Normal', 'High', 'Low'))
);

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  position integer not null default 0,
  due_date date,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint milestones_name_not_blank check (length(btrim(name)) between 1 and 200),
  constraint milestones_position_check check (position >= 0),
  constraint milestones_project_position_key unique (project_id, position)
);

