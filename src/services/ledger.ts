import type { Currency, Invoice, Item, Project, Records } from '../types/workspace';

export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
// Use the same Johannesburg calendar as the server. Explicit dates are picker calendar dates.
export function businessDate(now = new Date()) {
  const day=new Date(now.getTime()+7200000);
  return new Date(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate(),12);
}
export function iso(date = businessDate()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function offsetDate(days: number, base = businessDate()) {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return iso(date);
}
export function validDate(value: string) {
  const date = new Date(value + 'T12:00:00');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && iso(date) === value;
}
export const dateLabel = (value: string) =>
  value
    ? new Date(value + 'T12:00:00').toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'No date';
export const money = (amount: number, currency: Currency, compact = false) =>
  !Number.isFinite(amount) ? 'Outside supported range' : new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: 0,
    notation: compact ? 'compact' : 'standard',
  }).format(amount);
export function cents(n: number) {
  const scaled = n * 100;
  if (Number.isInteger(scaled) || !Number.isFinite(scaled)) return scaled;
  // Shift the decimal before rounding so 10.075 lands exactly on 1007.5.
  const [digits, exponent = '0'] = String(n).split('e');
  return Math.round(Number(digits + 'e' + (Number(exponent) + 2)));
}
function scaled(a:number,b:number,scale:number){
  // Only multiply safe integer operands. Round half up before returning to the mobile number domain.
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return NaN;
  const n=Number((BigInt(a)*BigInt(b)+BigInt(scale/2))/BigInt(scale));
  return Number.isSafeInteger(n)?n:NaN;
}
export function lineCents(item: Item) {
  return scaled(Math.round(item.quantity*1000), cents(item.rate),1000);
}
export function totals(items: Item[], discount: number, tax: number) {
  const sub = items.reduce((sum, item) => sum + lineCents(item), 0);
  const off = scaled(sub,cents(discount),10000);
  const vat = scaled(sub-off,cents(tax),10000);
  return {
    subtotal: sub / 100,
    discount: off / 100,
    tax: vat / 100,
    total: Number.isSafeInteger(sub-off+vat) && cents((sub-off+vat)/100)===sub-off+vat ? (sub-off+vat)/100 : NaN,
  };
}
export const amount = (i: Invoice) => totals(i.items, i.discount, i.tax).total;
export const invoiceStatus = (i: Invoice) =>
  i.status === 'Sent' && i.due && i.due < iso() ? 'Overdue' : i.status;
export const progress = (p: Project) =>
  p.status === 'Completed'
    ? 100
    : p.tasks.length
      ? Math.round((100 * p.tasks.filter((t) => t.done).length) / p.tasks.length)
      : 0;
export function invoiceClientName(r: Records, i: Invoice) {
  const client = i.billingClient ?? r.clients.find(c => c.id === i.clientId);
  return client?.company || client?.name || 'Archived client';
}
export function clientName(r: Records, key: string) {
  const client =
    r.clients.find((c) => c.id === key) ??
    (key ? r.invoices.find((i) => i.clientId === key && i.billingClient)?.billingClient : undefined);
  return client?.company || client?.name || 'Independent project';
}
export const periods = ['This month', '3 months', '6 months', 'This year'] as const;
export type Period = (typeof periods)[number];
export function series(r: Records, currency: Currency, period: Period, now = businessDate()) {
  const year = now.getFullYear(),
    month = now.getMonth();
  const count =
    period === 'This year' ? month + 1 : period === '6 months' ? 6 : period === '3 months' ? 3 : 1;
  const weekly = period === 'This month';
  const lastDay = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: weekly ? Math.ceil(now.getDate() / 7) : count }, (_, i) => {
    const start = weekly
      ? new Date(year, month, 1 + i * 7)
      : new Date(year, month - count + 1 + i, 1);
    const end = weekly
      ? new Date(year, month, Math.min(lastDay, 7 + i * 7))
      : new Date(start.getFullYear(), start.getMonth() + 1, 0);
    const from = iso(start),
      to = iso(end) < iso(now) ? iso(end) : iso(now);
    const inRange = (date: string) => date >= from && date <= to;
    return {
      label: weekly
        ? start.getDate() + '–' + Math.min(end.getDate(), now.getDate())
        : start.toLocaleDateString('en', { month: 'short' }),
      from,
      to,
      income: sumMoney(r.invoices
          .filter((v) => v.status === 'Paid' && v.currency === currency && inRange(v.paidOn))
          .map(amount)),
      expense: sumMoney(r.expenses
          .filter((v) => v.currency === currency && inRange(v.date))
          .map(v => v.amount)),
    };
  });
}
export function sumMoney(values:number[]){
  const total=values.reduce((n,v)=>n+cents(v),0);
  return Number.isSafeInteger(total)&&cents(total/100)===total?total/100:NaN;
}
export function relative(at: number) {
  const mins = Math.max(0, Math.floor((Date.now() - at) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return mins + 'm ago';
  if (mins < 1440) return Math.floor(mins / 60) + 'h ago';
  return Math.floor(mins / 1440) + 'd ago';
}
export function deadlines(r: Records) {
  return r.projects
    .filter((p) => p.status !== 'Completed')
    .flatMap((p) => [
      ...p.tasks
        .filter((t) => !t.done && t.due)
        .map((t) => ({ ...t, projectId: p.id, clientId: p.clientId, taskId: t.id })),
      ...(p.due
        ? [
            {
              id: p.id,
              name: p.name,
              due: p.due,
              priority: p.priority,
              projectId: p.id,
              clientId: p.clientId,
              taskId: '',
            },
          ]
        : []),
    ])
    .sort((a, b) => a.due.localeCompare(b.due));
}
