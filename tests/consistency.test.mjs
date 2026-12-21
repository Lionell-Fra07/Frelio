import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';
import { ledger, localStack, mount, fixture } from './workspace-harness.mjs';

const local = { skip: !process.env.FRELIO_LOCAL_ANON_KEY };
const money = n => ledger.money(n, 'ZAR');

async function currency(ui, code) {
  await ui.go('settings');
  await ui.press('Default currency', code);
  await ui.press('Save changes');
  assert.equal(ui.ctx.profile.currency, code);
}

async function figures(ui, paid, projects = 1) {
  for (const screen of ['dashboard', 'finances']) {
    await ui.go(screen);
    await ui.press('Select chart period');
    await ui.press('This month');
    assert.equal(ui.income, money(paid));
    assert.equal(ui.metrics['Monthly expenses'], money(149.95));
    if (screen === 'dashboard') {
      assert.equal(ui.metrics.Outstanding, money(1000 - paid));
      assert.equal(ui.metrics['Active projects'], String(projects));
      assert.equal(ui.metrics['Active clients'], String(projects));
    } else {
      assert.equal(ui.metrics['Outstanding invoices'], money(1000 - paid));
      assert.equal(ui.metrics['Net earnings'], money(paid - 149.95));
    }
  }
}

async function deadlines(ui, visible, progress) {
  for (const screen of ['dashboard', 'deadlines']) {
    await ui.go(screen);
    assert.equal(ui.labels.includes('Proof'), visible);
    if (screen === 'dashboard') assert.equal(ui.progress, progress);
  }
}

test('local freelancer workflow across dashboard, finance, project, deadlines and empty storage', local, async t => {
  const { account, db, query } = await localStack(t);
  const { user, credentials } = await account('Maya Jacobs');
  const shared = new Map();
  const ui = await mount(t, db, user, shared);
  await ui.wait();
  await currency(ui, 'ZAR');
  await ui.go('list');
  await ui.press('Add client');
  await ui.press('Client name', 'Atlas');
  await ui.press('Add client');
  const client = ui.ctx.records.clients[0].id;
  await ui.go('projects');
  await ui.press('New project');
  await ui.press('Project name', 'Logo');
  await ui.press('Client', client);
  await ui.press('Status', 'Active');
  await ui.press('Create project');
  const project = ui.ctx.records.projects[0].id;
  await ui.press('Open Logo');
  await ui.press('Add task');
  await ui.press('Task name', 'Proof');
  const tomorrow = ledger.offsetDate(1);
  await ui.press('Due date', tomorrow);
  await ui.press('Save changes');
  await ui.go('finances');
  await ui.press('Create invoice');
  await ui.press('Bill to', client);
  await ui.press('Linked project', project);
  await ui.press('Item description', 'Design');
  await ui.press('Quantity', '1');
  await ui.press('Rate', '1000');
  await ui.press('Save as sent');
  await ui.press('Add expense');
  await ui.press('Description', 'Paper');
  await ui.press('Amount', '149.95');
  await ui.press('Linked project', project);
  await ui.press('Add expense');
  await figures(ui, 0);
  await ui.press('Invoices');
  const number = ui.ctx.records.invoices[0].number;
  await ui.press('Open ' + number);
  await ui.press('Mark as paid');
  await figures(ui, 1000);
  await deadlines(ui, true, 0);
  for (const done of [true, false]) {
    await ui.go('projects');
    await ui.press('Open Logo');
    await ui.press('Proof');
    await deadlines(ui, !done, done ? 100 : 0);
  }
  await query(db.auth.signOut());
  const second = await account('Leo Martin');
  const other = await mount(t, db, second.user, shared);
  await other.wait();
  for (const type of ['clients', 'projects', 'invoices', 'expenses']) {
    assert.equal(other.ctx.records[type].length, 0, type);
  }
  await other.go('list');
  await other.press('Add client');
  await other.press('Client name', 'Cedar Books');
  await other.press('Add client');
  assert.equal(other.ctx.records.clients[0].name, 'Cedar Books');
  await query(db.auth.signOut());
  const login = await query(db.auth.signInWithPassword(credentials));
  const fresh = await mount(t, db, login.user, new Map());
  await fresh.wait();
  assert.equal(fresh.ctx.profile.currency, 'ZAR');
  assert.equal(fresh.ctx.records.projects[0].tasks[0].due, tomorrow);
  assert.deepEqual(fresh.ctx.records.clients.map(c => c.name), ['Atlas']);
  await deadlines(fresh, true, 0);
  await figures(fresh, 1000);
  await fresh.go('projects');
  await fresh.press('Open Logo');
  await fresh.press('Project actions');
  await fresh.press('Delete project');
  await fresh.press('confirm');
  await deadlines(fresh, false, undefined);
  await figures(fresh, 1000, 0);
  const again = await mount(t, db, user, new Map());
  await again.wait();
  await figures(again, 1000, 0);
  await deadlines(again, false, undefined);
  assert.equal(again.ctx.records.invoices[0].projectId, '');
  assert.equal(again.ctx.records.expenses[0].projectId, '');
  await again.go('finances');
  await again.press('Invoices');
  await again.press('Open ' + number);
  assert.equal(again.values.at(-1), money(1000));
  await again.go('finances');
  await again.press('Expenses');
  await again.press('Paper');
  assert.equal(again.inputs.Amount, '149.95');
});

