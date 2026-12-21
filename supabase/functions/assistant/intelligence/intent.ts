import { categories, currencies, isDay, scopeOf, type Scope, type Tool } from '../../_shared/report.ts';
import { clean, type Entity, type Source, ToolError } from './data.ts';

export type RequestTool = Tool | 'resume' | 'compare';
const spending = /\b(expenses?|spend|spent|spending|costs?)\b/;
const revenue = /\b(paid|earn(?:ed|ings)?|revenue|income|receipts?|payments? received)\b/;
const client = /\b(clients?|customers?|contribut\w*|highest.paying|concentration)\b/;
const comparison = /compar|change|month.to.month|vs\.?|versus|increase|decrease/;
const unpaid = /\b(unpaid|outstanding|owe[ds]?|receivables?|overdue (?:payments?|invoices?))\b/;
const datePattern = /\b\d{4}-\d\d-\d\d\b/g;
const unsupportedMonth =
  /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/;
const category = (q: string) => categories.find((c) => new RegExp('\\b' + c + '\\b', 'i').test(q));
const codes = (q: string) => [
  ...new Set(
    q
      .toUpperCase()
      .match(/\b[A-Z]{3}\b/g)
      ?.filter((c) => currencies.includes(c)),
  ),
];

// Only user messages enter this router. No record text or provider output can select a tool.
export function intent(prompt: string): RequestTool | undefined {
  const q = prompt.toLowerCase();
  const period =
    /last month|last week|this week|yesterday|today|year|since|\d{4}[-/]/.test(q) ||
    (unsupportedMonth.test(q) && (spending.test(q) || revenue.test(q)));
  if (/business insights?|what needs attention|business alerts/.test(q)) return 'get_business_insights';
  if (/weekly (brief|review|summary|report)|summari[sz]e my week/.test(q)) return 'get_weekly_briefing';
  if (/monthly (business|brief|review|summary|report)|business.*(month|perform)|month.*business/.test(q))
    return 'get_monthly_summary';
  if (/daily (brief|review|summary|report)|schedule today|work on today|plan my day/.test(q))
    return 'get_daily_briefing';
  if (/workspace summary|business overview|summari[sz]e my workspace/.test(q))
    return 'get_workspace_summary';
  if (/\b(unpaid|outstanding|owed)\b/.test(q) && period && !client.test(q) && !/\bfor\b/.test(q))
    return 'get_outstanding_invoices';
  if (unpaid.test(q) && /\bfor (?!last|this month|\d)/.test(q)) return 'get_client_outstanding_invoices';
  if (client.test(q) || /\b(owe me|owes me|from [a-z]+.*(?:client|studio))\b/.test(q)) {
    if (unpaid.test(q) || /overdue|owes?/.test(q)) return 'get_client_outstanding_invoices';
    if (revenue.test(q) || /paying|contribut|concentration|top|highest/.test(q))
      return 'get_client_revenue';
    return 'get_client_summary';
  }
  if (/trend|historical|past (?:six|6) months/.test(q)) return 'get_financial_trends';
  if (/net (?:recorded )?income|profit|revenue (?:minus|less) expenses/.test(q))
    return 'get_net_income_summary';
  if (comparison.test(q))
    return spending.test(q)
      ? 'compare_expense_periods'
      : revenue.test(q)
        ? 'compare_revenue_periods'
        : 'compare';
  if (/invoic|overdue payment/.test(q)) {
    if (/overdue|\blate\b|past due/.test(q)) return 'get_overdue_invoices';
    if (/attention|performance|summary|issued|invoiced|due soon|paid and unpaid/.test(q))
      return 'get_invoice_summary';
    if (unpaid.test(q) && period) return 'get_outstanding_invoices';
    if (/\bpaid\b/.test(q)) return 'get_revenue_summary';
  }
  if (/\bproject(s)? (health|overview)|summary of (?:my )?project/.test(q)) return 'get_project_summary';
  if (/milestone|budget/.test(q))
    return /incomplete|unfinished/.test(q) ? 'get_project_risks' : 'get_project_summary';
  if (/project/.test(q)) {
    if (/tasks? (?:in|for|on) |this project|that project/.test(q) && /task/.test(q)) return 'get_tasks';
    if (/risk|attention|approach|overdue|work on|first|late|due soon/.test(q)) return 'get_project_risks';
    if (!/tasks?/.test(q) && /summar|my .+ project|project (?!progress|status|deadlines?)\S+/.test(q))
      return 'get_project_summary';
  }
  if (/overdue tasks?.*(today|this week)/.test(q)) return 'get_overdue_tasks';
  if (/high.priority|completed|group.*task|tasks by project|productivity|workload|work have i/.test(q))
    return 'get_tasks';
  if (/prioriti[sz]|priorities|order my tasks|focus first/.test(q)) return 'get_task_priorities';
  if (/plan my week|upcoming tasks|tasks.*(today|week|upcoming)|today.*tasks/.test(q))
    return 'get_upcoming_tasks';
  if (/categor|where.*spend|spend.*most|breakdown/.test(q)) return 'get_expense_breakdown';
  if (spending.test(q) && (period || category(q))) return 'get_expense_summary';
  if (revenue.test(q) && /\bfrom (?!last|this|\d)/.test(q)) return 'get_client_revenue';
  if (revenue.test(q) && period) return 'get_revenue_summary';
  if (/^(?:and |what about )?(?:the )?(?:same|other) (?:one|ones)\??$/.test(q)) return 'resume';
  if (period || /that project|that client|this one|that category|^this month\b/.test(q) || category(q))
    return 'resume';
  return undefined;
}

