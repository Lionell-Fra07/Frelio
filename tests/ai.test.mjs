import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import * as jsx from 'react/jsx-runtime';
import { compile } from './workspace-harness.mjs';
import { createHandler, localConfig } from '../supabase/functions/assistant/handler.ts';
import { MockAIProvider, OpenAIProvider, prepareResponsesProvider, topicFor } from '../supabase/functions/assistant/providers.ts';

const config = { url: 'http://127.0.0.1:54321', anon: 'anonymous', service: 'private' };
const user = randomUUID(), workspaceId = randomUUID();
const request = (extra = {}, token = 'valid') => new Request('http://localhost/assistant', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
  body: JSON.stringify({ action: 'send', workspaceId, message: 'Monthly revenue', requestId: randomUUID(), ...extra }),
});

test('Phase 02 only accepts local mock mode, even when keys are configured', async () => {
  const env = { SUPABASE_URL: 'http://kong:8000', SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 's',
    OPENAI_API_KEY: 'fake' };
  const read = overrides => localConfig(key => ({ ...env, ...overrides })[key]);
  assert.ok(read({}));
  for (const options of [{ FRELIO_AI_DISABLED: 'true' }, { DENO_DEPLOYMENT_ID: 'live' }, { SB_REGION: 'eu-west-1' },
    { SUPABASE_URL: 'https://hosted.example' }, { FRELIO_AI_PROVIDER: 'openai' }, { SUPABASE_SERVICE_ROLE_KEY: '' }]) {
    assert.equal(read(options), null);
    assert.equal((await createHandler(null)(request())).status, 503);
  }
});

test('bad inputs, forged identity, tier, records and provider overrides are rejected before network access', async () => {
  let calls = 0;
  const handler = createHandler(config, undefined, () => { calls++; throw Error(); });
  for (const extra of [{ userId: user }, { tier: 'premium' }, { facts: {} }, { provider: 'mock' },
    { message: ' ' }, { message: 'a'.repeat(2001) }, { message: 'a'.repeat(20000) }, { message: 'a\0' }, { message: '\ud800' },
    { workspaceId: 'bad' }, { conversationId: [] }, { action: 'history' }]) {
    assert.equal((await handler(request(extra))).status, 400);
  }
  assert.equal(calls, 0);
});

test('failed verification, including anonymous Auth users, never reaches the service role', async () => {
  for (const response of [Response.json({}, { status: 401 }), Response.json({ id: user, is_anonymous: true })]) {
    const result = await createHandler(config, undefined, async (url, options) => {
      assert.equal(url, config.url + '/auth/v1/user');
      assert.equal(options.headers.apikey, config.anon);
      return response;
    })(request());
    assert.equal(result.status, 401);
  }
});

test('provider errors and timeouts fail the reserved turn without leaking prompts or backend details', async () => {
  for (const [respond, status] of [
    [async () => { throw Error('secret detail'); }, 502], [async () => '', 502],
    [async () => 'a'.repeat(6001), 502], [() => new Promise(() => {}), 504],
  ]) {
    const calls = [];
    const handler = createHandler(config, { name: 'mock', respond }, async (url, options) => {
      if (url.endsWith('/user')) return Response.json({ id: user });
      calls.push([url, options.headers, JSON.parse(options.body)]);
      return Response.json({ topic: 'revenue', context: [], facts: { rows: [], asOf: '2026-12-01' } });
    }, 15);
    const result = await handler(request());
    assert.equal(result.status, status);
    assert.deepEqual(await result.json(), { error: status === 504 ? 'timeout' : 'provider_failure' });
    assert.equal(calls.length, 2);
    assert.match(calls[0][0], /ai_begin$/);
    assert.equal(calls[0][1].Authorization, 'Bearer private');
    assert.equal(calls[0][2].p_user, user);
    assert.match(calls[1][0], /ai_finish$/);
    assert.deepEqual(calls[1][2], { p_user: user, p_workspace: workspaceId,
      p_request: calls[0][2].p_request, p_prompt: null, p_answer: null });
  }
});

