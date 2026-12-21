// Shared by the local Edge runtime and the mobile display. No generated text is parsed for data.
export type Financial = 'outstanding' | 'revenue' | 'expenses';
export type Topic = Financial | 'progress' | 'overdue' | 'deadlines' | 'general';
export interface Money { currency: string; count: number; total: string }
export interface Project { name: string; status: string; tasks: number; done: number }
export interface Deadline { name: string; due: string; project: string | null }
export type Snapshot = { asOf: string } & (
  | { topic: Financial; rows: Money[]; currency?: string }
  | { topic: 'progress'; rows: Project[] }
  | { topic: 'overdue' | 'deadlines'; rows: Deadline[] }
  | { topic: 'general'; rows: [] }
);

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const day = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const label = (s: unknown): s is string => typeof s === 'string' && !!s.trim() && s.length <= 400;
const code = /^(USD|ZAR|GBP|EUR|AUD|CAD)$/;

export function snapshotOf(value: unknown): Snapshot {
  const invalid = (): never => { throw Error('Invalid workspace data'); };
  if (!value || typeof value !== 'object') return invalid();
  const { topic, asOf, rows, currency } = value as Record<string, unknown>;
  if (!day(asOf) || !Array.isArray(rows) || rows.length > 8) return invalid();
  switch (topic) {
    case 'general':
      if (rows.length) return invalid();
      return { topic, asOf, rows: [] };
    case 'outstanding':
    case 'revenue':
    case 'expenses': {
      if (currency !== undefined && (typeof currency !== 'string' || !code.test(currency))) return invalid();
      const seen = new Set<string>();
      const amounts = rows.map(r => {
        if (typeof r?.currency !== 'string' || !code.test(r.currency) || seen.has(r.currency) ||
            !count(r.count) || !r.count || typeof r.total !== 'string' || !/^\d{1,40}(\.\d{1,2})?$/.test(r.total))
          return invalid();
        seen.add(r.currency);
        return { currency: r.currency, total: r.total, count: r.count };
      });
      return { topic, asOf, currency, rows: amounts.filter(r => !currency || currency === r.currency) };
    }
    case 'progress':
      return { topic, asOf, rows: rows.map(r => {
        if (!label(r?.name) || !['Active', 'Planning', 'Completed', 'On hold'].includes(r.status) ||
            !count(r.tasks) || !count(r.done) || r.tasks < r.done) return invalid();
        return { name: r.name, status: r.status, tasks: r.tasks, done: r.done };
      }) };
    case 'overdue':
    case 'deadlines':
      return { topic, asOf, rows: rows.map(r => {
        if (!label(r?.name) || !day(r.due) || !(r.project === null || label(r.project))) return invalid();
        return { name: r.name, due: r.due, project: r.project };
      }) };
    default:
      return invalid();
  }
}

export function amount(value: string) {
  const [whole, cents = ''] = value.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + cents.padEnd(2, '0');
}

export const progress = (p: Project) =>
  p.status === 'Completed' ? 100 : p.tasks ? Math.round(100 * p.done / p.tasks) : 0;
