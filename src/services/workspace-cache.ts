import type { Client, Expense, Invoice, Profile, Project, Records, Workspace } from '../types/workspace';
import { currencies, priorities, statuses } from '../types/workspace';

function requireValid(value: unknown): asserts value {
  if (!value) throw Error('Unreadable workspace');
}
function strings(...items: unknown[]) {
  requireValid(items.every((s) => typeof s === 'string'));
}
function list<T>(items: T[], validate: (item: T) => void) {
  requireValid(Array.isArray(items));
  items.forEach(validate);
}
function rows<T extends { id: string }>(items: T[], validate: (item: T) => void) {
  const ids = new Set<string>();
  list(items, (row) => {
    requireValid(row && typeof row.id === 'string' && row.id && !ids.has(row.id));
    ids.add(row.id);
    validate(row);
  });
}
function client(c: Client) {
  strings(c.name, c.phone, c.email, c.notes, c.address, c.company);
}
function project(p: Project) {
  strings(p.id, p.name, p.description, p.due, p.start, p.notes, p.clientId);
  requireValid(
    currencies.includes(p.currency) &&
      priorities.includes(p.priority) &&
      statuses.includes(p.status) &&
      Number.isFinite(p.budget),
  );
  list(p.milestones, (m) => strings(m));
  if (p.milestoneRows !== undefined)
    rows(p.milestoneRows, (m) => {
      strings(m.name);
      requireValid(Number.isInteger(m.position));
    });
  rows(p.tasks, (t) => {
    strings(t.name, t.notes, t.due);
    requireValid(priorities.includes(t.priority) && typeof t.done === 'boolean');
  });
}
// Value-level financial conflicts and unmapped legacy references still go to the import review UI.
function invoice(i: Invoice) {
  strings(i.id, i.clientId, i.projectId, i.issue, i.due, i.paidOn, i.notes, i.number);
  requireValid(
    currencies.includes(i.currency) &&
      ['Draft', 'Sent', 'Paid'].includes(i.status) &&
      [i.tax, i.discount].every(Number.isFinite),
  );
  if (i.billingClient !== undefined) client(i.billingClient);
  rows(i.items, (line) => {
    strings(line.name);
    requireValid([line.rate, line.quantity].every(Number.isFinite));
  });
}
function expense(e: Expense) {
  // Pre-category device records used the same default as the import service.
  if (e.category === undefined) e.category = 'Software';
  strings(e.id, e.name, e.category, e.date, e.projectId);
  requireValid(currencies.includes(e.currency) && Number.isFinite(e.amount));
}
function records(r: Records) {
  requireValid(Number.isFinite(r.seenAt));
  rows(r.activity, (a) => {
    strings(a.title, a.kind);
    requireValid(Number.isFinite(a.at));
  });
  rows(r.clients, client);
  rows(r.projects, project);
  rows(r.invoices, invoice);
  rows(r.expenses, expense);
}
function profile(p: Profile) {
  strings(
    p.email,
    p.name,
    p.address,
    p.business,
    p.businessEmail,
    p.phone,
    p.prefix,
    p.terms,
    p.title,
    p.invoiceNotes,
  );
  requireValid(currencies.includes(p.currency));
}

export function parseWorkspace(raw: string) {
  const saved: Workspace = JSON.parse(raw);
  requireValid(
    saved?.version === 1 &&
      ['personal', 'demo'].includes(saved.mode) &&
      typeof saved.onboarded === 'boolean',
  );
  const prefs = saved.preferences;
  requireValid(
    ['System', 'Light', 'Dark'].includes(prefs.appearance) &&
      [prefs.invoices, prefs.deadlines, prefs.payments].every((v) => typeof v === 'boolean'),
  );
  profile(saved.profile);
  profile(saved.demoProfile);
  records(saved.personal);
  records(saved.demo);
  for (const marker of [
    saved.childWorkspaceId,
    saved.projectWorkspaceId,
    saved.clientWorkspaceId,
    saved.invoiceWorkspaceId,
    saved.expenseWorkspaceId,
  ])
    if (marker !== undefined) strings(marker);
  if (saved.syncedSections !== undefined) list(saved.syncedSections, (s) => strings(s));
  if (saved.pendingProject !== undefined) project(saved.pendingProject);
  if (saved.introduction !== undefined) {
    const i = saved.introduction;
    requireValid(Number.isInteger(i.step) && (i.currency === undefined || currencies.includes(i.currency)));
    strings(i.name ?? '', i.choice ?? '');
  }
  if (saved.invoiceReview !== undefined)
    list(saved.invoiceReview, (r) => {
      strings(r.reason);
      invoice(r.invoice);
    });
  if (saved.expenseReview !== undefined)
    list(saved.expenseReview, (r) => {
      strings(r.reason);
      expense(r.expense);
    });
  return saved;
}