test('mock responses repeat exactly and never substitute prompt amounts for workspace facts', async () => {
  const provider = new MockAIProvider();
  for (const [prompt, topic] of [['outstanding invoices 123456', 'outstanding'], ['monthly revenue', 'revenue'],
    ['expenses', 'expenses'], ['project progress', 'progress'], ['overdue tasks', 'overdue'],
    ['upcoming deadlines', 'deadlines'], ['draft a proposal', 'general']]) {
    assert.equal(topicFor(prompt), topic);
    const input = { prompt, topic, facts: { asOf: '2026-12-21', rows: [] } };
    const result = await provider.respond(input);
    assert.ok(result.length > 10);
    assert.doesNotMatch(result, /123456|USD|ZAR/);
    assert.equal(await provider.respond(input), result);
  }
});

test('Responses adapter only uses an injected fake transport, checks completion, and parses text items', async () => {
  const signal = new AbortController().signal;
  const input = { prompt: 'progress', topic: 'progress', facts: { rows: [{ id: workspaceId, name: 'Design' }] } };
  const provider = new OpenAIProvider('fake', 'model-fixture', async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.signal, signal);
    const body = JSON.parse(options.body);
    assert.equal(body.store, false);
    assert.equal(body.model, 'model-fixture');
    assert.ok(!body.input.includes(workspaceId));
    return Response.json({ status: 'completed', output: [{ type: 'reasoning' },
      { role: 'assistant', type: 'message', content: [{ type: 'output_text', text: 'Fixture' }] }] });
  });
  assert.equal(await provider.respond(input, signal), 'Fixture');
  for (const res of [Response.json({}, { status: 429 }), Response.json({ status: 'incomplete' }),
    Response.json({ status: 'completed', output: [] })]) {
    await assert.rejects(new OpenAIProvider('fake', 'model-fixture', async () => res).respond(input, signal));
  }
});

