import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { localStack, mount, ledger, clients } from './workspace-harness.mjs';

const local = { skip: !process.env.FRELIO_LOCAL_ANON_KEY };

test('duplicate signup and account switching retain separate personal workspaces', local, async t => {
  const { db, account, query } = await localStack(t);
  const workspace = () => query(db.from('workspaces').select('id,owner_id').single());
  const logout = async () => {
    await query(db.auth.signOut());
    assert.equal((await query(db.auth.getSession())).session, null);
  };
  const a = await account();
  const first = await workspace();
  assert.equal(first.owner_id, a.user.id);
  await logout();
  const duplicate = await db.auth.signUp({ ...a.credentials, password: randomUUID() + 'Aa1!' });
  assert.equal(duplicate.data.session, null);
  assert.ok(duplicate.error?.code === 'user_already_exists' || duplicate.data.user?.identities?.length === 0);
  const b = await account();
  const second = await workspace();
  assert.equal(second.owner_id, b.user.id);
  assert.notEqual(first.id, second.id);
  assert.deepEqual(await query(db.from('workspaces').select('id').eq('id', first.id)), []);
  await logout();
  await query(db.auth.signInWithPassword(a.credentials));
  assert.deepEqual(await workspace(), first);
  assert.deepEqual(await query(db.from('workspaces').select('id').eq('id', second.id)), []);
  await logout();
});

test('new personal account resumes setup, creates linked work and retains preferences', local, async t => {
  const { db, query, account } = await localStack(t);
  const { user, credentials } = await account('Sam Jones');
  const storage = new Map();
  const open = async (who, device = storage) => {
    const ui = await mount(t, db, who, device);
    await ui.wait();
    assert.equal(ui.ctx.clientsError, '');
    assert.equal(ui.ctx.projectsError, '');
    assert.equal(ui.ctx.invoicesError, '');
    assert.equal(ui.ctx.expensesError, '');
    await ui.go('dashboard');
    return ui;
  };
  const start = await open(user);
  assert.equal(start.ctx.state.mode, 'personal');
  assert.match(start.heading, /Sam$/);
  assert.equal(start.empty, 'Start with a client');
  assert.equal(start.ctx.records.activity.length, 0);
  assert.equal((await query(db.from('workspace_preferences').select('workspace_id').single())).workspace_id,
    start.ctx.state.clientWorkspaceId);
  await start.press('Set up workspace');
  for (let i = 0; i < 3; i++) await start.press('Continue');
  await start.press('Your name (optional)', 'River Lane');
  await start.press('Preferred currency', 'ZAR');
  const ui = await open(user);
  await ui.press('Resume setup');
  assert.equal(ui.inputs['Your name (optional)'], 'River Lane');
  await ui.press('Open workspace');
  assert.equal(ui.route, 'dashboard');
  assert.equal(ui.ctx.profile.currency, 'ZAR');
  assert.equal(ui.ctx.state.onboarded, true);
  assert.match(ui.heading, /River$/);
  await ui.go('settings', 'business');
  await ui.press('Business name', 'Studio');
  await ui.press('Save changes');
  await ui.go('settings');
  await ui.press('Invoice prefix', 'ST');
  await ui.press('Default payment terms', '7');
  await ui.press('Default invoice notes', 'Thank you');
  await ui.press('Save changes');
  await ui.go('dashboard');
  ui.navigation = [];
  await ui.press('Add client');
  await ui.press('Client name', 'Oak');
  await ui.press('Add client');
  assert.equal(ui.route, 'dashboard');
  await ui.press('Create linked project');
  assert.equal(ui.params.clientId, ui.ctx.records.clients[0].id);

  await ui.press('Project name', 'Print');
  await ui.press('Create project');
  const project = ui.ctx.records.projects[0];
  assert.equal(project.clientId, ui.ctx.records.clients[0].id);
  assert.equal(ui.route, 'dashboard');
  assert.equal(ui.empty, 'No active projects');
  await ui.go('projects');
  await ui.press('Open Print');
  await ui.press('Add task');
  await ui.press('Task name', 'Check');
  await ui.press('Save changes');
  assert.equal(ui.route, 'project');
  await ui.press('Create invoice');
  await ui.press('Item description', 'Design');
  await ui.press('Quantity', '1');
  await ui.press('Rate', '1000');
  await ui.press('Save draft');
  assert.equal(ui.route, 'project');
  const draft = ui.ctx.records.invoices[0];
  assert.equal(draft.status, 'Draft');
  assert.equal(draft.currency, 'ZAR');
  assert.equal(draft.projectId, project.id);
  assert.equal(draft.notes, 'Thank you');
  assert.equal(draft.due, ledger.offsetDate(7));
  assert.match(draft.number, /^ST-/);
  await ui.go('finances');
  await ui.press('Invoices');
  await ui.press('Open ' + draft.number);
  assert.equal(ui.values.at(-1), ledger.money(1000, 'ZAR'));
  await ui.go('finances');
  await ui.press('Add expense');
  await ui.press('Description', 'Paper');
  await ui.press('Amount', '149.95');
  await ui.press('Add expense');
  await ui.go('settings');
  await ui.press('Default currency', 'USD');
  await ui.press('Save changes');
  await ui.go('dashboard');
  await ui.press('Profile and settings');
  assert.equal(ui.route, 'more');
  assert.equal(ui.heading, 'Profile & settings');
  assert.ok(ui.actions['Edit profile'] && ui.actions['Sign out']);
  await ui.press('Dark');
  await ui.press('Explore demo workspace');
  assert.equal(ui.ctx.records.clients.length, 0);
  await ui.press('Open personal workspace');
  await query(db.auth.signOut());
  const other = await account('Kelly');
  const second = await open(other.user);
  assert.equal(second.ctx.profile.name, 'Kelly');
  assert.equal(second.ctx.profile.prefix, 'INV');
  assert.equal(second.ctx.records.clients.length, 0);
  assert.equal(second.ctx.state.onboarded, false);
  assert.equal(second.ctx.state.preferences.appearance, 'System');
  await second.press('Set up workspace');
  await second.press('Skip introduction');
  assert.equal(second.route, 'dashboard');
  assert.equal(second.ctx.state.onboarded, true);
  assert.equal(second.ctx.profile.name, 'Kelly');
  await second.go('settings', 'profile');
  await second.press('Full name', 'Kelly Smith');
  await second.press('Save changes');
  assert.equal((await query(db.from('profiles').select('name').single())).name, 'Kelly Smith');
  await query(db.auth.signOut());
  const login = await query(db.auth.signInWithPassword(credentials));
  const resume = await open(login.user);
  assert.equal(resume.ctx.state.onboarded, true);
  assert.equal(resume.ctx.state.preferences.appearance, 'Dark');
  assert.equal(resume.ctx.records.projects[0].tasks[0].name, 'Check');
  const clean = await open(login.user, new Map());
  assert.equal(clean.ctx.profile.business, 'Studio');
  assert.equal(clean.ctx.profile.name, 'River Lane');
  assert.equal(clean.ctx.profile.currency, 'USD');
  assert.equal(clean.ctx.profile.prefix, 'ST');
  assert.equal(clean.ctx.records.invoices[0].currency, 'ZAR');
  assert.equal(clean.ctx.records.expenses[0].currency, 'ZAR');
  assert.equal(clean.ctx.state.preferences.appearance, 'System');
});

