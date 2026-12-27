import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { compileFunction } from 'node:vm';
import React, { act, createElement } from 'react';
import * as jsx from 'react/jsx-runtime';
import { createRoot } from 'react-dom/client';
import ts from 'typescript';
import * as callbacks from '../src/services/auth-callback.ts';

// Render the actual provider, root layout and callback with real React effects.
// Native UI renders no DOM nodes. Only the platform, navigator and network are doubles.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = { HTMLIFrameElement: class {} };
globalThis.__DEV__ = false;
const launch = 'exp://127.0.0.1:8081/--/';
const webLaunch = 'https://frelio-beta-951e.netlify.app/';
const signup = launch + 'auth/callback#access_token=dummy&refresh_token=dummy&type=signup';
const confirmed = { user: { id: 'new-user' } };
const response = session => ({ data: { session }, error: null });

function compile(file) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const run = compileFunction(outputText, ['require', 'exports']);
  return modules => {
    const exports = {};
    run(name => modules[name] ?? {}, exports);
    return exports;
  };
}
const provider = compile('services/auth.tsx');
const layout = compile('app/_layout.tsx');
const callback = compile('app/auth/callback.tsx');
const reset = compile('app/reset-password.tsx');
const verify = compile('app/(auth)/verify-email.tsx');

async function app(t, { path = '/sign-in', initial = launch, link = launch, os = 'android' } = {}) {
  const boot = Promise.withResolvers();
  const exchange = Promise.withResolvers();
  const state = { path, link, calls: 0, boot, exchange, ready: true };
  const root = createRoot({ nodeType: 11, addEventListener() {}, ownerDocument: { addEventListener() {} } });
  const listeners = new Set();
  state.runtime = url => listeners.forEach(listener => listener({ url }));
  t.after(async () => {
    await act(() => root.unmount());
    assert.equal(listeners.size, 0);
  });
  const empty = () => null;
  const exchangeOnce = () => { state.calls++; return exchange.promise; };
  const client = {
    signUp: input => state.register(input),
    startAutoRefresh: empty, stopAutoRefresh: empty,
    getSession: () => boot.promise,
    onAuthStateChange(fn) {
      state.emit = fn;
      return { data: { subscription: { unsubscribe() {} } } };
    },
    setSession: exchangeOnce, exchangeCodeForSession: exchangeOnce,
    verifyOtp: input => { state.otp = input; return exchangeOnce(); },
  };
  function Stack({ children }) {
    // Only expose screens declared by the root whose actual guard passes.
    const screens = React.Children.toArray(children).flatMap(child => child.type === Stack.Protected
      ? (child.props.guard ? React.Children.toArray(child.props.children) : []) : [child]);
    const enabled = screens.map(screen => screen.props.name);
    const name = { '/': '(tabs)', '/sign-in': '(auth)', '/verify-email': '(auth)' }[state.path] ?? state.path.slice(1);
    if (!enabled.includes(name)) state.path = enabled.includes('(tabs)') ? '/' : '/sign-in';
    state.screen = state.path;
    const Screen = routes[state.screen];
    return Screen ? createElement(Screen) : null;
  }
  Stack.Screen = () => null;
  Stack.Protected = () => null;
  const modules = {
    react: React, 'react/jsx-runtime': jsx,
    '@/hooks/use-motion-preference': { MotionProvider: ({ children }) => children, useMotionPreference: () => false },
    'react-native-gesture-handler': { GestureHandlerRootView: ({ children }) => children },
    'react-native': {
      Platform: { OS: os }, View: ({ children }) => children,
      AppState: {
        currentState: 'active',
        addEventListener(name, listener) { state.appState = listener; return { remove: empty }; },
      },
    },
    'expo-linking': {
      addEventListener(event, listener) {
        assert.equal(event, 'url');
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      },
      useLinkingURL: () => state.link, getInitialURL: async () => initial, clearInitialURL: empty,
      createURL: path => (os === 'web' ? webLaunch : launch) + path,
      parse(raw) {
        const url = new URL(raw);
        return { scheme: url.protocol.slice(0, -1), hostname: url.hostname, path: url.pathname.slice(1) };
      },
    },
    'expo-router': {
      Stack, usePathname: () => state.path, useLocalSearchParams: () => state.params ?? { type: 'signup' },
      router: { replace(path) { state.path = path; } },
    },
    'expo-font': { useFonts: () => [true, null] },
    'expo-status-bar': { StatusBar: empty },
    'react-native-reanimated': { useReducedMotion: empty },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0 }) },
    '@/hooks/use-theme': { useDarkMode: empty, usePalette: () => ({}) },
    '@/components/navigation/WorkspaceNav': { Wordmark: empty },
    '@/components/ui/primitives': { Button: empty, Skeleton: empty, T: empty, layout: {} },
    '@/components/ui/fields': { Field: empty },
    '@/components/auth/AuthShell': {
      AuthShell: ({ title, children }) => { state.title = title; return children; },
      AuthMessage: ({ message }) => { if (message) state.message = message; return null; }, AuthFooter: empty,
    },
    '@/config/supabase': { isSupabaseConfigured: true, supabase: { auth: client } },
    './auth-callback': callbacks, '@/services/auth-callback': callbacks,
  };
  const auth = modules['@/services/auth'] = provider(modules);
  modules['@/services/workspace'] = {
    WorkspaceProvider({ children }) { state.auth = auth.useAuth(); return children; },
    useWorkspace: () => ({ ready: state.ready }),
  };
  const routes = {
    '/auth/callback': callback(modules).default,
    '/reset-password': reset(modules).default,
    '/verify-email': verify(modules).default,
  };
  const Root = layout(modules).default;
  state.render = async (change = empty) => {
    await act(async () => { change(); root.render(createElement(Root)); });
    // Flush the layout's deferred navigation, then render the selected route.
    await act(async () => { await delay(5); root.render(createElement(Root)); });
  };
  await state.render();
  return state;
}

