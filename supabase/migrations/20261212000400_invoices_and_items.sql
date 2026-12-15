create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  client_id uuid,
  project_id uuid,
  number text not null,
  issue_date date not null default current_date,
  due_date date not null,
  paid_on date,
  status text not null default 'Draft',
  currency text not null default 'USD',
  discount_percentage numeric(5, 2) not null default 0,
  tax_percentage numeric(5, 2) not null default 0,
  billing_client_name text not null default '',
  billing_client_company text not null default '',
  billing_client_email text not null default '',
  billing_client_phone text not null default '',
  billing_client_address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint invoices_number_not_blank check (length(btrim(number)) between 1 and 80),
  constraint invoices_dates_check check (due_date >= issue_date),
  constraint invoices_status_check check (status in ('Draft', 'Sent', 'Paid')),
  constraint invoices_paid_on_check check ((status = 'Paid') = (paid_on is not null)),
  constraint invoices_currency_check check (private.is_iso4217_currency(currency)),
  constraint invoices_discount_check check (discount_percentage between 0 and 100),
  constraint invoices_tax_check check (tax_percentage between 0 and 100),
  constraint invoices_workspace_id_id_key unique (workspace_id, id),
  constraint invoices_client_same_workspace_fk
    foreign key (workspace_id, client_id)
    references public.clients (workspace_id, id)
    on delete set null (client_id),
  constraint invoices_project_same_workspace_fk
    foreign key (workspace_id, project_id)
    references public.projects (workspace_id, id)
    on delete set null (project_id),
  constraint invoices_workspace_number_key unique (workspace_id, number)
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  name text not null,
  quantity numeric(12, 3) not null,
  rate numeric(18, 2) not null,
  position integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint invoice_items_name_not_blank check (length(btrim(name)) between 1 and 300),
  constraint invoice_items_quantity_check check (quantity > 0),
  constraint invoice_items_rate_check check (rate >= 0),
  constraint invoice_items_position_check check (position >= 0),
  constraint invoice_items_invoice_position_key unique (invoice_id, position)
);

