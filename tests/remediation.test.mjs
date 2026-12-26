import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { act } from 'react';
import { localStack, mount, clients, invoices, ledger } from './workspace-harness.mjs';
import { recentPassword, deletionHandler } from '../supabase/functions/delete-account/handler.ts';

const local = { skip: !process.env.FRELIO_LOCAL_ANON_KEY };
test('deletion rejects stale verification, wrong owner and missing authentication', async () => {
  const token =
    'x.' +
    Buffer.from(
      JSON.stringify({ sub: 'a', role: 'authenticated', amr: [{ method: 'password', timestamp: 100 }] }),
    ).toString('base64url') +
    '.x';
  assert.equal(recentPassword(token, 'a', 221), false);
  assert.equal(recentPassword(token, 'b', 102), false);
  assert.equal(recentPassword(token, 'a', 102), true);
  const r = await deletionHandler(
    () => 'test',
    async () => assert.fail(),
  )(new Request('https://example.test', { method: 'POST' }));
  assert.equal(r.status, 401);
});
test('local deletion binds fresh password proof to account and preserves second user', local, async (t) => {
  const a = await localStack(t),
    b = await localStack(t);
  const { user, credentials } = await a.account(),
    other = (await b.account()).user;
  const { session } = await a.query(a.db.auth.signInWithPassword(credentials));
  const workspace = (await a.query(a.db.from('profiles').select('workspace_id').single())).workspace_id;
  const bill = {
    id: randomUUID(),
    number: 'QA',
    status: 'Paid',
    currency: 'ZAR',
    clientId: '',
    projectId: '',
    issue: '2026-01-01',
    due: '2026-01-31',
    paidOn: '2026-01-02',
    notes: '',
    items: [{ id: randomUUID(), name: 'QA', quantity: 1, rate: 100 }],
    discount: 0,
    tax: 0,
  };
  await invoices.writeInvoice(
    a.db,
    workspace,
    { clients: [], projects: [], invoices: [] },
    bill,
    'create',
    () => true,
  );
  for (const q of [
    a.db.from('invoices').update({ issue_date: '2026-01-20' }).eq('id', bill.id),
    a.db.from('invoices').update({ status: 'Sent', paid_on: null }).eq('id', bill.id),
    a.db.from('invoice_items').update({ rate: 200 }).eq('invoice_id', bill.id),
    a.db.from('invoice_items').delete().eq('invoice_id', bill.id),
    a.db.from('invoices').delete().eq('id', bill.id),
  ])
    assert.equal((await q).error?.code, 'P0001');
  const invoke = (id, phrase) =>
    a.db.functions.invoke('delete-account', {
      body: {},
      headers: { 'x-account-id': id, 'x-confirm-deletion': phrase },
    });
  assert.equal((await invoke(other.id, 'DELETE')).error?.context?.status, 403);
  assert.equal((await invoke(user.id, 'no')).error?.context?.status, 400);
  const profile = () => a.query(a.db.from('profiles').select('id'));
  assert.equal((await profile()).length, 1);
  assert.deepEqual(await a.query(invoke(user.id, 'DELETE')), { deleted: true });
  // Reuse the pre-deletion session before any Auth call can clear it locally.
  assert.deepEqual(await profile(), []);
  assert.deepEqual(await a.query(a.db.from('invoices').select('id')), []);
  assert.ok((await a.db.auth.getUser(session.access_token)).error);
  assert.ok((await a.db.auth.refreshSession({ refresh_token: session.refresh_token })).error);
  assert.equal((await b.query(b.db.from('profiles').select('id').single())).id, other.id);
});
test('stale expenses, clients and settings cannot overwrite newer data', local, async (t) => {
  const a = await localStack(t),
    b = await localStack(t);
  const { user, credentials } = await a.account();
  await b.query(b.db.auth.signInWithPassword(credentials));
  const left = await mount(t, a.db, user, new Map());
  await left.wait();
  const expense = {
    id: randomUUID(),
    name: 'Paper',
    amount: 50,
    date: ledger.iso(),
    currency: 'ZAR',
    category: 'Office',
    projectId: '',
  };
  const c = { id: randomUUID(), name: 'Test', company: '', email: '', phone: '', notes: '', address: '' };
  await act(async () => {
    assert.equal(await left.ctx.mutateExpense(expense, 'create'), null);
  });
  await act(async () => {
    assert.equal(await left.ctx.mutateClient(c, 'create'), null);
  });
  const right = await mount(t, b.db, user, new Map());
  await right.wait();
  await act(async () => {
    assert.equal(await left.ctx.mutateExpense({ ...expense, amount: 75 }, 'edit'), null);
  });
  await act(async () => {
    assert.equal(await left.ctx.mutateClient({ ...c, phone: '0123456789' }, 'edit'), null);
  });
  await act(async () => {
    assert.equal(await left.ctx.saveProfile({ ...left.ctx.profile, name: 'A' }, 'profile'), null);
  });
  for (const action of ['edit', 'delete']) {
    assert.match(await right.ctx.mutateExpense({ ...expense, name: 'New' }, action), /changed elsewhere/);
    assert.match(await right.ctx.mutateClient({ ...c, company: 'New' }, action), /changed elsewhere/);
  }
  assert.match(
    await right.ctx.saveProfile({ ...right.ctx.profile, name: 'B' }, 'profile'),
    /changed elsewhere/,
  );
  assert.equal((await a.query(a.db.from('expenses').select('amount').single())).amount, 75);
  assert.equal((await a.query(a.db.from('clients').select('phone').single())).phone, '0123456789');
  await act(async () => right.ctx.refreshWorkspace());
  await right.wait();
  const revised = right.ctx.records.expenses.find((x) => x.id === expense.id);
  assert.equal(revised.amount, 75);
  await act(async () =>
    assert.equal(await right.ctx.mutateExpense({ ...revised, name: 'Reviewed' }, 'edit'), null),
  );
  assert.deepEqual(await a.query(a.db.from('expenses').select('name,amount').single()), {
    name: 'Reviewed',
    amount: 75,
  });
});
test('large money intermediates and business date match Postgres', () => {
  assert.equal(
    ledger.totals([{ quantity: 854.092, rate: 432629593.75 }], 3.68, 77.25).total,
    630846351288.82,
  );
  assert.equal(ledger.iso(ledger.businessDate(new Date('2026-02-28T23:30Z'))), '2026-03-01');
});