test('beta signup normalizes only case and whitespace and safely explains hook denials', async t => {
  const a = await app(t, { os: 'web' });
  await a.render(() => a.boot.resolve(response(null)));
  for (const [status, message, expected] of [
    [403, 'Registration is restricted to invited beta accounts.', /exact email address/],
    [403, 'private policy details', /Could not complete registration/],
    [429, 'private quota details', /Wait a few minutes/],
    [500, 'private SMTP details', /temporarily unavailable/],
  ]) {
    a.register = input => {
      assert.equal(input.email, 'member+qa@example.test');
      assert.equal(input.options.emailRedirectTo, webLaunch + 'auth/callback');
      return { error: Object.assign(new Error(message), { status, code: 'unknown' }) };
    };
    const result = await a.auth.signUp('  Member+QA@Example.Test  ', 'fixture-pass');
    assert.match(result.error, expected);
    assert.doesNotMatch(result.error, /private|example.test|fixture-pass/);
  }
});

test('HTTPS confirmation exchanges a PKCE code once and opens the signed-in workspace', async t => {
  const link = webLaunch + 'auth/callback?code=fixture';
  const a = await app(t, { os: 'web', path: '/auth/callback', initial: link, link });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve(response(confirmed)));
  assert.equal(a.calls, 1);
  assert.equal(a.screen, '/');
});

const proof = 'pkce_' + 'a'.repeat(56);
const signupLink = webLaunch + 'auth/callback#token_hash=' + proof + '&type=signup';

test('a fresh browser verifies only the beta signup proof and enters the workspace', async t => {
  const template = readFileSync(new URL('../supabase/templates/beta-confirmation.html', import.meta.url), 'utf8');
  assert.ok(template.includes('{{ if eq .RedirectTo "' + webLaunch + 'auth/callback" }}'));
  assert.ok(template.includes('href="{{ .ConfirmationURL }}"'));
  const link = template.match(/href="([^"]+)"/)[1].replace('{{ .TokenHash }}', proof).replace('&amp;', '&');
  assert.equal(link, signupLink);
  const a = await app(t, { os: 'web', path: '/auth/callback', initial: link, link });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve(response(confirmed)));
  assert.deepEqual(a.otp, { type: 'signup', token_hash: proof });
  assert.equal(a.calls, 1);
  assert.equal(a.screen, '/');
});

test('a confirmation cannot replace an existing session', async t => {
  const a = await app(t, { os: 'web', path: '/auth/callback', initial: signupLink, link: signupLink });
  await a.render(() => a.boot.resolve(response(confirmed)));
  assert.equal(a.calls, 0);
  assert.match(a.message, /Sign out/);
});

for (const link of [signupLink.replace('#', '?'), signupLink.replace('signup', 'recovery'),
  signupLink + '&next=elsewhere', signupLink + '&type=signup', signupLink.replace(proof, 'short')]) {
  test('reject an unexpected beta signup payload ' + link.slice(-14), async t => {
    const a = await app(t, { os: 'web', path: '/auth/callback', initial: link, link });
    await a.render(() => a.boot.resolve(response(null)));
    assert.equal(a.calls, 0);
  });
}