test('mobile service pins the original token and discards a late reply on account switch or cancellation', async t => {
  const original = process.env.EXPO_PUBLIC_SUPABASE_URL;
  t.after(() => {
    delete globalThis.__DEV__;
    if (original === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = original;
  });
  process.env.EXPO_PUBLIC_SUPABASE_URL = config.url;
  globalThis.__DEV__ = true;
  let current = user, count = 0;
  const controller = new AbortController();
  const supabase = {
    auth: { getSession: async () => ({ data: { session: { user: { id: current }, access_token: current } } }) },
    functions: { invoke: async (name, options) => {
      count++;
      assert.equal(name, 'assistant');
      assert.equal(options.headers.Authorization, 'Bearer ' + user);
      assert.equal(options.body.workspaceId, workspaceId);
      if (count === 1) current = randomUUID();
      else controller.abort();
      return { data: { answer: 'Account A' } };
    } },
  };
  const load = () => compile('services/ai.ts', { '@/config/supabase': { supabase }, expo: { uuid: { v4: randomUUID } } });
  process.env.EXPO_PUBLIC_DISABLE_ASSISTANT = 'true';
  assert.equal(load().assistantEnabled,false);
  delete process.env.EXPO_PUBLIC_DISABLE_ASSISTANT;
  const service = load().createAIService(user, workspaceId);
  await assert.rejects(service.send('Revenue', controller.signal), /Sign in/);
  await assert.rejects(service.history(controller.signal), /Sign in/);
  assert.equal(count, 1);
  current = user;
  await assert.rejects(service.history(controller.signal), /Sign in/);
  globalThis.__DEV__ = false;
  assert.equal(load().assistantEnabled, false);
  globalThis.__DEV__ = true;
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  assert.equal(load().assistantEnabled, false);
});

async function mountAssistant(t, overrides, dark = false, platform = 'ios') {
  const root = createRoot({ nodeType: 11, addEventListener() {}, ownerDocument: { addEventListener() {} } });
  t.after(async () => { await act(() => root.unmount()); });
  const state = { mode: 'personal', clientWorkspaceId: workspaceId };
  const ui = { user, focused: true, events: {}, labels: [], actions: new Map(), state, hidden: false };
  const listen = (event, callback) => {
    ui.events[event] = callback;
    return { remove: () => { delete ui.events[event]; } };
  };
  const view = ({ children }) => children;
  const button = ({ label, onPress, children, disabled }) => {
    if (label) ui.actions.set(label, disabled ? undefined : onPress);
    return children ?? null;
  };
  const theme = compile('constants/theme.ts');
  const palette = dark ? theme.dark : theme.light;
  const shared = await import('../supabase/functions/_shared/assistant.ts');
  const transcript = [
    { request_id: 'first', role: 'user', content: 'Question' },
    { request_id: 'first', role: 'assistant', provider: 'mock', content: 'A private reply', snapshot: { topic: 'general', rows: [], asOf: '2026-12-21' } },
  ];
  const history = (owner, id) => ({
    conversations: owner === user ? [{ id: 'one', title: 'A title', updated_at: '2026-12-01' }] : [],
    activity: { overdue: 2 }, plans: { free: 5, pro: 50, premium: 150 },
    usage: { tier: 'free', used: 1, limit: 5, resetAt: '2027-01-01T00:00:00Z', enabled: true },
    title: id ? 'A title' : null, messages: id ? transcript : [],
  });
  const modules = {
    react: React, 'react/jsx-runtime': jsx, expo: { uuid: { v4: randomUUID } },
    'expo-clipboard': { setStringAsync: async value => { ui.copied = value; return true; } },
    '@/components/ui/SurfaceBlur': { BlurView: view },
    'react-native': { View: view, ScrollView: view, KeyboardAvoidingView: view, Platform: { OS: platform },
      Keyboard: { isVisible: () => false, dismiss() { ui.dismissed = true; }, addListener: listen },
      AppState: { addEventListener: () => ({ remove() {} }) }, BackHandler: { addEventListener: listen },
      TextInput: props => { ui.input = props; return null; }, StyleSheet: {},
      useWindowDimensions: () => ({ width: 390, height: 844 }), Switch: () => null, ActivityIndicator: () => null,
      FlatList: ({ data, renderItem, ListHeaderComponent, ListFooterComponent }) =>
        createElement(React.Fragment, {}, ListHeaderComponent, ...data.map((item, index) => renderItem({ item, index })), ListFooterComponent) },
    'expo-router': { useFocusEffect: callback => React.useEffect(() => ui.focused ? callback() : undefined, [callback, ui.focused]) },
    'react-native-safe-area-context': { SafeAreaView: props => { ui.bottom = props.style.paddingBottom; return props.children; }, useSafeAreaInsets: () => ({ bottom: 34 }) },
    'react-native-reanimated': { __esModule: true, default: { View: view } },
    '@/constants/theme': theme,
    '@/components/ui/Icon': { Icon: () => null, Mark: () => null }, '@/components/ui/motion': {},
    '@/components/ui/primitives': { Card: view, Back: () => null,
      Section: ({action, onPress}) => button({label: action, onPress}), layout: {},
      Tap: button, Button: button, Row: ({ title, onPress }) => button({ label: title, onPress }),
      T: ({ children }) => { ui.labels.push(Array.isArray(children) ? children.join('') : children); return null; } },
    '@/components/ui/fields': { Field: props => { ui.field = props; return null; } },
    '@/hooks/use-theme': { usePalette: () => palette, useDarkMode: () => dark },
    '@/hooks/use-solid-surface': { useSolidSurface: () => false },
    '@/hooks/use-motion-preference': { useMotionPreference: () => true },
    '@/services/auth': { useAuth: () => ({ user: { id: ui.user } }) },
    '@/services/workspace': { useWorkspace: () => ({ ready: true, state, records:ui.records ?? {clients:[],invoices:[],projects:[]}, profile: { name: 'Frans Test' } }) },
    '../../../supabase/functions/_shared/assistant': shared,
    '../../../supabase/functions/_shared/report': await import('../supabase/functions/_shared/report.ts'),
    '@/services/navigation': { openInvoice:id=>{ui.opened=id;} },
  };
  const real = compile('services/ai.ts', modules);
  const ai = { ...real, assistantEnabled: true, createAIService: owner => ({
    history: async (_, id) => history(owner, id),
    ...overrides({ history, owner, ui, AssistantError: real.AssistantError }),
  }) };
  modules['./ai'] = modules['@/services/ai'] = ai;
  modules['@/services/use-assistant'] = compile('services/use-assistant.ts', modules);
  for (const component of ['BusinessResponse', 'Library', 'Transcript']) {
    modules['./' + component] = modules['@/components/assistant/' + component] =
      compile('components/assistant/' + component + '.tsx', modules);
  }
  const Assistant = compile('app/(tabs)/assistant.tsx', modules).default;
  ui.render = () => act(async () => { root.render(createElement(Assistant)); });
  ui.tap = label => act(async () => {
    assert.equal(typeof ui.actions.get(label), 'function', label);
    await ui.actions.get(label)();
  });
  ui.clear = () => { ui.labels.length = 0; ui.actions.clear(); };
  await ui.render();
  return ui;
}

for (const tier of ['free', 'pro', 'premium']) {
  test('beta suggestions respect the effective ' + tier + ' assistant tier', async t => {
    const ui = await mountAssistant(t, ({ history, owner }) => ({
      workspaceBeta: true,
      briefing: async () => ({rows: []}),
      history: async (_, id) => {
        const data = history(owner, id);
        data.usage.tier = tier;
        if (id) data.messages[1].snapshot = {topic: 'revenue', asOf:'2026-12-21', rows:[]};
        return data;
      },
    }));
    await ui.tap('All topics');
    assert.equal(ui.actions.has('Client revenue · Pro+'), tier !== 'free');
    assert.equal(ui.actions.has('Weekly briefing'), tier !== 'free');
    assert.equal(ui.actions.has('Task priorities · Premium'), tier === 'premium');
    assert.equal(ui.actions.has('Monthly summary'), tier === 'premium');
    await ui.tap('Open A title');
    for (const prompt of ['Refresh those figures','Only USD','Compare that to last month','Which clients contributed the most?'])
      assert.equal(ui.actions.has(prompt), false);
    for (const prompt of ['What’s due in the next 7 days?', 'How much revenue came in this month?'])
      assert.ok(ui.actions.has(prompt));
  });
}

test('hosted welcome and follow-up prompts pass validation before the quota check', async () => {
  const {topics} = compile('components/assistant/BusinessResponse.tsx', {
    '../../../supabase/functions/_shared/assistant': await import('../supabase/functions/_shared/assistant.ts'),
  });
  const handler = createHandler({...config, workspaceBeta:true}, undefined, async url =>
    Response.json(url.endsWith('/user') ? {id:user,email:'fixture@example.test',email_confirmed_at:'confirmed'} : {error:'month_limit'}));
  for (const message of [...Object.values(topics).map(t => t.prompt),'Client revenue','Task priorities','Help me plan my week']) {
    assert.equal((await handler(request({message}))).status, 429, message);
  }
});

for (const platform of ['web', 'android']) {
  test(platform + ' beta labels reports, offers plan-aware questions and allows editing unsupported requests', async t => {
    const ui = await mountAssistant(t, ({ AssistantError }) => ({
      workspaceBeta: true,
      send: async () => { throw new AssistantError('unsupported'); },
    }), false, platform);
    assert.ok(ui.labels.includes('Workspace Assistant — Beta'));
    assert.ok(ui.labels.some(value => String(value).includes('No language model')));
    await act(async () => ui.input.onChangeText('Write a story'));
    await ui.tap('Send question');
    assert.ok(ui.labels.some(value => String(value).includes('Use a listed workspace question')));
    await ui.tap('Edit question');
    assert.equal(ui.input.value, 'Write a story');
    await ui.tap('Open A title');
    assert.ok(ui.labels.includes('Workspace report'));
    assert.ok(!ui.labels.includes('Mock reply'));
  });
  test(platform + ' submits a question and displays a labelled mock answer', async t => {
    const ui = await mountAssistant(t, () => ({
      send: async (prompt, signal, conversation, requestId) => {
        assert.equal(conversation, undefined);
        const snapshot = { topic: 'general', rows: [], asOf: '2026-12-21' };
        const answer = await new MockAIProvider().respond({ prompt, topic: 'general', facts: snapshot }, signal);
        return { requestId, conversationId: 'one', prompt, answer, snapshot, provider: 'mock',
          createdAt: '2026-12-21', usage: { used: 2, limit: 5, tier: 'free' } };
      },
    }), false, platform);
    await act(async () => ui.input.onChangeText('Help with a proposal'));
    await ui.tap('Send question');
    assert.ok(ui.labels.includes('Mock reply'));
    assert.match(ui.labels.join(' '), /Start your proposal/);
    assert.equal(ui.input.value, '');
  });
}

test('expired session during initial history load gives sign-in guidance', async t => {
  const ui = await mountAssistant(t, ({ AssistantError }) => ({
    history: async () => { throw new AssistantError('unauthorized'); },
  }));
  assert.ok(ui.labels.includes('Sign in again to use the assistant.'));
  assert.equal(ui.actions.has('Send question'), false);
});

test('assistant screen labels mock mode, reopens history and clears a pending turn on account switch', async t => {
  let pending, finish;
  const ui = await mountAssistant(t, () => ({
    send: (message, signal) => new Promise(resolve => { pending = signal; finish = resolve; }),
  }));
  assert.ok(ui.labels.includes('Local · Mock mode'));
  assert.ok(ui.labels.includes('2 overdue tasks'));
  await ui.tap('Open A title');
  assert.ok(ui.labels.includes('Mock reply') && ui.labels.includes('A private reply'));
  await ui.tap('Copy response');
  assert.equal(ui.copied, 'A private reply');
  await act(async () => ui.input.onChangeText('A private draft'));
  await ui.tap('Send question');
  assert.ok(ui.labels.includes('Preparing a mock reply…'));
  ui.user = randomUUID();
  ui.state.clientWorkspaceId = randomUUID();
  ui.clear();
  await ui.render();
  assert.equal(pending.aborted, true);
  await act(async () => finish({ answer: 'A late reply' }));
  assert.equal(ui.input.value, '');
  assert.equal(ui.actions.has('Open A title'), false);
  assert.ok(!ui.labels.includes('A private reply') && !ui.labels.includes('A late reply'));
  ui.state.mode = 'demo';
  ui.clear();
  await ui.render();
  assert.equal(ui.actions.has('Send question'), false);
});

test('network recovery checks a receipt before resending a lost success and hides raw backend errors', async t => {
  let initial = true, count = 0, requestId;
  const ui = await mountAssistant(t, ({ history, owner }) => ({
    history: async (_, id) => {
      if (initial) { initial = false; throw Error('private server error'); }
      return history(owner, id);
    },
    send: async (_message, _signal, _conversation, id) => {
      requestId = id; count++; throw Error('private response body');
    },
    receipt: async id => { assert.equal(id, requestId); return { state: 'succeeded', conversationId: 'one' }; },
  }));
  assert.ok(ui.labels.includes('Loading conversations…'));
  assert.ok(ui.labels.includes('Could not load your workspace.'));
  await ui.tap('Retry');
  await act(async () => ui.input.onChangeText('Review'));
  await ui.tap('Send question');
  assert.ok(ui.labels.includes('Could not reach the local assistant.'));
  await ui.tap('Retry');
  assert.equal(count, 1);
  assert.ok(ui.labels.includes('A private reply'));
  assert.doesNotMatch(ui.labels.join(' '), /private response body|private server error/);
});

test('screen requires deletion confirmation and prevents sends when the server quota is exhausted', async t => {
  let removed = 0;
  const ui = await mountAssistant(t, ({ history, owner }) => ({
    history: async (_, id) => {
      const result = history(owner, id);
      result.usage.used = 5;
      return result;
    },
    remove: async () => { removed++; },
  }));
  assert.equal(ui.actions.has('Send question'), false);
  await ui.tap('Monthly limit reached · Compare plans');
  assert.ok(ui.labels.includes('Monthly limit reached'));
  await ui.tap('Refresh usage');
  await ui.tap('Back to chat');
  await ui.tap('Open A title');
  await ui.tap('Chat settings');
  await ui.tap('Delete conversation');
  assert.equal(removed, 0);
  await ui.tap('Cancel');
  assert.equal(removed, 0);
  await ui.tap('Chat settings');
  await ui.tap('Delete conversation');
  await ui.tap('Delete permanently');
  assert.equal(removed, 1);
});

for (const dark of [false, true]) test('verified financial card and accessible contrast in ' + (dark ? 'dark' : 'light') + ' mode', async t => {
  const ui = await mountAssistant(t, ({ history, owner }) => ({
    history: async (_, id) => {
      const data = history(owner, id);
      if (id) data.messages[1] = { ...data.messages[1], content: 'USD 99999 unverified',
        snapshot: { topic: 'revenue', asOf: '2026-12-21', rows: [{ currency: 'USD', total: '1234.56', count: 1 }] } };
      return data;
    },
  }), dark);
  await ui.tap('Open A title');
  assert.ok(ui.labels.includes('USD 1,234.56'));
  assert.doesNotMatch(ui.labels.join(' '), /99999/);
  const p = compile('constants/theme.ts')[dark ? 'dark' : 'light'];
  const lum = hex => hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [a, b] of [[p.teal, p.surface], [p.muted, p.bg], [p.mint, p.brand],
    [p.onPrimary, p.primary], [p.danger, p.rose]]) {
    assert.ok((Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05) >= 4.5);
  }
});

