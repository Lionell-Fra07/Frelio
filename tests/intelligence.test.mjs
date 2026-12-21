import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  argumentsFor,
  execute,
  registry,
  build,
} from '../supabase/functions/assistant/intelligence/registry.ts';
import { intent, resolve } from '../supabase/functions/assistant/intelligence/intent.ts';
import { readSource } from '../supabase/functions/assistant/intelligence/data.ts';
import { reportOf } from '../supabase/functions/_shared/report.ts';

const id = randomUUID(),
  project = randomUUID(),
  today = '2026-03-05';
const other = randomUUID();
const paid = (total, day, currency = 'USD', client_id = id) => ({
  id: randomUUID(),
  number: 'Service',
  status: 'Paid',
  currency,
  client_id,
  project_id: null,
  issued: '2025-10-01',
  due: '2026-01-15',
  paid: day,
  total,
});
const sent = (total, due) => ({ ...paid(total, null), status: 'Sent', due });
const expense = (total, day, category = 'Office') => ({
  id: randomUUID(),
  day,
  total,
  currency: 'USD',
  project_id: project,
  category,
});
const task = (name, due, priority = 'Normal', done = false) => ({
  id: randomUUID(),
  name,
  due,
  done,
  priority,
  project_id: project,
});
const data = {
  today,
  clients: [
    { id, name: 'Oak' },
    { id: other, name: 'Pine' },
  ],
  projects: [
    {
      id: project,
      name: 'Website',
      client_id: id,
      status: 'Active',
      priority: 'High',
      due: '2026-03-06',
      currency: 'USD',
      budget: '200.00',
      milestones: 3,
      achieved: 1,
      milestone_due: '2026-03-04',
    },
  ],
  tasks: [
    task('Later', '2026-03-07'),
    task('Urgent', '2026-03-04', 'High'),
    task('Today', today),
    task('Done', '2026-03-03', 'High', true),
    task('Overlap', '2026-03-07'),
    task('Undated', null),
  ],
  invoices: [
    paid('100.00', '2026-02-28'),
    paid('90.15', '2026-03-01'),
    paid('30.05', today, 'USD', other),
    paid('1000.50', today, 'ZAR'),
    paid('999.00', '2026-03-06'),
    sent('0.10', '2026-03-04'),
    sent('0.20', today),
  ],
  expenses: [
    expense('10.00', '2026-02-01'),
    expense('0.10', '2026-03-01'),
    expense('0.20', today),
    expense('12.20', today, 'Travel'),
  ],
};
const empty = { today, clients: [], projects: [], tasks: [], invoices: [], expenses: [] };
const report = (tool, options = {}) => build(data, { tool, ...options });
for (const spec of registry)
  test(
    'registered tool ' + spec.name + ' validates parameters and produces bounded typed results',
    async () => {
      const args = Object.fromEntries(spec.parameters.required.map((k) => [k, null]));
      assert.equal(spec.strict, true);
      assert.equal(spec.parameters.additionalProperties, false);
      if ('filter' in args) {
        assert.throws(() => argumentsFor(spec.name, { ...args, filter: 'all' }), /invalid/);
        for (const filter of spec.parameters.properties.filter.enum)
          argumentsFor(spec.name, { ...args, filter });
      }
      for (const source of [data, empty]) {
        let calls = 0;
        const output = await execute({ tool: spec.name, args }, async (tool) => {
          calls++;
          return { ...source, tool };
        });
        assert.equal(calls, 1);
        assert.equal(reportOf(output).scope.tool, spec.name);
        assert.ok(output.rows.length <= 40);
      }
      for (const extra of [{ sql: 'DROP' }, { userId: id }, { provider: 'mock' }, { tier: 'premium' }])
        assert.throws(() => argumentsFor(spec.name, { ...args, ...extra }));
      await assert.rejects(
        execute({ tool: spec.name, args }, async () => ({ error: 'entitlement' })),
        /entitlement/,
      );
    },
  );

