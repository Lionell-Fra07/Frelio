import type { Finding, Scope } from '../../_shared/report.ts';
import { clean, type Dataset, type Entry, type Bill } from './data.ts';
import { first, shift } from './intent.ts';

export interface Period {
  from: string;
  to: string;
}
export const range = (p: Period) => p.from + ' – ' + p.to;
export const inside = (day: string | null, p: Period) => !!day && day >= p.from && day <= p.to;
export const month = (today: string) => ({ from: first(today), to: today });
export function preceding(p: Period) {
  const to = shift(p.from, -1);
  const days = Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86400000);
  return { from: first(p.from) === p.from && first(p.to) === p.from ? first(to) : shift(to, -days), to };
}

export function cents(value: string) {
  const [n, f = ''] = value.split('.');
  return BigInt(n) * 100n + BigInt(f.padEnd(2, '0'));
}
export function decimal(value: bigint) {
  const n = value < 0n ? -value : value;
  return (value < 0n ? '-' : '') + String(n / 100n) + '.' + String(n % 100n).padStart(2, '0');
}
export function percent(part: bigint, total: bigint) {
  if (total === 0n) return undefined;
  const sign = part < 0n ? -1 : 1;
  return (sign * Number(((part < 0n ? -part : part) * 1000n + total / 2n) / total)) / 10;
}
export const sum = (rows: Entry[]) => rows.reduce((n, e) => n + cents(e.total), 0n);
export const units = (rows: Entry[]) => [...new Set(rows.map((x) => x.currency))].sort();
export const unit = <T extends Entry>(rows: T[], c: string) => rows.filter((x) => x.currency === c);
export const money = (currency: string, value: bigint) => ({ currency, total: decimal(value) });
export const paid = (d: Dataset, p: Period) =>
  d.invoices.filter((i) => i.status === 'Paid' && inside(i.paid, p));
export const spent = (d: Dataset, p: Period) => d.expenses.filter((e) => inside(e.day, p));
export const pending = (d: Dataset) => d.invoices.filter((i) => i.status === 'Sent');
export const late = (d: Dataset) => pending(d).filter((i) => i.due < d.today);

export function totals(title: string, items: Entry[]): Finding[] {
  return units(items).map((c) => {
    const part = unit(items, c);
    return {
      title,
      detail: part.length + ' recorded ' + (part.length === 1 ? 'entry' : 'entries'),
      money: money(c, sum(part)),
    };
  });
}

export function comparisons(d: Dataset, p: Period, expenses = false, prev = preceding(p)) {
  const read = expenses ? spent : paid;
  const a: Entry[] = read(d, p),
    b: Entry[] = read(d, prev);
  return units([...a, ...b]).map((c) => {
    const current = sum(unit(a, c)),
      before = sum(unit(b, c)),
      delta = current - before;
    const rate = percent(delta, before);
    const movement = rate === undefined ? 'No percentage baseline' : (rate > 0 ? '+' : '') + rate + '%';
    return {
      rate,
      before,
      current,
      row: {
        title: (expenses ? 'Expenses' : 'Payments received') + ' · ' + movement,
        detail:
          'Prior ' +
          range(prev) +
          ' · ' +
          c +
          ' ' +
          decimal(before) +
          ' · Change ' +
          c +
          ' ' +
          decimal(delta),
        money: money(c, current),
        comparison: {
          previous: decimal(before),
          change: decimal(delta),
          from: prev.from,
          to: prev.to,
          rate: rate ?? null,
        },
      },
    };
  });
}

export function rankClients(d: Dataset, bills: Bill[], outstanding = false): Finding[] {
  const clients = new Map(d.clients.map((x) => [x.id, clean(x.name)]));
  return units(bills).flatMap((currency) => {
    const items = unit(bills, currency),
      total = sum(items);
    const groups = new Map<string | null, Bill[]>();
    for (const bill of items) {
      const list = groups.get(bill.client_id) ?? [];
      list.push(bill);
      groups.set(bill.client_id, list);
    }
    return [...groups.entries()]
      .map(([id, list]) => {
        const value = sum(list),
          share = percent(value, total);
        const overdue = list.filter((i) => i.due < d.today);
        const detail = outstanding
          ? overdue.length + ' overdue · ' + currency + ' ' + decimal(sum(overdue))
          : share === undefined
            ? 'No positive revenue baseline'
            : share + '% of recorded receipts';
        const row: Finding = {
          title: (id && clients.get(id)) || 'Unassigned invoices',
          detail: list.length + ' invoice(s) · ' + detail,
          money: money(currency, value),
        };
        if (id && clients.has(id)) row.link = { kind: 'client', id };
        if (!outstanding && share !== undefined) row.percent = share;
        return { value, row };
      })
      .sort((a, b) => (a.value > b.value ? -1 : a.value < b.value ? 1 : 0))
      .map((x) => x.row);
  });
}