test('structured results reject inconsistent counts, unsafe totals, invalid dates and currency injection', async () => {
  const { snapshotOf } = await import('../supabase/functions/_shared/assistant.ts');
  const row = { currency: 'USD', total: '0.10', count: 1 };
  const value = { topic: 'expenses', asOf: '2026-12-21', rows: [row] };
  for (const bad of [{ ...value, rows: [row, row] }, { ...value, asOf: '2026-02-30' },
    { ...value, rows: [{ ...row, total: '9e99' }] }, { ...value, rows: [{ ...row, currency: 'XSS' }] },
    { ...value, topic: 'progress', rows: [{ name: 'A', status: 'Active', tasks: 1, done: 2 }] }])
    assert.throws(() => snapshotOf(bad));
});

test('retry after a verified provider failure uses a new request ID and preserves the original question', async t => {
  let sent = 0, failedId;
  const ui = await mountAssistant(t, ({ AssistantError }) => ({
    send: async (text, _signal, _thread, requestId) => {
      sent++;
      if (sent === 1) {
        failedId = requestId;
        throw new AssistantError('provider_failure');
      }
      assert.notEqual(requestId, failedId);
      assert.equal(text, 'Plan my week');
      return { requestId, conversationId: 'one', prompt: text, answer: 'Saved once',
        provider: 'mock', createdAt: '2026-12-01', usage: { limit: 5, used: 2, tier: 'free' } };
    },
    receipt: async id => { assert.equal(id, failedId); return { state: 'failed' }; },
  }));
  await act(async () => ui.input.onChangeText('Plan my week'));
  await ui.tap('Send question');
  await ui.tap('Retry');
  assert.equal(sent, 2);
  assert.ok(ui.labels.includes('Saved once'));
  assert.ok(ui.labels.some(text => String(text).includes('3 of 5 left')));
});