test('financial period boundaries, zero comparisons, category ordering, trends and negative net amounts', () => {
  const comparison = report('compare_revenue_periods');
  assert.equal(comparison.rows[0].money.total, '120.20');
  assert.match(comparison.rows[0].title, /20.2%/);
  assert.match(comparison.rows[1].title, /No percentage baseline/);
  assert.match(comparison.rows[0].detail, /2026-02-01.*2026-02-28/);
  assert.equal(report('get_outstanding_invoices').rows[0].money.total, '0.30');
  assert.equal(report('get_overdue_invoices').rows[0].money.total, '0.10');
  assert.equal(report('get_expense_breakdown').rows[0].title, 'Travel');
  assert.equal(report('get_expense_summary', { category: 'Office' }).rows[0].money.total, '0.30');
  assert.equal(report('get_net_income_summary').rows[0].money.total, '107.70');
  assert.equal(
    build({ ...data, invoices: [] }, { tool: 'get_net_income_summary' }).rows[0].money.total,
    '-12.50',
  );
  assert.equal(report('get_financial_trends').rows[0].money.total, '120.20');
  assert.equal(
    report('get_revenue_summary', { from: today, to: today, currency: 'USD' }).rows[0].money.total,
    '30.05',
  );
  assert.equal(report('get_revenue_summary', { from: '2026-02-01', to: '2026-02-28' }).rows.length, 1);
  assert.throws(() => report('get_revenue_summary', { from: today, to: '2026-03-01' }));
  assert.throws(() => report('get_revenue_summary', { from: today, to: '2026-03-06' }));
});

test('client shares stay currency-specific, refer to owned IDs and use only current relations', () => {
  const clients = report('get_client_revenue', { from: '2026-03-01', to: today });
  assert.deepEqual(
    clients.rows.map((r) => r.percent),
    [75, 25, 100],
  );
  assert.equal(clients.rows[0].link.id, id);
  assert.equal(
    report('get_client_outstanding_invoices', { clientId: id, filter: 'overdue' }).rows[0].money.total,
    '0.10',
  );
  assert.equal(report('get_client_summary', { filter: 'active' }).rows.length, 2);
  assert.match(report('get_client_summary', { clientId: id }).rows[1].detail, /1 unfinished/);
  assert.throws(() => report('get_client_summary', { clientId: randomUUID() }), /not_found/);
  assert.throws(
    () =>
      resolve(
        {
          ...data,
          tool: 'get_client_summary',
          clients: [...data.clients, { id: randomUUID(), name: 'Oak' }],
        },
        'Client "Oak"',
        false,
      ),
    /ambiguous/,
  );
  assert.throws(
    () => resolve({ ...data, tool: 'get_client_revenue' }, 'Revenue from this client', false),
    /clarify/,
  );
});

test('risk signals use milestones, status and due dates. Task ordering excludes completed or closed work', () => {
  const r = report('get_project_risks').rows[0];
  assert.equal(r.percent, 17);
  assert.match(r.detail, /2 incomplete/);
  assert.match(report('get_project_summary').rows[0].detail, /Remaining 177.50/);
  assert.equal(report('get_task_priorities').rows[0].title, 'Urgent');
  assert.equal(report('get_overdue_tasks').rows.length, 1);
  assert.equal(report('get_upcoming_tasks', { filter: 'today' }).rows[0].title, 'Today');
  const closed = { ...data, projects: [{ ...data.projects[0], status: 'Completed' }] };
  assert.equal(build(closed, { tool: 'get_overdue_tasks' }).rows.length, 0);
  assert.equal(build(closed, { tool: 'get_project_risks' }).rows.length, 0);
  assert.throws(
    () =>
      readSource(
        { ...closed, tool: 'get_tasks', projects: [{ ...data.projects[0], status: 'Cancelled' }] },
        'pt',
      ),
    /incomplete/,
  );
});

test('insights contain a basis and next step, deduplicate and cover all signals', () => {
  assert.equal(
    report('get_business_insights').rows.some((r) => r.insight.type === 'revenue_change'),
    false,
    'a late-February payment cannot serve as a March 1–5 comparison baseline',
  );
  const rows = build(
    { ...data, invoices: [...data.invoices, paid('40.00', '2026-02-02')] },
    { tool: 'get_business_insights' },
  ).rows;
  const types = new Set(rows.map((r) => r.insight.type));
  for (const type of [
    'invoice_late',
    'invoice_due',
    'late_task',
    'project_due',
    'milestones',
    'expense_rise',
    'revenue_change',
    'overlap',
    'concentration',
  ])
    assert.ok(types.has(type), type);
  for (const x of rows)
    for (const k of ['period', 'reason', 'evidence', 'severity', 'next']) assert.ok(x.insight[k]);
  assert.equal(new Set(rows.map((r) => r.insight.type + r.money?.currency)).size, rows.length);
  assert.equal(build(empty, { tool: 'get_business_insights' }).rows.length, 0);
});