export function financial(d: Dataset, s: Scope, p: Period): Finding[] {
  const income = paid(d, p),
    costs = spent(d, p);
  const open = pending(d).filter((b) => !s.from || inside(b.issued, p));
  const overdue = open.filter((i) => i.due < d.today);
  const invoices = (list: Bill[]) =>
    list
      .slice()
      .sort((a, b) => a.due.localeCompare(b.due))
      .map((i): Finding => ({
        title: 'Invoice ' + clean(i.number),
        detail: (i.due < d.today ? 'Overdue since ' : 'Due ') + i.due,
        money: money(i.currency, cents(i.total)),
        link: { kind: 'invoice', id: i.id },
      }));
  switch (s.tool) {
    case 'get_revenue_summary':
      return totals('Recorded payments received', income);
    case 'get_expense_summary':
      return totals('Recorded expenses', costs);
    case 'get_outstanding_invoices':
      return [...totals('Outstanding', open), ...invoices(open)];
    case 'get_overdue_invoices':
      return [...totals('Overdue balance', overdue), ...invoices(overdue)];
    case 'get_invoice_summary':
      return [
        ...totals(
          'Issued excluding drafts',
          d.invoices.filter((i) => inside(i.issued, p)),
        ),
        ...totals('Received by payment date', income),
        ...totals('Outstanding now', open),
        ...totals('Of which overdue', overdue),
        ...invoices(open),
      ];
    case 'get_client_outstanding_invoices': {
      const items = s.filter === 'overdue' ? overdue : open;
      return s.clientId
        ? [...totals('Outstanding', items), ...invoices(items)]
        : rankClients(d, items, true);
    }
    case 'get_client_revenue':
      return s.clientId
        ? totals('Recorded client payments', income).map((r) => ({
            ...r,
            link: { kind: 'client' as const, id: s.clientId! },
          }))
        : rankClients(d, income);
    case 'compare_expense_periods':
      return comparisons(d, p, true).map((x) => x.row);
    case 'compare_revenue_periods':
      return comparisons(d, p).map((x) => x.row);
    case 'get_net_income_summary':
      return units([...income, ...costs]).map((c) => {
        const a = sum(unit(income, c)),
          b = sum(unit(costs, c));
        return {
          title: 'Estimated net recorded income',
          detail: 'Payments ' + decimal(a) + ' less expenses ' + decimal(b) + ' · Not accounting profit',
          money: money(c, a - b),
        };
      });
    case 'get_expense_breakdown':
      return units(costs).flatMap((c) => {
        const all = unit(costs, c),
          groups = new Map<string, bigint>();
        for (const x of all) groups.set(x.category, (groups.get(x.category) ?? 0n) + cents(x.total));
        return [...groups.entries()]
          .sort((a, b) => (a[1] > b[1] ? -1 : a[1] < b[1] ? 1 : 0))
          .map(([title, value]) => ({
            title: clean(title),
            detail: 'Share of recorded expenses',
            percent: percent(value, sum(all)),
            money: money(c, value),
          }));
      });
    case 'get_financial_trends': {
      const result: Finding[] = [];
      let end = p.to;
      for (let i = 0; i < 6 && (!s.from || end >= s.from); i++) {
        const window = { from: s.from && first(end) < s.from ? s.from : first(end), to: end };
        const receipts = paid(d, window),
          expenses = spent(d, window);
        const currencies = units([...receipts, ...expenses]);
        if (!currencies.length)
          result.push({ title: range(window), detail: 'No recorded payments or expenses' });
        for (const c of currencies)
          result.push({
            title: range(window),
            detail: 'Payments received · Expenses ' + c + ' ' + decimal(sum(unit(expenses, c))),
            money: money(c, sum(unit(receipts, c))),
          });
        end = shift(first(end), -1);
      }
      return result;
    }
    default:
      throw Error('Unexpected financial tool');
  }
}