async function recoveryTarget(email) {
  const inbox = 'http://127.0.0.1:54324/api/v1';
  let message;
  for (let i = 0; i < 30 && !message; i++) {
    const result = await (await fetch(inbox + '/search?query=' + encodeURIComponent('to:' + email))).json();
    message = result.messages?.find(m => m.To.some(to => to.Address === email));
    if (!message) await delay(100);
  }
  assert.ok(message, 'No local recovery email received');
  const path = inbox + '/message/' + message.ID;
  const mail = await (await fetch(path)).json();
  const link = mail.HTML.match(/href="([^"]*verify[^"]*)"/)?.[1].replaceAll('&amp;', '&');
  assert.ok(link, 'Missing recovery link');
  const target = new URL(link);
  assert.ok(['localhost', '127.0.0.1'].includes(target.hostname) && target.port === '54321');
  return 'http://127.0.0.1:54321' + target.pathname + target.search;
}

test('installed-app PKCE reset returns to the exact native route and consumes the verifier once', local, async t => {
  const { account, query } = await localStack(t);
  const { credentials, user } = await account();
  const native = createClient('http://127.0.0.1:54321', process.env.FRELIO_LOCAL_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
  });
  const redirectTo = 'frelio://auth/callback';
  await query(native.auth.resetPasswordForEmail(credentials.email, { redirectTo }));
  const response = await fetch(await recoveryTarget(credentials.email), { redirect: 'manual' });
  const destination = new URL(response.headers.get('location'));
  assert.ok(destination.href.split(/[?#]/)[0] === redirectTo, 'Unexpected recovery destination');
  const code = destination.searchParams.get('code');
  assert.ok(code && !destination.hash.includes('access_token'), 'PKCE code required');
  const exchanged = await query(native.auth.exchangeCodeForSession(code));
  assert.equal(exchanged.user.id, user.id);
  assert.equal(exchanged.redirectType, 'recovery');
  const password = randomUUID() + 'Aa1!';
  await query(native.auth.updateUser({ password }));
  await query(native.auth.signOut());
  assert.ok((await native.auth.exchangeCodeForSession(code)).error);
  assert.ok((await native.auth.signInWithPassword(credentials)).error);
  const login = await query(native.auth.signInWithPassword({ email: credentials.email, password }));
  assert.equal(login.user.id, user.id);
});

test('local recovery email changes password and cannot be reused', local, async t => {
  const { db, account, query } = await localStack(t);
  const { credentials, user } = await account();
  await query(db.auth.signOut());
  // Simulate Expo Go on a LAN address. Never follow the redirect with credentials.
  await query(db.auth.resetPasswordForEmail(credentials.email, { redirectTo: 'exp://192.0.2.1:8082/--/auth/callback' }));
  const target = await recoveryTarget(credentials.email);
  const verify = async () => {
    const response = await fetch(target, { redirect: 'manual' });
    const destination = new URL(response.headers.get('location'));
    assert.ok(destination.href.split(/[?#]/)[0] === 'frelio://auth/callback',
      'Unlisted redirect must fall back to Frelio, never loopback or an arbitrary Expo host');
    return new URLSearchParams(destination.hash.slice(1));
  };
  const params = await verify();
  assert.ok(params.has('access_token') && params.has('refresh_token'), 'No recovery session');
  await query(db.auth.setSession({ access_token: params.get('access_token'), refresh_token: params.get('refresh_token') }));
  const password = randomUUID() + 'Aa1!';
  await query(db.auth.updateUser({ password }));
  await query(db.auth.signOut());
  assert.ok((await db.auth.signInWithPassword(credentials)).error);
  const login = await query(db.auth.signInWithPassword({ email: credentials.email, password }));
  assert.equal(login.user.id, user.id);
  assert.ok(!(await verify()).has('access_token'));
});

test('local generated signup confirmation provisions one workspace and rejects a replay', local, async t => {
  const { db, query } = await localStack(t);
  // The development stack auto-confirms ordinary signups. Request a one-time
  // signup link through its local admin API without changing Auth settings.
  const admin = createClient('http://127.0.0.1:54321',
    execFileSync('docker', ['exec', 'supabase_studio_Frelio', 'printenv', 'SUPABASE_SERVICE_KEY'],
      { encoding: 'utf8' }).trim(),
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const email = 'confirmation-' + randomUUID() + '@example.test';
  const password = randomUUID() + 'Aa1!';
  const { user, properties } = await query(admin.auth.admin.generateLink({ type: 'signup', email, password }));
  assert.equal(user.email, email);
  t.after(() => query(admin.auth.admin.deleteUser(user.id)));
  const confirm = () => db.auth.verifyOtp({ type: 'signup', token_hash: properties.hashed_token });
  const verified = await query(confirm());
  assert.equal(verified.session.user.id, user.id);
  assert.ok((await confirm()).error);
  assert.equal((await query(db.from('workspaces').select('owner_id').single())).owner_id, user.id);
  await query(db.auth.signOut());
  const login = await query(db.auth.signInWithPassword({ email, password }));
  assert.equal(login.user.id, user.id);
});

test('pending or failed provisioning never offers an empty client workspace', async t => {
  const pending = Promise.withResolvers();
  const ui = await mount(t, {}, { id: 'new' }, new Map(), { ...clients, loadClients: () => pending.promise });
  await ui.go('dashboard');
  assert.equal(ui.ctx.clientsLoading, true);
  assert.equal(ui.empty, undefined);
  assert.equal(ui.metrics['Active projects'], '—');
  await act(async () => pending.reject(Error('Offline')));
  await ui.wait();
  assert.ok(ui.ctx.clientsError);
  assert.equal(ui.metrics['Active projects'], '—');
  assert.equal(ui.empty, undefined);
  await ui.go('settings', 'profile');
  assert.equal(ui.inputs['Full name'], undefined);
  assert.equal(typeof ui.actions.Retry, 'function');
});
