create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  name text not null,
  category text not null default 'Software',
  amount numeric(18, 2) not null,
  currency text not null default 'USD',
  expense_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint expenses_name_not_blank check (length(btrim(name)) between 1 and 300),
  constraint expenses_category_check check (length(btrim(category)) between 1 and 100),
  constraint expenses_amount_check check (amount > 0),
  constraint expenses_currency_check check (private.is_iso4217_currency(currency)),
  constraint expenses_workspace_id_id_key unique (workspace_id, id),
  constraint expenses_project_same_workspace_fk
    foreign key (workspace_id, project_id)
    references public.projects (workspace_id, id)
    on delete set null (project_id)
);

