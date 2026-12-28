-- Hosted beta has no default service_role SELECT on public tables.
-- Only the columns referenced by the invoker-only assistant RPCs.
grant select (id,owner_id) on public.workspaces to service_role;
grant select (id,workspace_id,name) on public.clients to service_role;
grant select (id,workspace_id,name,client_id,status,due_date,priority,currency,budget)
  on public.projects to service_role;
grant select (project_id,completed,due_date) on public.project_milestones to service_role;
grant select (id,name,project_id,priority,done,due_date) on public.tasks to service_role;
grant select (id,workspace_id,client_id,project_id,number,status,issue_date,due_date,paid_on,
  currency,discount_percentage,tax_percentage) on public.invoices to service_role;
grant select (invoice_id,quantity,rate) on public.invoice_items to service_role;
grant select (id,workspace_id,project_id,category,expense_date,currency,amount)
  on public.expenses to service_role;
