import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';
import { clients, fixture, invoices, ledger, legacy, localStack, mount, projects } from './workspace-harness.mjs';

const local = { skip: !process.env.FRELIO_LOCAL_ANON_KEY };
const key = user => 'frelio.workspace.v1.' + user.id;
const cacheFor = (user, cache) => new Map([[key(user), JSON.stringify(cache)]]);
const money = n => ledger.money(n, 'USD');
const first = ui => ui.ctx.records.invoices[0];

async function open(t, db, user, storage = new Map()) {
  const ui = await mount(t, db, user, storage);
  await ui.wait();
  assert.equal(ui.ctx.invoicesError, '');
  await ui.go('finances');
  return ui;
}

async function detail(ui, number) {
  await ui.go('finances');
  await ui.press('Invoices');
  await ui.press('Open ' + number);
  assert.equal(ui.route, 'invoice');
}

async function line(ui, name, qty, rate) {
  await ui.press('Item description', name);
  await ui.press('Quantity', qty);
  await ui.press('Rate', rate);
}

async function draft(ui, clientId) {
  await ui.press('Create invoice');
  await ui.press('Bill to', clientId);
  await line(ui, 'Design', '0.5', '20.15');
  await ui.press('Add line item');
  await line(ui, 'Consulting', '1.5', '7.33');
  await ui.press('Discount (%)', '10');
  await ui.press('Tax (%)', '15');
  assert.equal(ui.values.at(-1), money(21.82));
}

test('local Supabase: invoice editor, atomic rollback, lost replies, status retries and finance totals', local, async t => {
  const { db, account, query } = await localStack(t);
  const a = await account();
  const cache = fixture();
  cache.personal.invoices = [];
  cache.personal.expenses = [{ id: 'e', name: 'Paper', category: 'Equipment', date: ledger.iso(),
    currency: 'USD', amount: 3.25, projectId: '' }];
  const storage = cacheFor(a.user, cache);
  let lose = true, rejectLine = false, calls = 0, constraint;
  const proxy = { from: db.from.bind(db), rpc: async (name, args) => {
    calls++;
    const payload = structuredClone(args);
    if (rejectLine) payload.p_document.items[1].quantity = 0;
    const result = await db.rpc(name, payload);
    if (rejectLine) constraint = result.error?.code;
    if (lose && !result.error) {
      lose = false;
      throw Error('reply lost after commit');
    }
    return result;
  } };
  const ui = await open(t, proxy, a.user, storage);
  const docs = () => query(db.from('invoice_documents').select('document'));
  assert.equal(ui.metrics['Monthly expenses'], money(3.25));
  await draft(ui, legacy.id);
  await ui.press('Linked project', 'p');
  assert.equal(ui.inputs['Invoice number'], 'INV-1001');
  await act(async () => { await Promise.all([ui.actions['Save draft'](), ui.actions['Save draft']()]); });
  await ui.render();
  assert.equal(ui.route, 'finances');
  assert.equal(calls, 2);
  assert.equal((await docs()).length, 1);
  assert.equal(ui.metrics['Outstanding invoices'], money(0));
  const saved = first(ui);
  assert.equal(ledger.amount(saved), 21.82);
  assert.equal(saved.status, 'Draft');
  const fresh = await open(t, db, a.user);
  assert.equal(first(fresh).currency, 'USD');
  assert.equal(first(fresh).status, 'Draft');
  assert.equal(first(fresh).projectId, fresh.ctx.records.projects[0].id);
  assert.deepEqual(first(fresh).items, saved.items);
  assert.equal(ledger.amount(first(fresh)), 21.82);
  await detail(ui, saved.number);
  assert.equal(ui.values.at(-1), money(21.82));
  await ui.press('Edit invoice');
  await ui.press('Remove item 2');
  await ui.press('Quantity', '1.5');
  await ui.press('Add line item');
  await line(ui, 'Proof', '0.5', '4.01');
  await ui.press('Invoice notes', 'Keep this draft');
  assert.equal(ui.values.at(-1), money(33.37));
  const before = await docs();
  rejectLine = true;
  await ui.press('Save changes');
  assert.equal(constraint, '23514');
  assert.equal(ui.route, 'form');
  assert.equal(ui.inputs['Invoice notes'], 'Keep this draft');
  assert.equal(ui.inputs['Item description'], 'Proof');
  assert.ok(ui.alerts.length);
  assert.deepEqual(await docs(), before);
  rejectLine = false;
  await ui.press('Save changes');
  assert.equal(ui.route, 'finances');
  assert.equal(ledger.amount(first(ui)), 33.37);
  await detail(ui, saved.number);
  assert.equal(ui.values.at(-1), money(33.37));
  lose = true;
  await ui.press('Mark as sent');
  await ui.go('dashboard');
  assert.equal(ui.metrics.Outstanding, money(33.37));
  await ui.go('finances');
  assert.equal(ui.metrics['Outstanding invoices'], money(33.37));
  assert.equal(ui.metrics['Net earnings'], money(-3.25));
  await detail(ui, saved.number);
  lose = true;
  await ui.press('Mark as paid');
  assert.equal(first(ui).paidOn, ledger.iso());
  await ui.go('finances');
  assert.equal(ui.metrics['Outstanding invoices'], money(0));
  assert.equal(ui.metrics['Net earnings'], money(30.12));
  const [doc] = await docs();
  assert.deepEqual(doc.document.items.map(l => [l.position, l.name, l.quantity, l.rate]),
    [[0, 'Design', 1.5, 20.15], [1, 'Proof', 0.5, 4.01]]);
  // A stale edit cannot overwrite paid status or the new item list.
  await detail(fresh, saved.number);
  await fresh.press('Mark as sent');
  assert.ok(fresh.alerts.length);
  assert.deepEqual(await docs(), [doc]);
  await query(db.auth.signOut());
  const login = await query(db.auth.signInWithPassword(a.credentials));
  const clean = await open(t, db, login.user);
  assert.equal(first(clean).status, 'Paid');
  assert.equal(clean.metrics['Net earnings'], money(30.12));
  assert.equal(clean.metrics['Monthly expenses'], money(3.25));
  assert.equal(clean.ctx.records.invoices.length, 1);
  await query(db.auth.signOut());
});