test('AI tab restores the active conversation and draft across focus, keyboard and nested Android back', async t => {
  const ui = await mountAssistant(t, () => ({}));
  await ui.tap('Open A title');
  await act(async () => ui.input.onChangeText('Still writing'));
  assert.ok(ui.bottom > 100);
  await act(async () => ui.events.keyboardDidShow());
  assert.equal(ui.bottom, 0);
  await act(async () => ui.events.keyboardDidHide());
  assert.ok(ui.bottom > 100);
  await ui.tap('Chat settings');
  assert.equal(typeof ui.events.hardwareBackPress, 'function');
  ui.focused = false;
  await ui.render();
  assert.equal(ui.dismissed, true);
  assert.equal(ui.events.hardwareBackPress, undefined);
  ui.clear();
  ui.focused = true;
  await ui.render();
  await act(async () => { assert.equal(ui.events.hardwareBackPress(), true); });
  assert.equal(ui.events.hardwareBackPress, undefined);
  assert.equal(ui.input.value, 'Still writing');
  assert.ok(ui.labels.includes('A private reply'));
});

test('direct daily card opens an existing invoice only and keeps drafts and quota intact',async t=>{
  const id=randomUUID();
  let tool;
  const ui=await mountAssistant(t,({ui})=>{
    ui.records={invoices:[{id}]};
    return {briefing:async name=>{
      tool=name;
      return {topic:'report',title:'Daily briefing',asOf:'2026-03-05',period:'Today',note:'',scope:{tool:name},
        rows:[{title:'Invoice A',detail:'Due today',link:{kind:'invoice',id}}]};
    }};
  });
  await act(async()=>ui.input.onChangeText('My draft'));
  await ui.tap('Daily briefing');
  assert.equal(tool,'get_daily_briefing');
  assert.ok(ui.labels.includes('Invoice A'));
  await ui.tap('View invoice');
  assert.equal(ui.opened,id);
  ui.records.invoices=[];
  ui.clear();
  await ui.render();
  assert.equal(ui.actions.has('View invoice'),false);
  await ui.tap('Back to chat');
  assert.equal(ui.input.value,'My draft');
  assert.ok(ui.labels.some(x=>String(x).includes('4 of 5 left')));
});

