import { uuid } from 'expo';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.generated';
import { categories, currencies, type Expense, type Workspace, type Records } from '../types/workspace';
import { cents, validDate } from './ledger';
import { projectId, ensureActive } from './project-children';

type Db = SupabaseClient<Database>;
type Row = Database['public']['Tables']['expenses']['Row'];
type Values = Omit<Row, 'created_at' | 'updated_at'>;
export class ExpenseConflict extends Error {}

function identity(workspace: string, id: string) {
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
    ? id.toLowerCase() : uuid.v5('expense:' + id, workspace);
}

function values(workspace: string, records: Records, e: Expense): Values {
  const category = e.category ?? 'Software';
  if (!e.id?.trim() || !e.name?.trim() || e.name.length > 300 || !validDate(e.date) ||
      !categories.includes(category) || !currencies.includes(e.currency) ||
      !(e.amount > 0) || !Number.isSafeInteger(cents(e.amount)) || cents(e.amount) / 100 !== e.amount)
    throw new ExpenseConflict('Check the expense details and amount.');
  const project = e.projectId === '' ? null : records.projects.find(p => p.id === e.projectId);
  if (project === undefined) throw new ExpenseConflict('Linked project unavailable.');
  return { id: identity(workspace, e.id), workspace_id: workspace,
    project_id: project ? projectId(workspace, project.id) : null,
    name: e.name, category, currency: e.currency, expense_date: e.date, amount: e.amount };
}

function matches(row: Row, expected: Values) {
  return (Object.keys(expected) as (keyof Values)[]).every(k => row[k] === expected[k]);
}

export async function writeExpense(db: Db, workspace: string, records: Records, e: Expense,
  action: 'create' | 'edit' | 'delete', active: () => boolean) {
  ensureActive(active);
  const id = identity(workspace, e.id);
  const expected = action === 'delete' ? null : values(workspace, records, e);
  const table = db.from('expenses');
  const changed='This expense changed elsewhere. Refresh and review it before saving.';
  let revision='';
  if(action!=='create'){
    const previous=records.expenses.find(x=>x.id===e.id);
    const result=await table.select().eq('workspace_id',workspace).eq('id',id).maybeSingle();
    ensureActive(active);
    if(result.error)throw result.error;
    if(!result.data && !expected)return;
    if(result.data && expected && matches(result.data,expected))return result.data;
    if(!previous||!result.data||!matches(result.data,values(workspace,records,previous)))throw new ExpenseConflict(changed);
    revision=result.data.updated_at;
  }
  const result = !expected
    ? await table.delete().eq('workspace_id', workspace).eq('id', id).eq('updated_at',revision).select()
    : action === 'create'
      ? await table.insert(expected).select()
      : await table.update(expected).eq('workspace_id', workspace).eq('id', id).eq('updated_at',revision).select();
  ensureActive(active);
  if(action!=='create' && !result.error && !result.data?.length)throw new ExpenseConflict(changed);
  if (!expected) {
    if (result.error) throw result.error;
    return;
  }
  let row = result.data?.[0];
  // An earlier attempt may have committed before its response was lost.
  if (action === 'create' && result.error?.code === '23505') {
    const found = await db.from('expenses').select().eq('workspace_id', workspace).eq('id', id).single();
    if (found.error) throw found.error;
    row = found.data;
  } else if (result.error) throw result.error;
  if (!row || !matches(row, expected)) throw new ExpenseConflict('The saved expense differs. Reload and review it.');
  return row;
}

export async function loadExpenses(db: Db, workspace: string, cache: Workspace, active: () => boolean, retry: boolean) {
  if (cache.projectWorkspaceId !== workspace || (cache.expenseWorkspaceId && cache.expenseWorkspaceId !== workspace))
    throw Error('Workspace changed');
  const rows = new Map<string, Row>();
  for (;;) {
    ensureActive(active);
    const page = await db.from('expenses').select().eq('workspace_id', workspace)
      .order('id').range(rows.size, rows.size + 499);
    if (page.error) throw page.error;
    for (const row of page.data) rows.set(row.id, row);
    if (page.data.length < 500) break;
  }
  // A conflicting cloud identity may have since been deleted intentionally.
  // Retry unresolved links, but never recreate a deleted conflict.
  const retained = cache.expenseReview ?? [];
  const canRetry = (item: typeof retained[number]) => item.unresolvedProject === true;
  const pending = !cache.expenseWorkspaceId ? cache.personal.expenses
    : retry ? retained.filter(canRetry).map(r => r.expense) : [];
  const review = !cache.expenseWorkspaceId ? [] : retry ? retained.filter(r => !canRetry(r)) : retained;
  // Keep the original partition until every insert has been checked. On restart
  // match by identity, never by amount, description or day.
  for (const expense of pending) {
    ensureActive(active);
    try {
      const next = values(workspace, cache.personal, expense);
      const row = rows.get(next.id) ?? await writeExpense(db, workspace, cache.personal, expense, 'create', active);
      if (!row || !matches(row, next)) throw new ExpenseConflict('Different cloud record with this ID.');
      rows.set(row.id, row);
    } catch (error) {
      if (!(error instanceof ExpenseConflict)) throw error;
      const unresolvedProject = !!expense.projectId && !cache.personal.projects.some(p => p.id === expense.projectId);
      review.push({ expense, reason: error.message, unresolvedProject });
    }
  }
  const aliases = new Map(cache.personal.projects.map(p => [projectId(workspace, p.id), p.id]));
  const expenses = Array.from(rows.values(), (row): Expense => ({
    id: row.id, name: row.name, category: row.category as Expense['category'],
    amount: row.amount, currency: row.currency as Expense['currency'], date: row.expense_date,
    projectId: row.project_id ? aliases.get(row.project_id) ?? row.project_id : '',
  }));
  return { expenses, review };
}