test('malformed cache survives retry, failed backup and successful scoped recovery', local, async (t) => {
  const a = await localStack(t);
  const { user } = await a.account(),
    key = 'frelio.workspace.v1.' + user.id;
  const data = new Map([
    [key, '{"unfinished":'],
    ['other', 'untouched'],
  ]);
  const ui = await mount(t, a.db, user, data);
  assert.ok(ui.ctx.loadError && !ui.ctx.ready);
  await act(async () => ui.ctx.retry());
  assert.equal(data.get(key), '{"unfinished":');
  data.set(key + '.recovery', 'older copy');
  await act(async () => assert.match(await ui.ctx.recoverCache(), /Could not verify/));
  assert.equal(data.get(key + '.recovery'), 'older copy');
  assert.equal(data.get(key), '{"unfinished":');
  data.delete(key + '.recovery');
  await act(async () => assert.equal(await ui.ctx.recoverCache(), null));
  await ui.wait();
  assert.equal(data.get(key + '.recovery'), '{"unfinished":');
  assert.equal(ui.ctx.state.recoveryCopy, true);
  assert.equal(ui.ctx.state.mode, 'personal');
  await act(async () => ui.ctx.eraseLocal(user.id));
  assert.deepEqual([...data], [['other', 'untouched']]);
});
test('nested workspace corruption and unsupported versions cannot mount or write through', async (t) => {
  const { fixture } = await import('./workspace-harness.mjs');
  const user = { id: randomUUID() },
    key = 'frelio.workspace.v1.' + user.id;
  for (const damage of [
    (w) => w.version++,
    (w) => (w.profile.email = null),
    (w) => (w.personal.projects[0].tasks = [null]),
    (w) => (w.demo.clients = [null]),
    (w) => (w.personal.invoices[0].items[0].rate = 'bad'),
  ]) {
    const w = fixture();
    damage(w);
    const raw = JSON.stringify(w);
    const store = new Map([[key, raw]]);
    const ui = await mount(t, null, user, store);
    assert.ok(ui.ctx.loadError && !ui.ctx.ready);
    assert.equal(store.get(key), raw);
  }
});