test('insight cards label evidence and suggestions, comparisons use verified decimal data',async t=>{
  const ui=await mountAssistant(t,({owner,history})=>({
    briefing:async tool=>({topic:'report',scope:{tool},title:'Business insights',period:'Today',asOf:'2026-03-05',note:'',
      rows:[{title:'Invoice reminder',detail:'Payment overdue',insight:{severity:'attention',type:'invoice_late',
        period:'Before today',reason:'Sent and overdue',next:'Check the payment.',evidence:'Invoice A'}}]}),
    history:async(_,id)=>{
      const result=history(owner,id);
      if(id) result.messages[1]={...result.messages[1],content:'USD 99999 untrusted',
        snapshot:{topic:'report',scope:{tool:'compare_revenue_periods'},title:'Revenue comparison',
          asOf:'2026-03-05',period:'This month',note:'',rows:[{title:'Payments received',detail:'Prior USD 50.00',
            money:{currency:'USD',total:'60.00'}}]}};
      return result;
    },
  }),true);
  await ui.tap('Business insights');
  assert.ok(ui.labels.includes('SUGGESTED NEXT STEP') && ui.labels.includes('Check the payment.'));
  assert.ok(ui.labels.some(x=>String(x).includes('Invoice A')));
  await ui.tap('Back to chat');
  await ui.tap('Open A title');
  assert.ok(ui.labels.includes('USD 60.00'));
  assert.ok(ui.actions.has('Which clients contributed the most?'));
  assert.doesNotMatch(ui.labels.join(' '),/99999/);
});