export const shift = (d: string, n: number) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const first = (d: string) => d.slice(0, 7) + '-01';
export const monday = (d: string) => shift(d, -((new Date(d).getUTCDay() + 6) % 7));

function entity(rows: Entity[], q: string, prior: string | undefined, required: boolean, follow: boolean) {
  const quoted = q.match(/["“]([^"”]+)["”]/)?.[1];
  const matches = rows.filter((r) => {
    const name = clean(r.name).toLowerCase();
    return quoted ? name === quoted : (' ' + q.replace(/[?!,]/g, ' ') + ' ').includes(' ' + name + ' ');
  });
  if (matches.length > 1) throw new ToolError('ambiguous');
  if (matches.length === 1) return matches[0].id;
  if (quoted) throw new ToolError('clarify');
  if (/what about (?!this|that|the |last |today|yesterday|zar|eur|usd|gbp|cad|aud)/.test(q))
    throw new ToolError('clarify');
  if (prior && follow) {
    if (!rows.some((r) => r.id === prior)) throw new ToolError('not_found');
    return prior;
  }
  if (required) throw new ToolError('clarify');
}

export function resolve(d: Source, prompt: string, regen: boolean): Scope {
  const q = prompt.toLowerCase(),
    tool = d.tool,
    prev = d.prior;
  if (/\bother (one|ones)\b/.test(q)) throw new ToolError('clarify');
  if (regen && prev?.tool === tool) return scopeOf(prev);
  if (prev?.clientId && tool === 'compare_revenue_periods' && /compare that|compare those/.test(q))
    throw new ToolError('clarify');
  // Bare date, category and currency refinements keep the prior scope. A new
  // standalone question starts fresh even inside the same conversation.
  const follow =
    /that|those|only|again|refresh|them|this client|this project|what about|compare|contribut/.test(q) ||
    intent(q) === 'resume' ||
    /^(?:and |just )?(?:usd|zar|eur|gbp|cad|aud)\W*$/.test(q);
  const scope: Scope = { tool };
  const dates = q.match(datePattern) ?? [];
  const base = first(d.today);
  if (dates.length) {
    if (dates.length > 2 || !dates.every(isDay)) throw new ToolError('invalid_range');
    scope.from = dates[0];
    scope.to = dates[1] ?? (q.includes('since') ? d.today : dates[0]);
  } else if (/last month/.test(q) && !comparison.test(q)) {
    scope.to = shift(base, -1);
    scope.from = first(scope.to);
  } else if (/last week/.test(q)) {
    scope.from = shift(monday(d.today), -7);
    scope.to = shift(scope.from, 6);
  } else if (/this week|weekly productivity/.test(q)) {
    scope.from = monday(d.today);
    scope.to = d.today;
  } else if (/today|yesterday/.test(q) && /revenue|income|expense|invoice/.test(tool)) {
    scope.from = scope.to = q.includes('yesterday') ? shift(d.today, -1) : d.today;
  } else if (/this year/.test(q)) {
    scope.from = d.today.slice(0, 4) + '-01-01';
    scope.to = d.today;
  } else if (
    /last year|\d{4}[-/]/.test(q) ||
    (unsupportedMonth.test(q) && /revenue|income|expense|invoice/.test(tool))
  ) {
    throw new ToolError('invalid_range');
  } else if (follow && prev?.from && !/this month/.test(q)) {
    scope.from = prev.from;
    scope.to = prev.to;
  }
  if (
    scope.from &&
    (scope.from > scope.to! ||
      scope.to! > d.today ||
      Date.parse(scope.to!) - Date.parse(scope.from) > 366 * 86400000)
  )
    throw new ToolError('invalid_range');
  if (/revenue|expense|income|invoice|trend/.test(tool)) {
    const matches = codes(q);
    if (matches.length > 1) throw new ToolError('clarify');
    const currency = matches[0] ?? (follow && !/all currencies/.test(q) ? prev?.currency : null);
    if (currency) scope.currency = currency;
  }
  if (tool.includes('expense')) {
    const value = category(q) ?? (follow && !/all categories/.test(q) ? prev?.category : null);
    if (value) scope.category = value;
    else if (/that category/.test(q)) throw new ToolError('clarify');
  }
  if (tool.startsWith('get_client')) {
    const required =
      /\b(this|that|for|from) (?:the )?client\b|\bclient (?!revenue|concentration|contributes|contributed|owes|summary|projects|deadlines|balances|ranking|invoices|with)\w+|\b(?:from|for) (?!\d|last|this month|this week|my clients|each client|all|the month)/.test(
        q,
      );
    const id = entity(
      d.clients,
      q,
      prev?.clientId,
      required,
      follow && !/which clients|all clients/.test(q),
    );
    if (id) scope.clientId = id;
  }
  if (
    tool === 'get_project_summary' ||
    tool === 'get_project_risks' ||
    tool === 'get_project_progress' ||
    tool === 'get_tasks'
  ) {
    const id = entity(
      d.projects,
      q,
      prev?.projectId,
      /this project|that project|my .+ project\b|tasks? (?:in|for|on) .+ project\b|project (?!progress|summary|status|health|budget|risk|analysis|deadlines|milestones)\w+/.test(
        q,
      ),
      follow,
    );
    if (id) scope.projectId = id;
  }
  if (tool === 'get_tasks' && /today|daily productivity/.test(q)) scope.from = scope.to = d.today;
  const filter = /overdue|late payments/.test(q)
    ? 'overdue'
    : /incomplete milestones|unfinished milestones/.test(q)
      ? 'milestones'
      : /unfinished|unresolved|open work/.test(q)
        ? 'open'
        : /active clients/.test(q)
          ? 'active'
          : /upcoming|approach/.test(q)
            ? 'due'
            : /high.priority/.test(q)
              ? 'high'
              : /completed|productivity/.test(q)
                ? 'done'
                : /group|by project/.test(q)
                  ? 'group'
                  : /today/.test(q)
                    ? 'today'
                    : /week/.test(q)
                      ? 'week'
                      : follow && prev?.tool === tool
                        ? prev.filter
                        : undefined;
  if (filter) scope.filter = filter;
  if (
    tool === 'get_client_revenue' &&
    !scope.from &&
    (/this month/.test(q) ||
      (follow && (prev?.tool === 'get_revenue_summary' || prev?.tool === 'compare_revenue_periods')))
  ) {
    scope.from = base;
    scope.to = d.today;
  }
  return scopeOf(scope);
}
