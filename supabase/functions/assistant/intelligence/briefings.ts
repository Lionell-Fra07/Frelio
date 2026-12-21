import type { Finding, Insight, Link, Tool } from '../../_shared/report.ts';
import { clean, type Dataset } from './data.ts';
import {
  comparisons,
  late,
  month,
  paid,
  pending,
  preceding,
  range,
  rankClients,
  spent,
  totals,
  type Period,
} from './finance.ts';
import { shift, monday } from './intent.ts';
import { rules, type Work } from './work.ts';

export function insights(d: Dataset, w: Work): Finding[] {
  const rows: Finding[] = [],
    today = d.today,
    end = shift(today, rules.horizon - 1),
    window = today + ' – ' + end;
  function add(
    type: string,
    title: string,
    detail: string,
    severity: Insight['severity'],
    evidence: string,
    period: string,
    reason: string,
    next: string,
    link?: Link,
    money?: Finding['money'],
  ) {
    rows.push({ title, detail, link, money, insight: { type, severity, evidence, period, reason, next } });
  }
  const past = late(d).sort((a, b) => a.due.localeCompare(b.due));
  const soon = pending(d)
    .filter((i) => i.due >= today && i.due <= end)
    .sort((a, b) => a.due.localeCompare(b.due));
  for (const bills of [past, soon])
    if (bills.length) {
      const overdue = bills === past,
        i = bills[0];
      add(
        overdue ? 'invoice_late' : 'invoice_due',
        overdue ? 'Overdue invoices' : 'Invoices due soon',
        bills.length + ' unpaid · Earliest due ' + i.due,
        overdue ? 'attention' : 'review',
        clean(i.number),
        overdue ? 'Before ' + today : window,
        overdue ? 'Sent and past the due date' : 'Sent and due within seven days',
        'Check payment status before following up.',
        { kind: 'invoice', id: i.id },
      );
    }
  const urgent = w.overdue
    .filter((t) => t.priority === 'High')
    .sort((a, b) => a.due!.localeCompare(b.due!));
  if (urgent.length)
    add(
      'late_task',
      'High priority tasks overdue',
      urgent.length + ' still open',
      'attention',
      clean(urgent[0].name) + ' · ' + urgent[0].due,
      'Before ' + today,
      'High priority and past due',
      'Review the earliest overdue task.',
      w.taskRow(urgent[0]).link,
    );
  const unfinished = w.open.filter((x) => x.milestones > x.achieved);
  if (unfinished.length)
    add(
      'milestones',
      'Incomplete milestones',
      unfinished.length + ' projects with remaining milestones',
      'info',
      clean(unfinished[0].name),
      today,
      'Incomplete milestones on unfinished projects',
      'Confirm the next deliverable.',
      w.dueRow(unfinished[0]).link,
    );
  if (w.upcoming.length)
    add(
      'project_due',
      'Projects due soon',
      w.upcoming.length + ' upcoming project deadlines',
      'review',
      clean(w.upcoming[0].name) + ' · ' + w.upcoming[0].due,
      window,
      'Unfinished project due within seven days',
      'Review outstanding tasks.',
      w.dueRow(w.upcoming[0]).link,
    );
  const byDay = new Map<string, ((typeof w.soon)[number] | (typeof w.upcoming)[number])[]>();
  for (const t of [...w.soon, ...w.upcoming]) {
    const day = byDay.get(t.due!) ?? [];
    day.push(t);
    byDay.set(t.due!, day);
  }
  const overlap = [...byDay].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0];
  if (overlap && overlap[1].length >= rules.overlap)
    add(
      'overlap',
      'Overlapping deadlines',
      overlap[1].length + ' deadlines together',
      'review',
      overlap[1]
        .slice(0, 2)
        .map((t) => clean(t.name))
        .join(' · '),
      overlap[0],
      'Several records share a due date',
      'Check the order of work. No capacity estimate is available.',
      'project_id' in overlap[1][0] ? w.taskRow(overlap[1][0]).link : w.dueRow(overlap[1][0]).link,
    );
  const current = month(today),
    start = preceding(current).from;
  const previous = {
    from: start,
    to: [shift(start, Number(today.slice(-2)) - 1), preceding(current).to].sort()[0],
  };
  for (const expense of [false, true]) {
    const adjustments = comparisons(d, current, expense, previous);
    for (const x of adjustments) {
      if (x.rate === undefined || x.rate === 0 || (expense && x.rate < rules.expenseRise)) continue;
      add(
        expense ? 'expense_rise' : 'revenue_change',
        expense ? 'Expense increase' : 'Recorded revenue change',
        x.row.detail,
        'review',
        x.rate + '% change',
        range(current),
        expense
          ? 'Increase of at least ' + rules.expenseRise + '%'
          : 'Receipts changed versus the same part of last month',
        expense ? 'Review expense categories.' : 'Check the timing of paid invoices.',
        undefined,
        x.row.money,
      );
    }
  }
  const seen = new Set<string>();
  for (const r of rankClients(d, paid(d, current))) {
    const currency = r.money!.currency;
    if (!r.link || seen.has(currency) || (r.percent ?? 0) < rules.concentration) continue;
    seen.add(currency);
    add(
      'concentration',
      'Client revenue concentration',
      r.title + ' · ' + r.percent + '% of ' + currency + ' receipts',
      'info',
      r.detail,
      range(current),
      'One client represents at least ' + rules.concentration + '% of receipts in this currency',
      'Review your client mix before planning future work.',
      r.link,
      r.money,
    );
  }
  return rows;
}