test('direct report burst protection never forwards a client-selected identity or runs an extra tool',async()=>{
  let reads=0;
  const handler=createHandler(config,undefined,async(url,options)=>{
    if(url.endsWith('/user')) return Response.json({id:user});
    assert.match(url,/ai_intel$/);
    const args=JSON.parse(options.body);
    assert.equal(args.p_user,user);
    assert.equal(args.p_request,null);
    reads++;
    return Response.json({tool:'get_daily_briefing',today:'2026-12-21',projects:[],tasks:[],invoices:[]});
  });
  const requestReport=()=>new Request('http://localhost/assistant',{method:'POST',
    headers:{'Content-Type':'application/json',Authorization:'Bearer valid'},
    body:JSON.stringify({action:'brief',tool:'get_daily_briefing',workspaceId})});
  for(let i=0;i<30;i++) assert.equal((await handler(requestReport())).status,200);
  assert.equal((await handler(requestReport())).status,429);
  assert.equal(reads,30);
});

test('proactive preview uses a direct read and hides details when the account changes',async t=>{
  let previews=0;
  const ui=await mountAssistant(t,({owner,history})=>({
    history:async()=>{
      const data=history(owner);
      if(owner===user) data.usage.tier='pro';
      return data;
    },
    briefing:async tool=>{
      assert.equal(tool,'get_business_insights');
      previews++;
      return {rows:[{title:'Unique preview',detail:'Due soon'}]};
    },
  }));
  assert.equal(previews,1);
  assert.ok(ui.labels.includes('Unique preview'));
  ui.user=randomUUID();
  ui.clear();
  await ui.render();
  assert.ok(!ui.labels.includes('Unique preview'));
});

test('future provider settings require explicit server selection and never cause traffic',()=>{
  let calls=0;
  const make=env=>prepareResponsesProvider(key=>env[key],()=>{calls++;throw Error()});
  const env={OPENAI_API_KEY:'test',OPENAI_MODEL:'fixture'};
  assert.equal(make(env),null);
  assert.throws(()=>make({FRELIO_AI_PROVIDER:'openai'}));
  assert.equal(make({...env,FRELIO_AI_PROVIDER:'openai',FRELIO_AI_DISABLED:'true'}),null);
  assert.equal(make({...env,FRELIO_AI_PROVIDER:'openai'}).name,'openai');
  assert.equal(calls,0);
});
