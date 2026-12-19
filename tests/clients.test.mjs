import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { act } from 'react';
import { mount, fixture, legacy, clients, localStack } from './workspace-harness.mjs';

test('local links and invoice snapshots survive refresh and deletion', () => {
  const r = fixture().personal;
  const updated = clients.replaceClients(r, [{ ...legacy, name: 'Renamed' }]);
  assert.equal(updated.projects[0].clientId, updated.clients[0].id);
  const deleted = clients.replaceClients(updated, []);
  assert.equal(deleted.projects[0].clientId, '');
  assert.equal(deleted.invoices[0].billingClient.name, 'Renamed');
  assert.equal(r.clients.length, 1);
});

test('ambiguous local IDs and mismatched ownership stop before import', async () => {
  const db = { from(table) {
    assert.equal(table, 'profiles');
    return { select: () => ({ eq: () => ({ single: () => ({ data: { workspace_id: randomUUID() } }) }) }) };
  } };
  const cache = fixture();
  cache.personal.clients.push(legacy);
  await assert.rejects(clients.loadClients(db, 'a', cache), clients.LocalClientConflict);
  cache.personal.clients.pop();
  cache.clientWorkspaceId = randomUUID();
  await assert.rejects(clients.loadClients(db, 'a', cache), clients.LocalClientConflict);
  assert.equal(cache.personal.clients.length, 1);
});

test('a slow response for the previous account cannot replace the new list', async t => {
  const pending = Promise.withResolvers();
  const service = {
    ...clients,
    loadClients: async (_, id) => id === 'a' ? pending.promise : { workspace: id, clients: [] },
  };
  const ui = await mount(t, {}, { id: 'a' }, new Map(), service);
  assert.equal(ui.ctx.clientsLoading, true);
  ui.user = { id: 'b' };
  await ui.render();
  await ui.wait();
  await act(async () => pending.resolve({ workspace: 'a', clients: [legacy] }));
  assert.equal(ui.ctx.state.clientWorkspaceId, 'b');
  assert.deepEqual(ui.list, []);
});

test('failed load and save stay retryable and a late write cannot cross accounts', async t => {
  let attempts = 0;
  const pending = Promise.withResolvers();
  const service = {
    ...clients,
    async loadClients(db, id) {
      if (++attempts === 1) throw Error('offline');
      return { workspace: id, clients: id === 'a' ? [legacy] : [] };
    },
    async writeClient() { if (attempts++ === 2) throw Error('offline'); return pending.promise; },
  };
  const ui = await mount(t, {}, { id: 'a' }, new Map(), service);
  await ui.wait();
  assert.ok(ui.ctx.clientsError);
  await ui.press('Retry');
  await ui.wait();
  assert.equal(ui.list.length, 1);
  await ui.press('Add client');
  await ui.press('Client name', 'New');
  await ui.press('Add client');
  assert.equal(ui.route, 'form');
  assert.ok(ui.alerts.length);
  assert.equal(ui.ctx.records.clients.length, 1);
  const write = ui.ctx.mutateClient(legacy, 'edit');
  ui.route = 'list';
  ui.user = { id: 'b' };
  await ui.render();
  pending.resolve(legacy);
  assert.ok(await write);
  await ui.wait();
  assert.equal(ui.list.length, 0);
});

// Opt in with the local CLI's ANON_KEY only. Never read the app's .env.
// The API uses ordinary signed-in sessions. Docker only cleans up fixtures.
test('loopback Supabase: user-scoped import, screen CRUD, repeat login, RLS and SET NULL', {
  skip: !process.env.FRELIO_LOCAL_ANON_KEY,
}, async t => {
  const { db, account, query } = await localStack(t);
  const a = await account();
  const cache = fixture();
  const key = 'frelio.workspace.v1.' + a.user.id;
  const storage = new Map([[key, JSON.stringify(cache)]]);
  const ui = await mount(t, db, a.user, storage);
  await ui.wait();
  assert.equal(ui.ctx.clientsError, '');
  assert.equal(ui.list.length, 1);
  assert.equal(ui.list[0].id, legacy.id);
  assert.equal(ui.ctx.state.demo.clients[0].id, 'sample');
  const workspace = ui.ctx.state.clientWorkspaceId;
  const again = await clients.loadClients(db, a.user.id, cache);
  assert.equal(again.clients.length, 1);
  assert.equal(again.workspace, workspace);
  const conflict = fixture();
  conflict.personal.clients = [{ ...legacy, name: 'Different local record' }];
  await assert.rejects(clients.loadClients(db, a.user.id, conflict), clients.LocalClientConflict);
  await ui.press('Add client');
  await ui.press('Client name', 'New client');
  await ui.press('Add client');
  assert.equal(ui.route, 'list');
  assert.equal(ui.list.length, 2);
  const created = ui.list.find(c => c.name === 'New client');
  await clients.writeClient(db, workspace, created, 'create');
  await ui.press('Open New client');
  await ui.press('Edit client');
  await ui.press('Client name', 'Renamed client');
  await ui.press('Save changes');
  assert.equal(ui.list.find(c => c.id === created.id).name, 'Renamed client');
  await query(db.auth.signOut());
  ui.user = null;
  await ui.render();
  assert.ok(storage.has(key));
  const b = await account();
  ui.user = b.user;
  await ui.render();
  await ui.wait();
  assert.equal(ui.ctx.clientsError, '');
  assert.equal(ui.list.length, 0);
  assert.notEqual(ui.ctx.state.clientWorkspaceId, workspace);
  assert.deepEqual(await query(db.from('clients').select('id')), []);
  assert.deepEqual(await query(db.from('clients').update({ name: 'Forbidden' }).eq('id', created.id).select('id')), []);
  assert.deepEqual(await query(db.from('clients').delete().eq('id', created.id).select('id')), []);
  const denied = await db.from('clients').insert({ name: 'Forbidden', workspace_id: workspace });
  assert.equal(denied.error?.code, '42501');
  await query(db.auth.signOut());
  const login = await query(db.auth.signInWithPassword(a.credentials));
  ui.user = login.user;
  await ui.render();
  await ui.wait();
  assert.equal(ui.ctx.state.clientWorkspaceId, workspace);
  assert.equal(ui.list.length, 2);
  assert.equal(ui.list.find(c => c.id === created.id).name, 'Renamed client');
  assert.equal(ui.ctx.records.projects[0].clientId, legacy.id);
  const saved = await query(db.from('clients').select('id').eq('name', 'Studio').single());
  const reference = { workspace_id: workspace, client_id: saved.id };
  await query(db.from('projects').insert({ ...reference, name: 'Referencing project' }));
  await query(db.from('invoices').insert({ ...reference, number: 'TEST-1', due_date: '2030-01-01' }));
  await ui.press('Open Studio');
  await ui.press('Delete client');
  await ui.press('confirm');
  assert.equal(ui.list.length, 1);
  assert.equal(ui.ctx.records.projects[0].clientId, '');
  assert.equal(ui.ctx.records.invoices[0].billingClient.name, 'Studio');
  assert.equal((await query(db.from('projects').select('client_id').eq('name', 'Referencing project').single())).client_id, null);
  const billed = await query(db.from('invoices').select('client_id,billing_client_name').eq('number', 'TEST-1').single());
  assert.equal(billed.client_id, null);
  assert.equal(billed.billing_client_name, 'Studio');
  assert.equal((await clients.loadClients(db, a.user.id, JSON.parse(storage.get(key)))).clients.length, 1);
  await query(db.auth.signOut());
});
