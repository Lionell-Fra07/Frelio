import {
  purposes,
  reportOf,
  scopeOf,
  currencies,
  categories,
  type Tool,
  type Scope,
  type Report,
  type Finding,
} from '../../_shared/report.ts';
import { readSource, ToolError, clean, type Dataset } from './data.ts';
import { financial, range, month } from './finance.ts';
import { resolve, monday, shift, type RequestTool } from './intent.ts';
import { work, operations } from './work.ts';
import { briefing } from './briefings.ts';

const catalog = {
  get_workspace_summary: 'cptie',
  get_client_summary: 'cpt',
  get_client_revenue: 'ci',
  get_client_outstanding_invoices: 'ci',
  get_project_summary: 'cptei',
  get_project_progress: 'pt',
  get_project_risks: 'pt',
  get_overdue_tasks: 'pt',
  get_upcoming_tasks: 'pt',
  get_tasks: 'pt',
  get_task_priorities: 'pt',
  get_upcoming_deadlines: 'pt',
  get_invoice_summary: 'i',
  get_outstanding_invoices: 'i',
  get_overdue_invoices: 'i',
  get_revenue_summary: 'i',
  compare_revenue_periods: 'i',
  get_expense_summary: 'e',
  get_expense_breakdown: 'e',
  compare_expense_periods: 'e',
  get_net_income_summary: 'ie',
  get_financial_trends: 'ie',
  get_business_insights: 'cptie',
  get_daily_briefing: 'pti',
  get_weekly_briefing: 'ptie',
  get_monthly_summary: 'cptie',
} satisfies Record<Tool, string>;

const properties = {
  currency: { type: ['string', 'null'], enum: [...currencies, null] },
  category: { type: ['string', 'null'], enum: [...categories, null] },
  clientId: { type: ['string', 'null'], format: 'uuid' },
  projectId: { type: ['string', 'null'], format: 'uuid' },
  from: { type: ['string', 'null'], format: 'date' },
  to: { type: ['string', 'null'], format: 'date' },
  filter: { type: ['string', 'null'] },
};
const filterOptions: Partial<Record<Tool, string[]>> = {
  get_client_summary: ['open', 'active', 'due'],
  get_client_outstanding_invoices: ['overdue'],
  get_project_risks: ['milestones', 'overdue', 'due'],
  get_tasks: ['done', 'high', 'group', 'overdue', 'due'],
  get_upcoming_tasks: ['today', 'week'],
};
type Parameter = keyof typeof properties;
function params(tool: Tool): Parameter[] {
  const fields: Parameter[] = [];
  if (/^get_client/.test(tool)) fields.push('clientId');
  if (/^get_project|^get_tasks$/.test(tool)) fields.push('projectId');
  if (/expense/.test(tool)) fields.push('category');
  if (/revenue|expense|income|invoice|trends/.test(tool)) fields.push('currency', 'from', 'to');
  if (tool === 'get_tasks') fields.push('from', 'to');
  if (filterOptions[tool]) fields.push('filter');
  return fields;
}
// Disabled adapter can later expose these descriptors. Credentials and ownership never appear in arguments.
export const registry = (Object.keys(catalog) as Tool[]).map((name) => {
  const required = params(name);
  return {
    type: 'function',
    name,
    description: purposes[name],
    strict: true,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required,
      properties: Object.fromEntries(
        required.map((k) => [
          k,
          k === 'filter' ? { ...properties.filter, enum: [...filterOptions[name]!, null] } : properties[k],
        ]),
      ),
    },
  };
});

export function argumentsFor(tool: Tool, input: unknown) {
  if (!Object.hasOwn(catalog, tool) || !input || typeof input !== 'object' || Array.isArray(input))
    throw new ToolError('invalid');
  const keys = params(tool);
  if (Object.keys(input).length !== keys.length || !keys.every((k) => Object.hasOwn(input, k)))
    throw new ToolError('invalid');
  try {
    const scope = scopeOf({
      tool,
      ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== null)),
    });
    if (scope.filter && !filterOptions[tool]?.includes(scope.filter)) throw new ToolError('invalid');
    return scope;
  } catch {
    throw new ToolError('invalid');
  }
}

