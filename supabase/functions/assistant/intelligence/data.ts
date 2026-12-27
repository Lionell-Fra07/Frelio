import { currencies, isDay, purposes, uuid, type Tool, type Scope } from '../../_shared/report.ts';

export interface Entity {
  id: string;
  name: string;
}
export interface Project extends Entity {
  client_id: string | null;
  priority: string;
  status: string;
  due: string | null;
  milestones: number;
  achieved: number;
  milestone_due: string | null;
  currency: string;
  budget: string;
}
export interface Task extends Entity {
  project_id: string;
  priority: string;
  done: boolean;
  due: string | null;
}
export interface Entry {
  id: string;
  currency: string;
  total: string;
  project_id: string | null;
}
export interface Bill extends Entry {
  number: string;
  client_id: string | null;
  status: 'Paid' | 'Sent';
  issued: string;
  paid: string | null;
  due: string;
}
export interface Expense extends Entry {
  day: string;
  category: string;
}
export interface Dataset {
  today: string;
  clients: Entity[];
  projects: Project[];
  tasks: Task[];
  invoices: Bill[];
  expenses: Expense[];
}
export type Source = Dataset & { tool: Tool; prior?: Partial<Scope> };
export class ToolError extends Error {}
export const clean = (s: string) =>
  s
    .replace(/[^\x20-\uffff]|[\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim()
    .slice(0, 90);
const named = (x: Entity) => uuid(x.id) && typeof x.name === 'string' && !!clean(x.name);
const optionalId = (v: unknown) => v === null || uuid(v);
const optionalDate = (v: unknown) => v === null || isDay(v);
const decimal = (v: unknown) => typeof v === 'string' && /^\d{1,35}(\.\d{1,2})?$/.test(v);
const validEntry = (x: Entry) =>
  uuid(x.id) && optionalId(x.project_id) && currencies.includes(x.currency) && decimal(x.total);
const priority = (v: string) => ['Low', 'Normal', 'High'].includes(v);

function list<T extends { id: string }>(items: T[], test: (item: T) => boolean, required: boolean) {
  if (items === undefined && !required) return [];
  if (
    !Array.isArray(items) ||
    items.length > 2000 ||
    items.some((x) => !x || !test(x)) ||
    new Set(items.map((x) => x.id)).size !== items.length
  )
    throw new ToolError('incomplete');
  return items;
}

export function readSource(raw: unknown, sections: string): Source {
  const d = raw as Source;
  if (!d || !isDay(d.today) || !Object.hasOwn(purposes, d.tool)) throw new ToolError('incomplete');
  const source = {
    today: d.today,
    tool: d.tool,
    prior: d.prior,
    clients: list(d.clients, named, sections.includes('c')),
    projects: list(
      d.projects,
      (x) =>
        named(x) &&
        optionalId(x.client_id) &&
        optionalDate(x.due) &&
        optionalDate(x.milestone_due) &&
        priority(x.priority) &&
        currencies.includes(x.currency) &&
        decimal(x.budget) &&
        ['Active', 'Completed', 'Planning', 'On hold'].includes(x.status) &&
        Number.isSafeInteger(x.milestones) &&
        Number.isSafeInteger(x.achieved) &&
        x.milestones >= x.achieved &&
        x.achieved >= 0,
      sections.includes('p'),
    ),
    tasks: list(
      d.tasks,
      (x) =>
        named(x) &&
        uuid(x.project_id) &&
        priority(x.priority) &&
        typeof x.done === 'boolean' &&
        optionalDate(x.due),
      sections.includes('t'),
    ),
    invoices: list(
      d.invoices,
      (x) =>
        validEntry(x) &&
        optionalId(x.client_id) &&
        typeof x.number === 'string' &&
        isDay(x.due) &&
        isDay(x.issued) &&
        (x.status === 'Sent' ? x.paid === null : x.status === 'Paid' && isDay(x.paid)),
      sections.includes('i'),
    ),
    expenses: list(
      d.expenses,
      (x) => validEntry(x) && isDay(x.day) && typeof x.category === 'string' && !!clean(x.category),
      sections.includes('e'),
    ),
  };
  const projects = new Set(source.projects.map((x) => x.id));
  if (source.tasks.some((t) => !projects.has(t.project_id))) throw new ToolError('incomplete');
  return source;
}