test('HTTPS callbacks reject direct session fragments without an exchange', async t => {
  const link = signup.replace(launch, webLaunch);
  const a = await app(t, { os: 'web', path: '/auth/callback', initial: link, link });
  await a.render(() => a.boot.resolve(response(null)));
  assert.equal(a.calls, 0);
  assert.equal(a.screen, '/auth/callback');
});

test('an HTTPS link opened without the original verifier stays signed out with safe guidance', async t => {
  const link = webLaunch + 'auth/callback?code=fixture';
  const a = await app(t, { os: 'web', path: '/auth/callback', initial: link, link });
  await a.render(() => a.boot.resolve(response(null)));
  const error = Object.assign(new Error('internal details'), { code: 'pkce_code_verifier_not_found' });
  await a.render(() => a.exchange.resolve({ data: { session: null }, error }));
  assert.equal(a.auth.status, 'unauthenticated');
  assert.equal(a.title, 'Finish signing in');
  assert.match(a.message, /browser where you requested/);
  assert.doesNotMatch(a.message, /internal|fixture/);
});

test('iPhone warm resume: Router mounts first and only the runtime event has the fragment', async t => {
  globalThis.__DEV__ = true;
  t.after(() => { globalThis.__DEV__ = false; });
  const lines = [];
  t.mock.method(console, 'info', (...args) => lines.push(args.join(' ')));
  const a = await app(t, { path: '/verify-email', os: 'ios' });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.appState('background'));
  await a.render(() => { a.path = '/auth/callback'; a.params = {}; });
  await a.render(() => a.runtime(launch));
  await a.render(() => { a.params = { type: 'signup' }; a.appState('active'); a.appState('active'); });
  assert.equal(a.title, 'Finishing up');
  assert.equal(a.calls, 0);
  await a.render(() => a.runtime(signup));
  assert.equal(a.calls, 1);
  await a.render(() => { a.runtime(signup); a.link = signup; });
  await a.render(() => a.exchange.resolve(response(confirmed)));
  assert.equal(a.auth.session?.user.id, confirmed.user.id);
  assert.equal(a.screen, '/');
  assert.equal(a.calls, 1);
  assert.ok(lines.includes('[Frelio auth] selection no-complete-payload'));
  assert.ok(lines.includes('[Frelio auth] runtime no-complete-payload'));
  assert.ok(lines.some(line => line.startsWith('[Frelio auth] fields route') && line.includes('type true')));
  assert.ok(lines.some(line => line.startsWith('[Frelio auth] fields runtime') && line.includes('access true refresh true')));
  assert.equal(lines.filter(line => line === '[Frelio auth] exchange start').length, 1);
  assert.ok(lines.every(line => !/dummy|access_token|refresh_token|:\/\/|@|new-user|signup/.test(line)));
});

test('a late startup read cannot sign out a newer session', async t => {
  const a = await app(t);
  await a.render(() => a.emit('SIGNED_IN', confirmed));
  await a.render(() => a.boot.resolve(response(null)));
  assert.equal(a.auth.session?.user.id, confirmed.user.id);
  assert.equal(a.screen, '/');
});

for (const start of ['warm', 'cold']) {
  test(start + ' signup reaches the personal dashboard even if Router missed the native link', async t => {
    const a = await app(t, start === 'cold' ? { initial: signup } : { path: '/verify-email' });
    if (start === 'warm') {
      await a.render(() => a.boot.resolve(response(null)));
      assert.equal(a.screen, '/verify-email');
      await a.render(() => a.appState('background'));
      await a.render(() => { a.appState('active'); a.link = signup; });
    }
    assert.equal(a.screen, '/auth/callback');
    assert.equal(a.title, 'Finishing up');
    assert.equal(a.calls, 1);
    await a.render(() => a.exchange.resolve(response(confirmed)));
    await a.render(() => a.boot.resolve(response(null)));
    assert.equal(a.auth.session?.user.id, confirmed.user.id);
    assert.equal(a.screen, '/');
    await a.render(() => { a.link = signup.replace('#', '?'); });
    assert.equal(a.screen, '/');
    assert.equal(a.calls, 1);
  });
}