test('local partial finance fetches keep independent metrics available', local, async t => {
  const { account, db } = await localStack(t);
  const { user } = await account();
  const cache = fixture();
  cache.personal.invoices[0].status = 'Sent';
  const storage = new Map([['frelio.workspace.v1.' + user.id, JSON.stringify(cache)]]);
  let fail = 'expenses';
  const proxy = { rpc: db.rpc.bind(db), from(name) {
    if (name === fail) throw Error('offline');
    return db.from(name);
  } };
  const ui = await mount(t, proxy, user, storage);
  await ui.wait();
  assert.ok(ui.ctx.expensesError);
  await ui.go('finances');
  assert.equal(ui.metrics['Outstanding invoices'], ledger.money(10, 'USD'));
  assert.equal(ui.income, ledger.money(0, 'USD'));
  assert.equal(ui.metrics['Net earnings'], '—');
  assert.equal(ui.metrics['Monthly expenses'], '—');
  fail = 'invoice_documents';
  await act(async () => ui.ctx.retryProjects());
  await ui.wait();
  assert.ok(ui.ctx.invoicesError);
  await ui.go('finances');
  assert.equal(ui.metrics['Monthly expenses'], ledger.money(0, 'USD'));
  assert.equal(ui.metrics['Net earnings'], '—');
  assert.equal(ui.metrics['Outstanding invoices'], '—');
});

