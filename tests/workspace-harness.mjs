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
export function compile(file, modules = {}) {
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
const dependencies = { expo: { uuid }, './clients': clients, './ledger': ledger, '../types/workspace': types };
const children = compile('services/project-children.ts', dependencies);
const projects = compile('services/projects.ts', { ...dependencies, './project-children': children });
const expenses = compile('services/expenses.ts', { ...dependencies, './project-children': children });
const invoices = compile('services/invoices.ts', { ...dependencies, './project-children': children });
const defaults = compile('services/workspace-defaults.ts');
const legacy = { id: 'local42', name: 'Studio', company: '', phone: '', email: '', address: '', notes: '' };
function fixture() {
  const cache = defaults.initialWorkspace();
  cache.personal.clients.push(legacy);
  cache.personal.projects.push({ id: 'p', clientId: legacy.id, name: 'Old work', description: 'Legacy', start: '2026-01-02', due: '', budget: 12.34, currency: 'USD', status: 'Active', priority: 'High', notes: 'Keep', tasks: [], milestones: ['Start'] });
  cache.personal.invoices.push({ id: 'i', clientId: legacy.id, status: 'Draft', number: 'I-1',
    projectId: '', issue: '2026-01-01', due: '2026-01-31', paidOn: '', notes: '',
    items: [{ id: 'l', name: 'Design', quantity: 1, rate: 10 }], discount: 0, tax: 0, currency: 'USD' });
  cache.demo.clients.push({ ...legacy, id: 'sample' });
  return cache;
}

// Drive the actual React provider, screens, form and confirmation callbacks.
// Native widgets, navigation and storage are in-memory doubles.
async function mount(t, db, user, storage, service = clients, projectService = projects, invoiceService = invoices) {
  const ui = { user, route: 'list', actions: {}, storage, labels: [], values: [], subs: {}, alerts: [], metrics: {}, options: {}, inputs: {}, rows: [], kind: "client" };
  const root = createRoot({ nodeType: 11, addEventListener() {}, ownerDocument: { addEventListener() {} } });
  t.after(async () => { await act(() => root.unmount()); });
  const empty = () => null;
  const view = ({ children }) => children;
  const controls = {
    Button: ({ label, onPress }) => { ui.actions[label] = onPress; return null; },
    Card: ({ children, label, onPress }) => { if (onPress) ui.actions[label] = onPress; return children; },
    Screen: view, T: props => {
      if (Array.isArray(props.children) && props.children[1] === '%') ui.progress = props.children[0];
      if (['section', 'value'].includes(props.variant)) ui.values.push(props.children); if (props.variant === 'label') ui.labels.push(props.children); if (props.accessibilityRole === 'alert') ui.alerts.push(props.children); return null; },
    Skeleton: empty, Badge: empty, Tap: ({ label, onPress, children }) => { if (label) ui.actions[label] = onPress; return children; },
    IconButton: ({ label, onPress }) => { ui.actions[label] = onPress; return null; },
    Avatar: empty,
    Row: ({ title, onPress, end, sub }) => { ui.subs[title] = sub; ui.rows.push(title); if (onPress) ui.actions[title] = onPress; return end ?? null; },
    Section: ({ action, onPress }) => { if (action) ui.actions[action] = onPress; return null; }, Back: empty, Header: ({ title }) => { ui.heading = title; return null; },
    Empty: ({ action, onPress, title }) => { ui.empty = title; if (action) ui.actions[action] = onPress; return null; }, Choices: ({ options, onChange }) => { for (const v of options) ui.actions[v] = () => onChange(v); return null; },
    layout: {}, back: path => {
      if (ui.navigation?.length) {
        Object.assign(ui, ui.navigation.pop());
        return;
      }
      ui.route = path === '/projects' ? 'projects' : path === '/finances' ? 'finances' : 'list'; },
    ListScreen: ({ data, header, empty, render }) => {
      ui.list = data;
      return createElement(React.Fragment, {}, header, !data.length && empty, ...data.map(render));
    },
  };
  const modules = {
    react: React, 'react/jsx-runtime': jsx, expo: { uuid }, 'react-native': { View: view, useWindowDimensions: () => ({ width: 390 }) },
    'react-native-svg': { __esModule: true, default: empty, Path: empty, Circle: empty, Rect: empty },
    'react-native-reanimated': {
      __esModule: true, default: { View: view }, useAnimatedStyle: empty, useReducedMotion: () => false,
      ZoomIn: { duration: () => ({ reduceMotion: empty }) }, FadeIn: { duration: () => ({ reduceMotion: empty }) }, ReduceMotion: {},
    },
    '@/types/workspace': types,
    './expenses': expenses, './projects': projectService, './invoices': invoiceService,
    '@/components/dashboard/MetricCard': { MetricCard: ({ label, value }) => { ui.metrics[label] = value; return null; } },
    '@/components/dashboard/RevenueChart': { RevenueChart: empty },
    '@/components/dashboard/HomeSections': { ActivityList: empty, NoProjects: empty, QuickActions: empty, WorkspaceLabel: empty, Upcoming: empty },
    '@/components/navigation/WorkspaceNav': { Wordmark: empty },
    'expo-router': { router: {
      push: path => { ui.route = path.slice(1); },
      replace: path => { ui.route = path === '/' ? 'dashboard' : path.slice(1); },
    }, useLocalSearchParams: () => ({ ...ui.params, id: ui.id, kind: ui.kind }) },
    './auth': { useAuth: () => ({ user: ui.user }) },
    './ledger': { id: randomUUID }, '@/services/ledger': compile('services/ledger.ts'),
    './workspace-cache': compile('services/workspace-cache.ts', dependencies),
    './protected-storage': { seal: async (_, value) => value, unseal: async (_, value) => value, forgetWorkspaceKey: async () => {} },
    './workspace-defaults': defaults, './clients': service,
    '@/config/supabase': { supabase: db },
    '@react-native-async-storage/async-storage': { __esModule: true, default: {
      multiRemove: async keys => keys.forEach(key => storage.delete(key)), getItem: async key => storage.get(key), setItem: async (key, value) => storage.set(key, value),
    } },
    '@/components/ui/primitives': controls,
    '@/hooks/use-motion-preference': { useMotionPreference: () => false },
    '@/components/ui/motion': { ChangedValue: view },
    '@/components/ui/feedback': { feedback() {} },
    '@/components/ui/EmptyArt': { EmptyArt: empty },
    '@/constants/theme': compile('constants/theme.ts'),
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
      openInvoice: id => { ui.id = id; ui.route = 'invoice'; },
      openClient: id => { ui.id = id; ui.route = 'detail'; },
      openProject: id => { ui.id = id; ui.route = 'project'; },
      edit: (kind, params) => {
        ui.navigation?.push({ route: ui.route, kind: ui.kind, id: ui.id, params: ui.params });
        ui.kind = kind;
        ui.params = params;
        ui.id = params?.id;
        ui.route = 'form';
      },
    },
  };
  const ws = modules['@/services/workspace'] = compile('services/workspace.tsx', modules);
  modules['@/components/dashboard/RevenueChart'] = compile('components/dashboard/RevenueChart.tsx', {
    ...modules,
    'react-native-svg': { __esModule: true, default: empty, Defs: empty, Rect: empty, LinearGradient: empty,
      Stop: empty, Path: empty, Circle: empty, Line: empty },
    '@/components/ui/primitives': { ...controls, T: props => {
      if (props.variant === 'value') ui.income = props.children;
      return null;
    } },
  });
  modules['@/components/dashboard/HomeSections'] = compile('components/dashboard/HomeSections.tsx', modules);
  modules['@/components/InvoiceStatus'] = compile('components/InvoiceStatus.tsx', modules);
  modules['@/components/records/FinanceRows'] = compile('components/records/FinanceRows.tsx', modules);
  modules['@/components/ClientStatus'] = compile('components/ClientStatus.tsx', modules);
  modules['./FormLayout'] = compile('components/forms/FormLayout.tsx', modules);
  modules['@/components/forms/ClientForm'] = compile('components/forms/ClientForm.tsx', modules);
  modules['@/components/ProjectStatus'] = compile('components/ProjectStatus.tsx', modules);
  modules['@/components/records/ProjectCard'] = compile('components/records/ProjectCard.tsx', modules);
  modules['@/components/records/TaskCheck'] = compile('components/records/TaskCheck.tsx', modules);
  for (const type of ['Project', 'Task', 'Invoice', 'Expense']) {
    modules['@/components/forms/' + type + 'Form'] = compile('components/forms/' + type + 'Form.tsx', modules);
  }
  modules['@/components/forms/FormLayout'] = modules['./FormLayout'];
  modules['@/services/auth'] = modules['./auth'];
  modules['expo-constants'] = { __esModule: true, default: {} };
  const screens = {
    more: compile('app/more.tsx', modules).default,
    onboarding: compile('app/onboarding.tsx', modules).default,
    settings: compile('app/settings/[section].tsx', modules).default,
    deadlines: compile('app/deadlines.tsx', modules).default,
    invoice: compile('app/invoice/[id].tsx', modules).default,
    finances: compile('app/(tabs)/finances.tsx', modules).default,
    dashboard: compile('app/(tabs)/index.tsx', modules).default,
    projects: compile('app/(tabs)/projects.tsx', modules).default,
    task: compile('app/task/[id].tsx', modules).default,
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
    ui.income = undefined;
    ui.metrics = {};
    ui.progress = undefined;
    ui.route = route; ui.labels = []; ui.kind = kind; ui.id = undefined; ui.params = route === 'settings' ? { section: kind ?? 'invoicing' } : {}; ui.rows = [];
    await ui.render();
  };
  ui.press = async (label, value) => {
    await act(async () => { await ui.actions[label](value); });
    await ui.render();
  };
  ui.wait = async () => {
    const started = performance.now();
    const loaders = ['clientsLoading', 'projectsLoading', 'expensesLoading', 'invoicesLoading'];
    const ready = () => ui.ctx.ready && !loaders.some((field) => ui.ctx[field]);
    for (let n = 0; n < 100 && !ready(); n++) await act(() => delay(25));
    if (!ready()) {
      const pending = loaders.filter((field) => ui.ctx[field]);
      if (!ui.ctx.ready) pending.unshift('workspace');
      assert.fail(`Still waiting after ${Math.round(performance.now() - started)} ms for ${pending.join(', ')}`);
    }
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
  const account = async (name = '') => {
    const credentials = { email: 'clients-' + randomUUID() + '@example.test', password: randomUUID() + 'Aa1!' };
    const { user, session } = await query(db.auth.signUp({ ...credentials, options: { data: { full_name: name } } }));
    assert.ok(session && /^[a-f0-9-]{36}$/.test(user.id));
    t.after(() => docker('exec', 'supabase_db_Frelio', 'psql', '-XAt', '-v', 'ON_ERROR_STOP=1',
      '-U', 'postgres', '-d', 'postgres', '-c',
      "delete from auth.users where id='" + user.id + "' and email='" + credentials.email + "'"));
    return { user, credentials };
  };
  return { db, account, query };
}
export { invoices, ledger, mount, fixture, legacy, defaults, clients, projects, localStack };