test('local Supabase: historical snapshots, interrupted legacy import, set null and deletion checkpoint', local, async t => {
  const { db, account, query } = await localStack(t);
  const { user } = await account();
  const cache = fixture();
  cache.personal.clients[0] = { ...legacy, email: 'current@example.test' };
  const original = { ...cache.personal.invoices[0], projectId: 'p', status: 'Sent', currency: 'EUR',
    billingClient: { ...legacy, name: 'Original', address: 'Old address', phone: '555' } };
  cache.personal.invoices = [original];
  const storage = cacheFor(user, cache);
  const set = storage.set.bind(storage);
  storage.set = (k, value) => {
    if (JSON.parse(value).invoiceWorkspaceId) throw Error('disk full');
    return set(k, value);
  };
  const ui = await mount(t, db, user, storage);
  await ui.wait();
  assert.ok(ui.ctx.invoicesError);
  const rows = table => query(db.from(table).select('*'));
  assert.equal((await rows('invoices')).length, 1);
  assert.equal(JSON.parse(storage.get(key(user))).invoiceWorkspaceId, undefined);
  storage.set = set;
  await ui.go('finances');
  await ui.press('Retry invoices');
  await ui.wait();
  assert.equal(ui.ctx.invoicesError, '');
  assert.equal(ui.metrics['Outstanding invoices'], money(0));
  assert.deepEqual(first(ui), original);
  assert.equal((await rows('invoice_items')).length, 1);
  await ui.go('list');
  await ui.press('Open Studio');
  await ui.press('Edit client');
  await ui.press('Client name', 'Changed');
  await ui.press('Save changes');
  await detail(ui, original.number);
  assert.equal(ui.subs['Bill to'], 'Original\n555\nOld address');
  await ui.press('Edit invoice');
  await ui.press('Invoice notes', 'New notes');
  await ui.press('Save changes');
  assert.equal(first(ui).billingClient.name, 'Original');
  await ui.go('list');
  await ui.press('Open Changed');
  await ui.press('Delete client');
  await ui.press('confirm');
  assert.equal(first(ui).clientId, '');
  await ui.go('projects');
  await ui.press('Open Old work');
  await ui.press('Project actions');
  await ui.press('Delete project');
  await ui.press('confirm');
  assert.equal(first(ui).projectId, '');
  const clean = await open(t, db, user);
  assert.equal(first(clean).clientId, '');
  assert.equal(first(clean).projectId, '');
  assert.equal(first(clean).billingClient.email, '');
  await detail(clean, original.number);
  assert.equal(clean.subs['Bill to'], 'Original\n555\nOld address');
  await clean.press('Delete invoice');
  await clean.press('confirm');
  assert.deepEqual(await rows('invoice_items'), []);
  const restart = await open(t, db, user, storage);
  assert.deepEqual(restart.ctx.records.invoices, []);
  assert.deepEqual(await rows('invoices'), []);
});

test('local Supabase: RLS covers invoice documents, atomic RPC and item table across two users', local, async t => {
  const { db, account, query } = await localStack(t);
  const { user } = await account();
  const a = await open(t, db, user, cacheFor(user, fixture()));
  const { document } = await query(db.from('invoice_documents').select('document').single());
  await query(db.auth.signOut());
  const b = await account();
  const other = await open(t, db, b.user);
  assert.notEqual(a.ctx.state.invoiceWorkspaceId, other.ctx.state.invoiceWorkspaceId);
  for (const table of ['invoice_documents', 'invoices', 'invoice_items'])
    assert.deepEqual(await query(db.from(table).select('*')), []);
  for (const next of [null, { ...document, status: 'Sent' }]) {
    const result = await db.rpc('save_personal_invoice', { p_document: next, p_previous: document });
    assert.equal(result.error?.code, '42501');
  }
  assert.equal((await db.from('invoice_items').insert({ invoice_id: document.id, name: 'Forbidden', quantity: 1,
    rate: 4, position: 2 })).error?.code, '42501');
  await query(db.auth.signOut());
});