test('unsafe financial sums produce an explicit range error instead of rounded dashboard figures', () => {
  const expense = { date: '2026-02-01', currency: 'ZAR', amount: 50000000000000 };
  const month = ledger.series(
    { invoices: [], expenses: [expense, expense] },
    'ZAR',
    'This month',
    new Date('2026-02-05T12:00:00'),
  );
  assert.ok(Number.isNaN(month[0].expense));
  assert.equal(ledger.money(month[0].expense, 'ZAR'), 'Outside supported range');
});

test(
  'mobile password verification denies signed-out, switched or wrong-password requests before scoped deletion',
  local,
  async (t) => {
    const { compile } = await import('./workspace-harness.mjs');
    const { createClient } = await import('@supabase/supabase-js');
    const a = await localStack(t),
      b = await localStack(t);
    const { user, credentials } = await a.account();
    const second = await b.account();
    const original = process.env.EXPO_PUBLIC_SUPABASE_URL,
      key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
    try {
      process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
      process.env.EXPO_PUBLIC_SUPABASE_KEY = process.env.FRELIO_LOCAL_ANON_KEY;
      const module = compile('config/supabase.ts', { '@supabase/supabase-js': { createClient } });
      await assert.rejects(module.deleteOwnAccount(user.id, credentials.password), /Account changed/);
      await a.query(module.supabase.auth.signInWithPassword(credentials));
      await assert.rejects(
        module.deleteOwnAccount(second.user.id, credentials.password),
        /Account changed/,
      );
      assert.equal(await module.deleteOwnAccount(user.id, 'incorrect-password'), false);
      assert.equal(await module.deleteOwnAccount(user.id, credentials.password), true);
      assert.ok((await a.db.auth.getUser()).error);
      assert.equal((await b.db.auth.getUser()).data.user.id, second.user.id);
      await module.supabase.auth.signOut({ scope: 'local' });
      await module.supabase.auth.stopAutoRefresh();
    } finally {
      if (original === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
      else process.env.EXPO_PUBLIC_SUPABASE_URL = original;
      if (key === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_KEY;
      else process.env.EXPO_PUBLIC_SUPABASE_KEY = key;
    }
  },
);

test(
  'transient cache failure retries without replacement and another account can sign in safely',
  local,
  async (t) => {
    const a = await localStack(t),
      b = await localStack(t);
    const first = await a.account(),
      second = await b.account();
    const key = 'frelio.workspace.v1.' + first.user.id;
    const { fixture } = await import('./workspace-harness.mjs');
    const cache = fixture();
    cache.mode = 'demo';
    const raw = JSON.stringify(cache);
    let unavailable = true;
    class Intermittent extends Map {
      get(slot) {
        if (unavailable && slot === key) throw Error('busy');
        return super.get(slot);
      }
    }
    const data = new Intermittent([[key, raw]]);
    const ui = await mount(t, a.db, first.user, data);
    assert.ok(ui.ctx.loadError && !ui.ctx.ready);
    unavailable = false;
    assert.equal(data.get(key), raw);
    await act(async () => ui.ctx.retry());
    await ui.wait();
    assert.equal(ui.ctx.records.clients[0].name, 'Studio');
    assert.equal(data.has(key + '.recovery'), false);
    ui.user = null;
    await ui.render();
    data.set(key, 'damaged');
    ui.user = first.user;
    await ui.render();
    assert.ok(ui.ctx.loadError);
    ui.user = null;
    await ui.render();
    await a.query(a.db.auth.signInWithPassword(second.credentials));
    ui.user = second.user;
    await ui.render();
    await ui.wait();
    assert.equal(ui.ctx.records.clients.length, 0);
    assert.equal(data.get(key), 'damaged');
  },
);