const headings: Partial<Record<Tool, string>> = {
  get_client_revenue: 'Client revenue',
  get_client_outstanding_invoices: 'Client balances',
  get_project_risks: 'Project health',
  get_task_priorities: 'Suggested priorities',
  get_business_insights: 'Business insights',
  get_daily_briefing: 'Daily briefing',
  get_weekly_briefing: 'Weekly briefing',
  get_monthly_summary: 'Monthly business summary',
  get_net_income_summary: 'Estimated net recorded income',
};
export function build(source: Dataset, scope: Scope): Report {
  const s = scopeOf(scope),
    tool = s.tool,
    today = source.today;
  if (s.to && s.to > today) throw new ToolError('invalid_range');
  const client = source.clients.find((c) => c.id === s.clientId);
  const project = source.projects.find((x) => x.id === s.projectId);
  if ((s.clientId && !client) || (s.projectId && !project)) throw new ToolError('not_found');
  const projects = source.projects.filter(
    (x) => (!client || x.client_id === client.id) && (!project || x.id === project.id),
  );
  const ids = new Set(projects.map((x) => x.id));
  const d = {
    today,
    projects,
    clients: client ? [client] : source.clients,
    tasks: source.tasks.filter((x) => ids.has(x.project_id)),
    invoices: source.invoices.filter(
      (x) => (!s.currency || x.currency === s.currency) && (!client || x.client_id === client.id),
    ),
    expenses: source.expenses.filter(
      (x) => (!s.currency || x.currency === s.currency) && (!s.category || x.category === s.category),
    ),
  };
  let p = s.from && s.to ? { from: s.from, to: s.to } : month(today);
  let period = range(p),
    note = '';
  let rows: Finding[];
  if (/briefing|business_insights|monthly_summary|workspace_summary/.test(tool)) {
    period =
      tool === 'get_weekly_briefing'
        ? range({ from: monday(today), to: shift(monday(today), 6) }) + ' · Through ' + today
        : tool === 'get_daily_briefing' || tool === 'get_business_insights'
          ? 'As of ' + today
          : period;
    rows = briefing(d, work(d), tool);
    note = 'Current status and selected records. Suggested priorities do not change your schedule.';
  } else if (/project|tasks|task_priorities|client_summary|deadlines/.test(tool)) {
    period = 'As of ' + today;
    if (tool === 'get_upcoming_tasks' || tool === 'get_upcoming_deadlines') {
      p = { from: today, to: s.filter === 'today' ? today : shift(today, 6) };
      period = range(p);
    }
    if (tool === 'get_tasks') {
      if (s.filter === 'done')
        note = 'Completion timestamps are unavailable. Counts use current status and the stated due dates.';
      if (s.from) period = 'Due ' + range(p);
    }
    if (tool === 'get_project_risks')
      note = 'Review signals based on open work and dates, not predictions.';
    if (tool === 'get_task_priorities')
      note =
        'Suggested order by overdue, today, upcoming, then other work. Priority breaks ties within each group.';
    rows = operations(d, s, p, work(d));
  } else {
    if (tool === 'get_client_revenue' && s.clientId) note = 'Payments for the selected client only.';
    if (tool === 'get_client_revenue' && !s.from) {
      p = { from: '0001-01-01', to: today };
      period = 'All payments through ' + today;
    }
    if (tool.includes('outstanding') || tool === 'get_overdue_invoices')
      period = 'As of ' + today + (s.from ? ' · Issued ' + range(p) : '');
    if (tool === 'get_financial_trends') period = 'Up to six months ending ' + p.to;
    if (tool.startsWith('compare_'))
      note = 'Current period versus the preceding period. A zero baseline has no percentage change.';
    rows = financial(d, s, p);
  }
  const qualifiers = [client?.name, project?.name, s.currency, s.category].filter((x): x is string => !!x);
  if (qualifiers.length) period += ' · ' + qualifiers.map(clean).join(' · ');
  const selected: Finding[] = [];
  let size = 0;
  for (const row of rows) {
    size += row.title.length + row.detail.length + (row.insight ? 450 : 60);
    if (size > 4800 || selected.length >= 40) break;
    selected.push(row);
  }
  if (selected.length < rows.length)
    note += ' Showing ' + selected.length + ' of ' + rows.length + ' results.';
  if (!rows.length) note = 'No matching records for this scope. ' + note;
  return reportOf({
    topic: 'report',
    title: headings[tool] ?? purposes[tool],
    asOf: today,
    scope: s,
    period,
    note: note.trim(),
    rows: selected,
  });
}

type Request = { tool: RequestTool; prompt: string; regenerate: boolean } | { tool: Tool; args: unknown };
// read is bound to an authenticated Edge request. It never comes from a model or a client.
export async function execute(
  request: Request,
  read: (tool: RequestTool) => Promise<unknown>,
): Promise<Report> {
  const args = 'args' in request ? argumentsFor(request.tool, request.args) : undefined;
  if (!Object.hasOwn(catalog, request.tool) && !['resume', 'compare'].includes(request.tool))
    throw new ToolError('invalid');
  const raw = (await read(request.tool)) as { error?: string; tool: Tool };
  if (raw?.error) throw new ToolError(raw.error);
  if (
    !raw ||
    !Object.hasOwn(catalog, raw.tool) ||
    (Object.hasOwn(catalog, request.tool) && raw.tool !== request.tool)
  )
    throw new ToolError('incomplete');
  const source = readSource(raw, catalog[raw.tool]);
  const scope = 'prompt' in request ? resolve(source, request.prompt, request.regenerate) : args!;
  return build(source, scope);
}