test('local month boundaries, retained copies, separate currencies and overdue drill-down', local, async t => {
  const { account, db, query } = await localStack(t);
  const { user } = await account();
  const cache = fixture();
  const now = new Date();
  const first = ledger.iso(new Date(now.getFullYear(), now.getMonth(), 1));
  const last = ledger.offsetDate(-1, new Date(first + 'T12:00:00'));
  const days = [last, first];
  cache.personal.projects[0].tasks = days.map(due => ({
    id: due, due, name: due, notes: '', done: false, priority: 'Normal',
  }));
  const base = cache.personal.invoices[0];
  cache.personal.invoices = ['ZAR', 'USD'].flatMap(currency => ['Sent', 'Paid'].map(status => ({
    ...base, id: currency + status, number: currency + status, currency, status,
    issue: last, due: last, paidOn: status === 'Paid' ? first : '',
  })));
  const expense = { name: 'Office', currency: 'ZAR', projectId: '', category: 'Office', amount: 7 };
  cache.personal.expenses = days.map(date => ({ ...expense, id: date, date }));
  cache.personal.expenses.push({ ...expense, currency: 'USD', amount: 3, id: 'us', date: first });
  const key = 'frelio.workspace.v1.' + user.id;
  const ui = await mount(t, db, user, new Map([[key, JSON.stringify(cache)]]));
  await ui.wait();
  await currency(ui, 'ZAR');
  const fresh = await mount(t, db, user, new Map());
  await fresh.wait();
  assert.deepEqual(fresh.ctx.records.projects[0].tasks.map(task => task.due).sort(), days);
  await fresh.go('deadlines');
  assert.deepEqual(fresh.labels, days);
  await fresh.go('finances');
  await fresh.press('Expenses');
  assert.deepEqual(fresh.list.map(e => e.date), [first, first, last]);
  for (const day of days) {
    assert.equal(ledger.series(fresh.ctx.records, 'ZAR', 'This month', new Date(day + 'T12:00:00'))
      .reduce((n, v) => n + v.expense, 0), 7);
  }
  const saved = await query(db.from('expenses').select('id').eq('currency', 'ZAR').eq('expense_date', first).single());
  const old = fixture();
  old.profile.currency = 'ZAR';
  old.personal.clients = [];
  old.personal.projects = [];
  old.personal.invoices = [];
  old.personal.expenses = [{ ...expense, id: saved.id, date: first, amount: 99 }];
  const review = await mount(t, db, user, new Map([[key, JSON.stringify(old)]]));
  await review.wait();
  assert.equal(review.ctx.state.expenseReview.length, 1);
  for (const code of ['USD', 'ZAR']) {
    await currency(review, code);
    await review.go('finances');
    await review.press('Select chart period');
    await review.press('This month');
    assert.equal(review.income, ledger.money(10, code));
    assert.equal(review.metrics['Outstanding invoices'], ledger.money(10, code));
    assert.equal(review.metrics['Monthly expenses'], ledger.money(code === 'USD' ? 3 : 7, code));
    assert.equal(review.metrics['Net earnings'], ledger.money(code === 'USD' ? 7 : 3, code));
    await review.press('1 overdue invoices');
    assert.deepEqual(review.list.map(i => i.currency), [code]);
    await review.press('All');
    assert.equal(review.list.length, 4);
  }
});

test('local refresh held across account switch clears previous metrics, names and deadlines', local, async t => {
  const { db, account } = await localStack(t);
  const a = await account();
  const cache = fixture();
  cache.personal.projects[0].due = ledger.iso();
  cache.personal.invoices[0].status = 'Sent';
  const pause = Promise.withResolvers();
  let hold = false, waiting = false;
  const proxy = { rpc: db.rpc.bind(db), from(name) {
    if (hold && name === 'expenses') {
      hold = false;
      return { select: () => ({ eq: () => ({ order: () => ({ range: async () => {
        const result = await db.from(name).select();
        waiting = true;
        await pause.promise;
        return result;
      } }) }) }) };
    }
    return db.from(name);
  } };
  cache.personal.expenses = [{ name: 'Private', id: 'expense', date: ledger.iso(), projectId: '',
    amount: 5, currency: 'USD', category: 'Office' }];
  const ui = await mount(t, proxy, a.user, new Map([['frelio.workspace.v1.' + a.user.id, JSON.stringify(cache)]]));
  await ui.wait();
  await ui.go('dashboard');
  assert.ok(ui.labels.includes('Old work'));
  assert.equal(ui.metrics.Outstanding, ledger.money(10, 'USD'));
  hold = true;
  await act(async () => ui.ctx.retryProjects());
  for (let i = 0; i < 100 && (!waiting || ui.ctx.invoicesLoading); i++)
    await act(() => new Promise(resolve => setTimeout(resolve, 25)));
  assert.ok(waiting);
  await ui.go('finances');
  assert.equal(ui.metrics['Net earnings'], '—');
  assert.equal(ui.metrics['Outstanding invoices'], ledger.money(10, 'USD'));
  ui.user = (await account()).user;
  await ui.go('dashboard');
  assert.ok(!ui.labels.includes('Old work'));
  assert.equal(ui.metrics.Outstanding, '—');
  await ui.wait();
  await act(async () => pause.resolve());
  await ui.go('dashboard');
  assert.equal(ui.metrics.Outstanding, ledger.money(0, 'USD'));
  assert.equal(ui.metrics['Monthly expenses'], ledger.money(0, 'USD'));
  assert.equal(ui.metrics['Active projects'], '0');
  assert.deepEqual(ui.ctx.records.clients, []);
  await ui.go('deadlines');
  assert.deepEqual(ui.labels, []);
});
