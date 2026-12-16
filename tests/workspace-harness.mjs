import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import { randomUUID, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import * as jsx from 'react/jsx-runtime';
import ts from 'typescript';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
function compile(file, modules = {}) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  compileFunction(outputText, ['require', 'exports'])(name => modules[name] ?? {}, exports);
  return exports;
}
const uuid = {
  v4: randomUUID,
  v5(name, namespace) {
    const bytes = createHash('sha1').update(Buffer.from(namespace.replaceAll('-', ''), 'hex')).update(name).digest();
    bytes[6] = (bytes[6] & 15) | 80;
    bytes[8] = (bytes[8] & 63) | 128;
    return bytes.toString('hex', 0, 16).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
  },
};
const clients = compile('services/clients.ts', { expo: { uuid } });
const ledger = compile('services/ledger.ts');
const types = compile('types/workspace.ts');
const projects = compile('services/projects.ts', { expo: { uuid }, './clients': clients, './ledger': ledger, '../types/workspace': types });
const defaults = compile('services/workspace-defaults.ts');
const legacy = { id: 'local42', name: 'Studio', company: '', phone: '', email: '', address: '', notes: '' };
function fixture() {
  const cache = defaults.initialWorkspace();
  cache.personal.clients.push(legacy);
  cache.personal.projects.push({ id: 'p', clientId: legacy.id, name: 'Old work', description: 'Legacy', start: '2026-01-02', due: '', budget: 12.34, currency: 'USD', status: 'Active', priority: 'High', notes: 'Keep', tasks: [], milestones: ['Start'] });
  cache.personal.invoices.push({ id: 'i', clientId: legacy.id, status: 'Draft', number: 'I-1',
    items: [], discount: 0, tax: 0, currency: 'USD' });
  cache.demo.clients.push({ ...legacy, id: 'sample' });
  return cache;
}