test('local Supabase: missing references and occupied numbers preserve local records without double counting', local, async t => {
  const { db, account, query } = await localStack(t);
  const { user } = await account();
  const ui = await open(t, db, user, cacheFor(user, fixture()));
  const cache = structuredClone(ui.ctx.state);
  delete cache.invoiceWorkspaceId;
  const load = () => invoices.loadInvoices(db, cache.projectWorkspaceId, cache);
  cache.personal.invoices[0].projectId = 'missing';
  assert.match((await load()).review[0].reason, /missing/);
  cache.personal.invoices[0].projectId = '';
  cache.personal.invoices[0].clientId = 'missing';
  assert.match((await load()).review[0].reason, /missing/);
  cache.personal.invoices[0].clientId = '';
  cache.personal.invoices[0].id = 'other';
  cache.personal.invoices[0].number = 'i-1';
  const retryCache = structuredClone(cache);
  retryCache.personal.invoices.push({ ...cache.personal.invoices[0], number: 'Valid', id: 'valid', status: 'Sent' });
  const storage = cacheFor(user, retryCache);
  const conflict = await mount(t, db, user, storage);
  await conflict.wait();
  await conflict.go('finances');
  assert.equal(conflict.ctx.invoicesError, '');
  assert.match(conflict.subs['i-1'], /conflicts/);
  assert.equal(conflict.metrics['Net earnings'], money(0));
  assert.equal(conflict.ctx.records.invoices.length, 2);
  assert.equal(conflict.metrics['Outstanding invoices'], money(10));
  const reloaded = await open(t, db, user, storage);
  assert.equal(reloaded.ctx.state.invoiceReview.length, 1);
  await reloaded.press('Retry invoice import');
  await reloaded.wait();
  assert.equal(reloaded.ctx.state.invoiceReview.length, 1);
  assert.equal(reloaded.metrics['Outstanding invoices'], money(10));
  const kept = JSON.parse(storage.get(key(user)));
  assert.equal(kept.invoiceWorkspaceId, cache.projectWorkspaceId);
  assert.equal(kept.invoiceReview[0].invoice.id, 'other');
  assert.equal((await query(db.from('invoices').select('*'))).length, 2);
  cache.personal.invoices[0].number = 'Archived';
  const archived = (await load()).invoices.find(i => i.number === 'Archived');
  assert.equal(archived.clientId, '');
  assert.equal(archived.billingClient.name, 'Studio');
});

const mockClients = { ...clients, loadClients: async (_, workspace, cache) => ({ workspace, clients: cache.personal.clients }) };
const mockProjects = { ...projects, loadProjects: async () => [] };

test('pending invoice reads and writes cannot populate a different account', async t => {
  const pending = Promise.withResolvers();
  const write = Promise.withResolvers();
  const ui = await mount(t, {}, { id: 'a' }, new Map(), mockClients, mockProjects, {
    loadInvoices: async (_, workspace) => workspace === 'a' ? pending.promise : { invoices: [], review: [] },
    writeInvoice: async () => write.promise,
  });
  assert.ok(ui.ctx.invoicesLoading);
  ui.user = { id: 'b' };
  await ui.render();
  await ui.wait();
  await act(async () => pending.resolve({ invoices: fixture().personal.invoices, review: [] }));
  assert.deepEqual(ui.ctx.records.invoices, []);
  const save = ui.ctx.mutateInvoice(fixture().personal.invoices[0], 'create');
  ui.user = { id: 'c' };
  await ui.render();
  await ui.wait();
  write.resolve();
  assert.match(await save, /workspace changed/);
  assert.equal(ui.ctx.state.invoiceWorkspaceId, 'c');
  assert.deepEqual(ui.ctx.records.invoices, []);
});

test('demo invoices use local storage for direct sent, payment and deletion', async t => {
  const cache = fixture();
  cache.mode = 'demo';
  const user = { id: 'demo' };
  const storage = cacheFor(user, cache);
  const ui = await mount(t, {}, user, storage, mockClients, mockProjects);
  await ui.wait();
  await ui.go('finances');
  await draft(ui, 'sample');
  const set = storage.set.bind(storage);
  storage.set = () => { throw Error('storage full'); };
  await ui.press('Save as sent');
  assert.equal(ui.route, 'form');
  assert.equal(ui.inputs['Item description'], 'Consulting');
  assert.equal(ui.ctx.records.invoices.length, 0);
  storage.set = set;
  await ui.press('Save as sent');
  assert.equal(ui.metrics['Outstanding invoices'], money(21.82));
  assert.equal(JSON.parse(storage.get(key(user))).demo.invoices.length, 1);
  await detail(ui, first(ui).number);
  await ui.press('Mark as paid');
  assert.equal(first(ui).status, 'Paid');
  await ui.press('Delete invoice');
  await ui.press('confirm');
  assert.equal(JSON.parse(storage.get(key(user))).demo.invoices.length, 0);
  assert.equal(ui.ctx.records.invoices.length, 0);
  assert.deepEqual(ui.ctx.state.personal.invoices, cache.personal.invoices);
});