test('context revalidates references, category and calendar boundaries. Invalid and incomplete inputs fail closed', async () => {
  assert.equal(registry.length, 26);
  const tool = 'get_expense_summary';
  const prior = resolve({ ...data, tool }, 'Office expenses 2026-03-01 to 2026-03-05', false);
  assert.equal(resolve({ ...data, tool, prior }, 'Only USD', false).category, 'Office');
  assert.equal(resolve({ ...data, tool, prior }, 'Only USD', false).from, '2026-03-01');
  assert.throws(() => resolve({ ...data, tool }, '2026-02-29', false), /invalid_range/);
  assert.throws(
    () =>
      resolve({ ...data, tool: 'get_project_summary', prior: { projectId: other } }, 'This project', false),
    /not_found/,
  );
  assert.throws(() =>
    reportOf({
      ...report(tool),
      rows: [{ title: 'Fake', detail: '', money: { currency: 'USD', total: 'NaN' } }],
    }),
  );
  await assert.rejects(
    execute({ tool, args: { currency: null, from: null, to: null, category: null } }, async () => ({
      today,
      tool,
    })),
    /incomplete/,
  );
  await assert.rejects(
    execute({ tool: 'write_invoice', args: {} }, async () => assert.fail()),
    /invalid/,
  );
});

test('bare period and currency refinements retain the selected client and recheck ownership', () => {
  const tool = 'get_client_revenue';
  const prior = resolve({ ...data, tool }, 'Revenue from client Oak in USD this month', false);
  const feb = resolve({ ...data, tool, prior }, 'Last month?', false);
  assert.deepEqual(feb, { tool, clientId: id, currency: 'USD', from: '2026-02-01', to: '2026-02-28' });
  const zar = resolve({ ...data, tool, prior: feb }, 'ZAR', false);
  assert.deepEqual(zar, { ...feb, currency: 'ZAR' });
  assert.throws(() => resolve({ ...data, tool, prior, clients: [] }, 'Last month?', false), /not_found/);
  assert.throws(() => resolve({ ...data, tool }, 'Revenue in May', false), /invalid_range/);
});

test('project task follow-ups apply date and overdue filters inside the selected project', () => {
  const tool = 'get_tasks';
  const q = 'Which tasks are overdue for this project?';
  assert.equal(intent(q), tool);
  const scope = resolve(
    { ...data, tool, prior: { tool: 'get_project_summary', projectId: project } },
    q,
    false,
  );
  assert.equal(scope.projectId, project);
  assert.deepEqual(
    build(data, scope)
      .rows.slice(1)
      .map((x) => x.title),
    ['Urgent'],
  );
  const daily = resolve({ ...data, tool, prior: scope }, 'Tasks for this project today', false);
  assert.deepEqual(
    build(data, daily)
      .rows.slice(1)
      .map((x) => x.title),
    ['Today'],
  );
  assert.throws(() => resolve({ ...data, tool }, q, false), /clarify/);
});

test('deterministic question families select the intended tools', () => {
  for (const [question, tool] of Object.entries({
    'Which clients still owe me money?': 'get_client_outstanding_invoices',
    'Who are my highest-paying clients?': 'get_client_revenue',
    'Which clients have unfinished projects?': 'get_client_summary',
    'Summarize my website development project.': 'get_project_summary',
    'Which projects are at risk of missing deadlines?': 'get_project_risks',
    'What should I work on today?': 'get_daily_briefing',
    'Help me plan my week.': 'get_upcoming_tasks',
    'What should I prioritise?': 'get_task_priorities',
    'How much work have I completed this week?': 'get_tasks',
    'Compare my revenue with last month.': 'compare_revenue_periods',
    'Which invoices are overdue?': 'get_overdue_invoices',
    'What was my net income this month?': 'get_net_income_summary',
    'Where am I spending the most money?': 'get_expense_breakdown',
  }))
    assert.equal(intent(question), tool, question);
});