// Drive the actual React provider, screens, form and confirmation callbacks.
// Native widgets, navigation and storage are in-memory doubles.
async function mount(t, db, user, storage, service = clients, projectService = projects) {
  const ui = { user, route: 'list', actions: {}, storage, alerts: [], metrics: {}, options: {}, inputs: {}, rows: [], kind: "client" };
  const root = createRoot({ nodeType: 11, addEventListener() {}, ownerDocument: { addEventListener() {} } });
  t.after(async () => { await act(() => root.unmount()); });
  const empty = () => null;
  const view = ({ children }) => children;
  const controls = {
    Button: ({ label, onPress }) => { ui.actions[label] = onPress; return null; },
    Card: ({ children, label, onPress }) => { if (onPress) ui.actions[label] = onPress; return children; },
    Screen: view, T: props => { if (props.accessibilityRole === 'alert') ui.alerts.push(props.children); return null; },
    Badge: empty, Tap: ({ label, onPress }) => { ui.actions[label] = onPress; return null; },
    IconButton: ({ label, onPress }) => { ui.actions[label] = onPress; return null; },
    Avatar: empty,
    Row: ({ title, onPress }) => { ui.rows.push(title); if (onPress) ui.actions[title] = onPress; return null; },
    Section: ({ action, onPress }) => { if (action) ui.actions[action] = onPress; return null; }, Back: empty, Header: empty, Empty: empty, Choices: empty,
    layout: {}, back: path => { ui.route = path === '/projects' ? 'projects' : 'list'; },
    ListScreen: ({ data, header, empty, render }) => {
      ui.list = data;
      return createElement(React.Fragment, {}, header, !data.length && empty, ...data.map(render));
    },
  };
  const modules = {
    react: React, 'react/jsx-runtime': jsx, expo: { uuid }, 'react-native': { View: view, useWindowDimensions: () => ({ width: 390 }) },
    'react-native-svg': { __esModule: true, default: empty, Path: empty, Circle: empty, Rect: empty },
    'react-native-reanimated': {
      __esModule: true, default: { View: empty }, useAnimatedStyle: empty,
      FadeIn: { duration: () => ({ reduceMotion: empty }) }, ReduceMotion: {},
    },
    '@/types/workspace': types,
    './projects': projectService,
    '@/components/dashboard/MetricCard': { MetricCard: ({ label, value }) => { ui.metrics[label] = value; return null; } },
    '@/components/dashboard/RevenueChart': { RevenueChart: empty },
    '@/components/dashboard/HomeSections': { ActivityList: empty, NoProjects: empty, QuickActions: empty, WorkspaceLabel: empty, Upcoming: empty },
    '@/components/navigation/WorkspaceNav': { Wordmark: empty },
    'expo-router': { useLocalSearchParams: () => ({ ...ui.params, id: ui.id, kind: ui.kind }) },
    './auth': { useAuth: () => ({ user: ui.user }) },
    './ledger': { id: randomUUID }, '@/services/ledger': compile('services/ledger.ts'),
    './workspace-defaults': defaults, './clients': service,
    '@/config/supabase': { supabase: db },
    '@react-native-async-storage/async-storage': { __esModule: true, default: {
      getItem: async key => storage.get(key), setItem: async (key, value) => storage.set(key, value),
    } },
    '@/components/ui/primitives': controls,
    '@/components/ui/fields': {
      Field: ({ label, value, onChangeText }) => { ui.inputs[label] = value; ui.actions[label] = onChangeText; return null; },
      Select: ({ label, options, onChange }) => { ui.actions[label] = onChange; ui.options[label] = options; return null; },
      DateField: ({ label, onChange }) => { ui.actions[label] = onChange; return null; },
      Sheet: view, optionsOf: values => values,
      Search: empty, Confirm: ({ onConfirm }) => { ui.actions.confirm = onConfirm; return null; },
    },
    '@/hooks/use-theme': { usePalette: () => ({}) },
    '@/components/ui/Icon': { Icon: empty },
    '@/services/navigation': {
      openClient: id => { ui.id = id; ui.route = 'detail'; },
      openProject: id => { ui.id = id; ui.route = 'project'; },
      edit: (kind, params) => { ui.kind = kind; ui.params = params; ui.id = params?.id; ui.route = 'form'; },
    },
  };
  const ws = modules['@/services/workspace'] = compile('services/workspace.tsx', modules);
  modules['@/components/ClientStatus'] = compile('components/ClientStatus.tsx', modules);
  modules['./FormLayout'] = compile('components/forms/FormLayout.tsx', modules);
  modules['@/components/forms/ClientForm'] = compile('components/forms/ClientForm.tsx', modules);
  modules['@/components/ProjectStatus'] = compile('components/ProjectStatus.tsx', modules);
  modules['@/components/records/ProjectCard'] = compile('components/records/ProjectCard.tsx', modules);
  modules['@/components/records/TaskCheck'] = compile('components/records/TaskCheck.tsx', modules);
  for (const type of ['Project', 'Task', 'Invoice', 'Expense']) {
    modules['@/components/forms/' + type + 'Form'] = compile('components/forms/' + type + 'Form.tsx', modules);
  }
  const screens = {
    dashboard: compile('app/(tabs)/index.tsx', modules).default,
    projects: compile('app/(tabs)/projects.tsx', modules).default,
    project: compile('app/project/[id].tsx', modules).default,
    list: compile('app/(tabs)/clients.tsx', modules).default,
    detail: compile('app/client/[id].tsx', modules).default,
    form: compile('app/edit/[kind].tsx', modules).default,
  };
  function Probe() {
    ui.ctx = ws.useWorkspace();
    return ui.ctx.ready && ui.user ? createElement(screens[ui.route]) : null;
  }
  ui.render = async () => act(async () => root.render(createElement(ws.WorkspaceProvider, {}, createElement(Probe))));
  ui.go = async (route, kind) => {
    ui.route = route; ui.kind = kind; ui.id = undefined; ui.params = {}; ui.rows = [];
    await ui.render();
  };
  ui.press = async (label, value) => {
    await act(async () => { await ui.actions[label](value); });
    await ui.render();
  };
  ui.wait = async () => {
    for (let n = 0; n < 100 && (!ui.ctx.ready || ui.ctx.clientsLoading || ui.ctx.projectsLoading); n++) await act(() => delay(25));
    assert.ok(ui.ctx.ready && !ui.ctx.clientsLoading && !ui.ctx.projectsLoading);
  };
  await ui.render();
  return ui;
}

async function localStack(t) {
  const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
  assert.match(docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'), /^(npipe|unix):/);
  assert.match(docker('port', 'supabase_kong_Frelio', '8000/tcp'), /:54321\b/);
  const db = createClient('http://127.0.0.1:54321', process.env.FRELIO_LOCAL_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const query = async promise => {
    const { data, error } = await promise;
    if (error) throw Error('Local request failed: ' + (error.code ?? error.status));
    return data;
  };
  const account = async () => {
    const credentials = { email: 'clients-' + randomUUID() + '@example.test', password: randomUUID() + 'Aa1!' };
    const { user, session } = await query(db.auth.signUp(credentials));
    assert.ok(session && /^[a-f0-9-]{36}$/.test(user.id));
    t.after(() => docker('exec', 'supabase_db_Frelio', 'psql', '-XAt', '-v', 'ON_ERROR_STOP=1',
      '-U', 'postgres', '-d', 'postgres', '-c',
      "delete from auth.users where id='" + user.id + "' and email='" + credentials.email + "'"));
    return { user, credentials };
  };
  return { db, account, query };
}
export { mount, fixture, legacy, defaults, clients, projects, localStack };