test('a returned session unlocks the app even without a separate sign-in event', async t => {
  const a = await app(t, { path: '/auth/callback', link: signup });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve(response(confirmed)));
  assert.equal(a.auth.session?.user.id, confirmed.user.id);
  assert.equal(a.screen, '/');
});

test('a mirrored Router fragment cannot turn an invalid incoming destination into a trusted one', async t => {
  const a = await app(t);
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => {
    a.link = signup.replace(launch, 'other://');
    a.path = '/auth/callback';
    a.params = { '#': signup.split('#')[1] };
  });
  assert.equal(a.calls, 0);
  assert.ok(a.message);
});

test('an expired exchange stays on the callback and offers a new link', async t => {
  const a = await app(t, { path: '/auth/callback', link: signup });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve({ data: { session: null }, error: new Error('expired') }));
  assert.match(a.message, /request a new one/i);
  assert.equal(a.auth.status, 'unauthenticated');
  assert.equal(a.screen, '/auth/callback');
});

test('an exchange without a session is actionable and never unlocks the dashboard', async t => {
  const a = await app(t, { path: '/auth/callback', link: signup });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve(response(null)));
  assert.ok(a.message);
  assert.equal(a.auth.session, null);
  assert.equal(a.screen, '/auth/callback');
});

test('recovery survives auth events and workspace hydration', async t => {
  const a = await app(t, { path: '/auth/callback', link: signup.replace('signup', 'recovery') });
  assert.equal(a.title, 'Finishing up');
  await a.render(() => { a.ready = false; a.emit('SIGNED_IN', confirmed); });
  await a.render(() => a.exchange.resolve(response(confirmed)));
  await a.render(() => { a.ready = true; a.boot.resolve(response(null)); });
  assert.equal(a.screen, '/reset-password');
  assert.equal(a.title, 'Choose a new password');
  assert.equal(a.auth.recoveryPending, true);
  assert.equal(a.calls, 1);
});

test('ordinary signed-out startup shows sign-in', async t => {
  const a = await app(t, { path: '/' });
  await a.render(() => a.boot.resolve(response(null)));
  assert.equal(a.auth.session, null);
  assert.equal(a.screen, '/sign-in');
  assert.equal(a.calls, 0);
});

test('development diagnostics contain only route labels, outcomes and session presence', async t => {
  globalThis.__DEV__ = true;
  t.after(() => { globalThis.__DEV__ = false; });
  const lines = [];
  t.mock.method(console, 'info', (...args) => lines.push(args.join(' ')));
  const a = await app(t, { initial: signup });
  await a.render(() => a.exchange.resolve(response(confirmed)));
  assert.ok(lines.includes('[Frelio auth] link initial session callback true'));
  assert.ok(lines.some(line => line === '[Frelio auth] callback reached'));
  assert.ok(lines.some(line => line === '[Frelio auth] payload session'));
  assert.ok(lines.some(line => line === '[Frelio auth] exchange verified'));
  assert.ok(lines.includes('[Frelio auth] route / session true status authenticated'));
  assert.ok(lines.every(line => !/dummy|access_token|refresh_token|:\/\/|@|new-user/.test(line)));
});

test('reopening a consumed confirmation does not exchange twice or strand the signed-in user', async t => {
  const a = await app(t, { path: '/auth/callback', link: signup });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve(response(confirmed)));
  assert.equal(a.screen, '/');
  await a.render(() => {
    a.path = '/auth/callback';
    a.params = { type: 'signup', access_token: 'dummy', refresh_token: 'dummy' };
    a.runtime(signup);
  });
  assert.equal(a.calls, 1);
  assert.equal(a.screen, '/');
});

test('a different Expo host, repeated credentials or malformed link never starts an exchange', async t => {
  const a = await app(t);
  await a.render(() => a.boot.resolve(response(null)));
  for (const raw of [signup.replace('127.0.0.1', '192.0.2.5'), signup + '&type=recovery', signup + '&code=x', signup + '&bad=%ZZ']) {
    await act(async () => assert.ok((await a.auth.handleAuthUrl(raw)).error));
  }
  assert.equal(a.calls, 0);
});

test('PKCE recovery without a type in the URL honors the verified redirect type', async t => {
  const a = await app(t, { path: '/auth/callback', link: launch + 'auth/callback?code=opaque' });
  await a.render(() => a.boot.resolve(response(null)));
  await a.render(() => a.exchange.resolve({ data: { session: confirmed, redirectType: 'recovery' }, error: null }));
  assert.equal(a.screen, '/reset-password');
  assert.equal(a.calls, 1);
});
