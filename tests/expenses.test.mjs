import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';
import { fixture, ledger, localStack, mount } from './workspace-harness.mjs';

const local = { skip: !process.env.FRELIO_LOCAL_ANON_KEY };
const key = user => 'frelio.workspace.v1.' + user.id;
const store = (user, cache) => new Map([[key(user), JSON.stringify(cache)]]);
const money = amount => ledger.money(amount, 'ZAR');
// DateField passes a local midnight to iso(), including on the first day of a month.
const now = new Date();
const date = ledger.iso(new Date(now.getFullYear(), now.getMonth(), 1));
const paper = { id: 'paper', name: 'Paper', date, currency: 'ZAR', category: 'Office', amount: 50.05, projectId: '' };

async function totals(ui, amount) {
  await ui.go('dashboard');
  assert.equal(ui.metrics['Monthly expenses'], money(amount));
  await ui.go('finances');
  assert.equal(ui.metrics['Monthly expenses'], money(amount));
  assert.equal(ui.metrics['Outstanding invoices'], money(10));
  assert.equal(ui.metrics['Net earnings'], money(10 - amount));
  assert.equal(ledger.series(ui.ctx.records, 'ZAR', 'This month').reduce((n, v) => n + v.income, 0), 10);
}

test('local expenses: ZAR editor, lost response, deletion retry, session, project and RLS', local, async t => {
  const { db, account, query } = await localStack(t);
  const { user, credentials } = await account();
  const cache = fixture();
  cache.profile.currency = 'ZAR';
  const base = { ...cache.personal.invoices[0], currency: 'ZAR', issue: date, due: date };
  cache.personal.invoices = [{ ...base, status: 'Sent' },
    { ...base, id: 'paid', number: 'Paid-2', status: 'Paid', paidOn: date }];
  let lose = true, failDelete = true;
  const proxy = { rpc: db.rpc.bind(db), from(name) {
    const table = db.from(name);
    if (name === 'expenses') {
      const insert = table.insert.bind(table);
      table.insert = row => ({ select: async () => {
        const result = await insert(row).select();
        if (lose && !result.error) {
          lose = false;
          throw Error('Lost reply');
        }
        return result;
      } });
      if (failDelete) table.delete = () => { failDelete = false; throw Error('Offline'); };
    }
    return table;
  } };
  const ui = await mount(t, proxy, user, store(user, cache));
  await ui.wait();
  assert.equal(ui.ctx.invoicesError, '');
  await totals(ui, 0);
  await ui.press('Add expense');
  await ui.press('Description', 'Travel');
  await ui.press('Amount', '149.95');
  await ui.press('Expense date', date);
  await act(async () => { await Promise.all([ui.actions['Add expense'](), ui.actions['Add expense']()]); });
  assert.equal(ui.inputs.Amount, '149.95');
  assert.ok(ui.alerts.length);
  await ui.press('Add expense');
  await ui.press('Add expense');
  await ui.press('Description', 'Paper');
  await ui.press('Amount', '50.05');
  await ui.press('Expense date', date);
  await ui.press('Category', 'Office');
  await ui.press('Linked project', 'p');
  await ui.press('Add expense');
  await totals(ui, 200);
  await ui.press('Expenses');
  await ui.press('Paper');
  await ui.press('Amount', '60.05');
  await ui.press('Save changes');
  await totals(ui, 210);
  await ui.press('Expenses');
  await ui.press('Travel');
  await ui.press('Delete expense');
  await ui.press('confirm');
  assert.equal(ui.ctx.records.expenses.length, 2);
  assert.ok(ui.alerts.length);
  await ui.press('Retry deletion');
  await totals(ui, 60.05);
  const row = await query(db.from('expenses').select().single());
  assert.ok(row.project_id);
  assert.equal(row.expense_date, date);
  await query(db.auth.signOut());
  const login = await query(db.auth.signInWithPassword(credentials));
  const fresh = await mount(t, db, login.user, new Map());
  await fresh.wait();
  await act(async () => fresh.ctx.saveProfile({ ...fresh.ctx.profile, currency: 'ZAR' }));
  await totals(fresh, 60.05);
  assert.deepEqual(fresh.ctx.records.expenses, [{ ...paper, id: row.id, projectId: row.project_id, amount: 60.05 }]);
  await fresh.press('Expenses');
  assert.ok(fresh.subs.Paper.includes(ledger.dateLabel(date)));
  await act(async () => assert.equal(await fresh.ctx.mutateProject(fresh.ctx.records.projects[0], 'delete'), null));
  assert.deepEqual(await query(db.from('expenses').select('amount,project_id').single()), { amount: 60.05, project_id: null });
  await account();
  assert.deepEqual(await query(db.from('expenses').select()), []);
  assert.deepEqual(await query(db.from('expenses').update({ amount: 1 }).eq('id', row.id).select()), []);
  assert.deepEqual(await query(db.from('expenses').delete().eq('id', row.id).select()), []);
  assert.ok((await db.from('expenses').insert({ ...row, id: undefined })).error);
});

