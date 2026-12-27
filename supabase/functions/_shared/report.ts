export const purposes = {
  get_workspace_summary: 'Summarize workspace counts and recorded balances',
  get_client_summary: 'Count clients and summarize open work and deadlines',
  get_client_revenue: 'Rank recorded receipts and shares by client',
  get_client_outstanding_invoices: 'Group unpaid or late balances by client',
  get_project_summary: 'Review milestones, tasks and spending against budget',
  get_project_progress: 'Show completion by project',
  get_project_risks: 'Explain deadline and milestone risks',
  get_overdue_tasks: 'List open tasks past their due date',
  get_upcoming_tasks: 'List scheduled tasks by due date',
  get_tasks: 'List completed, high priority or grouped tasks',
  get_task_priorities: 'Suggest a task order with supporting priorities and dates',
  get_upcoming_deadlines: 'List pending project and task deadlines',
  get_invoice_summary: 'Separate issued, paid, pending and overdue invoices',
  get_outstanding_invoices: 'List unpaid sent invoices',
  get_overdue_invoices: 'List late sent invoices',
  get_revenue_summary: 'Sum paid invoices by payment date',
  compare_revenue_periods: 'Compare receipts with the preceding period',
  get_expense_summary: 'Sum recorded expenses by date',
  get_expense_breakdown: 'Rank expense categories within each currency',
  compare_expense_periods: 'Compare expenses with the preceding period',
  get_net_income_summary: 'Estimate recorded receipts less expenses',
  get_financial_trends: 'Show monthly recorded payments and expenses',
  get_business_insights: 'Explain current business signals and possible next steps',
  get_daily_briefing: 'Review today’s tasks and pending deadlines',
  get_weekly_briefing: 'Review the current Monday to Sunday week',
  get_monthly_summary: 'Review monthly financial performance and workspace activity',
} as const;
export type Tool = keyof typeof purposes;
export type Direct =
  'get_daily_briefing' | 'get_weekly_briefing' | 'get_monthly_summary' | 'get_business_insights';
export const direct: Direct[] = [
  'get_daily_briefing',
  'get_business_insights',
  'get_weekly_briefing',
  'get_monthly_summary',
];
export const currencies = ['USD', 'ZAR', 'EUR', 'GBP', 'CAD', 'AUD'];
export const categories = ['Software', 'Equipment', 'Travel', 'Marketing', 'Office', 'Other'];
export const filters = [
  'all',
  'open',
  'overdue',
  'due',
  'today',
  'high',
  'done',
  'group',
  'milestones',
  'active',
  'week',
];
export interface Scope {
  tool: Tool;
  currency?: string;
  category?: string;
  clientId?: string;
  projectId?: string;
  from?: string;
  to?: string;
  filter?: string;
}
export interface Link {
  kind: 'client' | 'project' | 'invoice';
  id: string;
}
export interface Insight {
  type: string;
  severity: 'attention' | 'review' | 'info';
  evidence: string;
  period: string;
  reason: string;
  next: string;
}
export interface Finding {
  title: string;
  detail: string;
  money?: { currency: string; total: string };
  percent?: number;
  comparison?: { previous: string; change: string; from: string; to: string; rate: number | null };
  link?: Link;
  insight?: Insight;
}
export interface Report {
  topic: 'report';
  title: string;
  period: string;
  asOf: string;
  scope: Scope;
  rows: Finding[];
  note: string;
}

export const isDay = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export const uuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const text = (v: unknown, max = 320) =>
  typeof v === 'string' && v.length <= max && !/[^\x20-\uffff]|[\u202a-\u202e\u2066-\u2069]/.test(v);
export function scopeOf(value: unknown): Scope {
  const s = value as Scope;
  if (
    !s ||
    !Object.hasOwn(purposes, s.tool) ||
    Object.keys(s).some(
      (k) => !['tool', 'currency', 'category', 'clientId', 'projectId', 'from', 'to', 'filter'].includes(k),
    ) ||
    (s.currency !== undefined && !currencies.includes(s.currency)) ||
    (s.category !== undefined && !categories.includes(s.category)) ||
    (s.filter !== undefined && !filters.includes(s.filter)) ||
    (s.clientId !== undefined && !uuid(s.clientId)) ||
    (s.projectId !== undefined && !uuid(s.projectId)) ||
    ((s.from !== undefined || s.to !== undefined) &&
      (!isDay(s.from) ||
        !isDay(s.to) ||
        s.from > s.to ||
        Date.parse(s.to) - Date.parse(s.from) > 366 * 86400000))
  ) {
    throw Error('Invalid report scope');
  }
  return s;
}

export function reportOf(value: unknown): Report {
  const r = value as Report;
  if (
    r?.topic !== 'report' ||
    !text(r.title, 120) ||
    !text(r.period) ||
    !text(r.note) ||
    !isDay(r.asOf) ||
    !Array.isArray(r.rows) ||
    r.rows.length > 40
  )
    throw Error('Invalid report');
  scopeOf(r.scope);
  for (const row of r.rows) {
    const i = row?.insight;
    const comparison = row?.comparison;
    if (
      comparison !== undefined &&
      (!row.money ||
        !isDay(comparison.from) ||
        !isDay(comparison.to) ||
        comparison.from > comparison.to ||
        !/^\d{1,40}\.\d\d$/.test(comparison.previous) ||
        !/^-?\d{1,40}\.\d\d$/.test(comparison.change) ||
        (comparison.rate !== null && !Number.isFinite(comparison.rate)))
    )
      throw Error('Invalid comparison');
    if (
      !text(row?.title) ||
      !text(row.detail) ||
      (row.money !== undefined &&
        (!currencies.includes(row.money.currency) ||
          typeof row.money.total !== 'string' ||
          !/^-?\d{1,40}\.\d\d$/.test(row.money.total))) ||
      (row.percent !== undefined &&
        (!Number.isFinite(row.percent) || row.percent < 0 || row.percent > 100)) ||
      (row.link !== undefined &&
        (!uuid(row.link.id) || !['client', 'invoice', 'project'].includes(row.link.kind))) ||
      (i !== undefined &&
        (!text(i.type, 60) ||
          !['review', 'info', 'attention'].includes(i.severity) ||
          !text(i.evidence) ||
          !text(i.period) ||
          !text(i.reason) ||
          !text(i.next)))
    )
      throw Error('Invalid finding');
  }
  return r;
}