export function briefing(d: Dataset, w: Work, tool: Tool): Finding[] {
  if (tool === 'get_business_insights') return insights(d, w);
  const daily = tool === 'get_daily_briefing',
    weekly = tool === 'get_weekly_briefing';
  const today = d.today,
    week = monday(today),
    end = shift(week, 6);
  const p: Period = weekly ? { from: week, to: today } : month(today);
  const result: Finding[] = [];
  const add = (title: string, detail: string) => result.push({ title, detail });
  if (tool === 'get_workspace_summary') {
    add(
      'Workspace overview',
      d.clients.length +
        ' clients · ' +
        w.open.length +
        ' open projects · ' +
        w.pending.length +
        ' pending tasks',
    );
    result.push(
      ...totals('Payments this month', paid(d, p)),
      ...totals('Expenses this month', spent(d, p)),
      ...totals('Outstanding', pending(d)),
    );
    return result;
  }
  if (daily || weekly) {
    const due = w.soon.filter((t) => (daily ? t.due === today : t.due! <= end));
    add(
      daily ? 'Today' : 'This week',
      due.length +
        ' due and open · ' +
        w.overdue.length +
        ' overdue · ' +
        w.pending.length +
        ' open overall',
    );
    if (weekly) {
      const done = d.tasks.filter((t) => t.done && t.due && t.due >= week && t.due <= end);
      add('Work due this week', done.length + ' marked done. Completion dates are unavailable.');
      result.push(
        ...totals('Payments this week', paid(d, p)),
        ...totals('Expenses this week', spent(d, p)),
        ...totals('Outstanding now', pending(d)),
      );
    }
    result.push(...due.slice(0, 3).map(w.taskRow), ...w.overdue.slice(0, 2).map(w.taskRow));
    const risk = w.risks[0];
    if (risk) result.push({ ...risk.row, title: 'Review · ' + risk.row.title });
    result.push(
      ...w.upcoming
        .filter((x) => !weekly || x.due! <= end)
        .slice(0, 3)
        .map(w.dueRow),
    );
    if (daily) {
      result.push(
        ...w.soon
          .filter((x) => x.due !== today)
          .slice(0, 2)
          .map(w.taskRow),
      );
      const reminders = pending(d)
        .filter((i) => i.due <= shift(today, 6))
        .sort((a, b) => a.due.localeCompare(b.due));
      add(
        'Payment reminders',
        late(d).length + ' late · ' + (reminders.length - late(d).length) + ' due within 7 days',
      );
      for (const i of reminders.slice(0, 2))
        result.push({
          title: clean(i.number),
          detail: 'Invoice due ' + i.due,
          link: { kind: 'invoice', id: i.id },
        });
    }
    if (w.ordered.length)
      add('Suggested focus', 'Start with ' + clean(w.ordered[0].name) + ' based on due date and priority.');
    else if (!w.open.length && !d.invoices.length)
      add('Getting started', 'Add a project and a dated task to build a schedule.');
    return result;
  }
  const receipts = paid(d, p);
  add(
    'Invoice performance',
    receipts.length +
      ' paid this month · ' +
      pending(d).length +
      ' outstanding now · ' +
      late(d).length +
      ' overdue',
  );
  for (const expense of [false, true]) {
    const changes = comparisons(d, p, expense);
    result.push(...changes.map((x) => x.row));
    if (!changes.length) add(expense ? 'Expenses' : 'Payments', 'No records in either period to compare.');
  }
  result.push(...totals('Outstanding now', pending(d)), ...rankClients(d, receipts).slice(0, 5));
  add('Projects', w.open.length + ' unfinished · ' + w.risks.length + ' flagged for review');
  result.push(...w.summaries.slice(0, 4).map((x) => x.row), ...insights(d, w).slice(0, 5));
  return result;
}