test('local expenses: interrupted checkpoint, identity, review, demo and deletion across restart', local, async t => {
  const { db, account, query } = await localStack(t);
  const { user } = await account();
  const cache = fixture();
  cache.personal.expenses = [paper, { ...paper, id: 'second' }, { ...paper, id: 'missing', projectId: 'gone' }];
  const storage = store(user, cache);
  const write = storage.set.bind(storage);
  storage.set = (k, value) => {
    if (JSON.parse(value).expenseWorkspaceId) throw Error('Interrupted');
    return write(k, value);
  };
  const ui = await mount(t, db, user, storage);
  await ui.wait();
  assert.ok(ui.ctx.expensesError);
  assert.deepEqual(JSON.parse(storage.get(key(user))).personal.expenses, cache.personal.expenses);
  const rows = await query(db.from('expenses').select());
  assert.equal(rows.length, 2);
  storage.set = write;
  await act(async () => ui.ctx.retryProjects());
  await ui.wait();
  assert.equal(ui.ctx.records.expenses.length, 2);
  assert.equal(ui.ctx.state.expenseReview[0].expense.projectId, 'gone');
  await act(async () => assert.equal(await ui.ctx.mutateExpense(ui.ctx.records.expenses[0], 'delete'), null));
  const fresh = await mount(t, db, user, storage);
  await fresh.wait();
  assert.equal(fresh.ctx.records.expenses.length, 1);
  await act(async () => fresh.ctx.update(s => ({ ...s, mode: 'demo' })));
  await act(async () => assert.equal(await fresh.ctx.mutateExpense({ ...paper, id: 'demo' }, 'create'), null));
  assert.equal(fresh.ctx.state.personal.expenses.length, 1);
  assert.equal((await query(db.from('expenses').select())).length, 1);
});

test('local expenses: late load cannot replace a second account', local, async t => {
  const { db, account } = await localStack(t);
  const a = await account();
  const cache = fixture();
  cache.personal.expenses = [paper];
  const first = await mount(t, db, a.user, store(a.user, cache));
  await first.wait();
  const pause = Promise.withResolvers();
  let delayed = false;
  const proxy = { from(name) {
    const table = db.from(name);
    if (name === 'expenses' && !delayed) {
      table.select = () => ({ eq: () => ({ order: () => ({ range: async () => {
        const response = await db.from(name).select();
        delayed = true;
        await pause.promise;
        return response;
      } }) }) });
    }
    return table;
  } };
  const ui = await mount(t, proxy, a.user, new Map());
  for (let i = 0; !delayed && i < 100; i++) await act(() => new Promise(resolve => setTimeout(resolve, 25)));
  assert.ok(delayed);
  ui.user = (await account()).user;
  await ui.render();
  await ui.wait();
  await act(async () => pause.resolve());
  assert.equal(ui.ctx.expensesError, '');
  assert.deepEqual(ui.ctx.records.expenses, []);
});

test('local expenses: conflicting cloud identity is retained for review without overwriting', local, async t => {
  const { db, account, query } = await localStack(t);
  const { user } = await account();
  const cache = fixture();
  const { id: workspace_id } = await query(db.from('workspaces').select('id').single());
  const { id } = await query(db.from('expenses').insert({
    workspace_id, name: 'Existing', amount: 25, expense_date: date, currency: 'ZAR',
  }).select('id').single());
  cache.personal.expenses = [{ ...paper, id }];
  const storage = store(user, cache);
  const ui = await mount(t, db, user, storage);
  await ui.wait();
  assert.equal(ui.ctx.records.expenses[0].amount, 25);
  assert.equal(ui.ctx.state.expenseReview[0].expense.amount, 50.05);
  await act(async () => assert.equal(await ui.ctx.mutateExpense(ui.ctx.records.expenses[0], 'delete'), null));
  await act(async () => ui.ctx.retryExpenseImport());
  await ui.wait();
  assert.deepEqual(await query(db.from('expenses').select()), []);
  assert.equal(ui.ctx.state.expenseReview.length, 1);
});
