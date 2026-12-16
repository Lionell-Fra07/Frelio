import assert from 'node:assert/strict';
import test from 'node:test';
import { authParams, nextAuthCallback, routeCallbackUrl } from '../src/services/auth-callback.ts';

const launch = 'exp://127.0.0.1:8081/--/';
const base = launch + 'auth/callback';
const fragment = 'access_token=dummy-access&refresh_token=dummy-refresh&type=signup';
const incoming = base + '#' + fragment;
const partial = routeCallbackUrl(base, { type: 'signup' });

test('a signup-only route cannot mask the incoming fragment or exchange it twice', () => {
  const exchanges = [];
  let handled = null;
  function update(...sources) {
    const callback = nextAuthCallback(sources, handled, false);
    if (!callback) return;
    handled = callback.key;
    const params = authParams(callback.url);
    assert.ok(callback.url === incoming);
    assert.ok(params.access_token === 'dummy-access' && params.refresh_token === 'dummy-refresh');
    exchanges.push(params.type);
  }
  update(launch, partial);
  update(incoming, partial);
  update(incoming, routeCallbackUrl(base, { '#': fragment }));
  update(null, routeCallbackUrl(base, {
    type: 'signup', refresh_token: 'dummy-refresh', access_token: 'dummy-access', expires_in: '3600',
  }));
  assert.deepEqual(exchanges, ['signup']);
});

test('a launch URL or partial payload leaves the complete initial callback available', () => {
  const sources = [launch, partial, base + '#access_token=dummy-access'];
  assert.ok(!nextAuthCallback(sources, null, false));
  assert.ok(nextAuthCallback([...sources, incoming], null, false)?.url === incoming);
  assert.ok(nextAuthCallback([routeCallbackUrl(base, { '#': fragment })], null, false)?.url === incoming);
});

test('Router cannot replace the original destination before auth validates it', () => {
  const untrusted = 'other://auth/callback#' + fragment;
  const mirrored = routeCallbackUrl(base, { '#': fragment });
  const selected = nextAuthCallback([untrusted, mirrored], null, false);
  assert.ok(selected?.url === untrusted);
  assert.ok(!nextAuthCallback([mirrored], selected.key, false));
});

test('code and OTP callbacks deduplicate across query and fragment, and a fresh link still works', () => {
  for (const payload of ['code=dummy-code', 'token_hash=dummy-hash&type=signup']) {
    const first = nextAuthCallback([base + '?' + payload], null, false);
    assert.ok(first);
    assert.ok(!nextAuthCallback([base + '#' + payload], first.key, false));
    assert.ok(nextAuthCallback([base + '?code=another-dummy'], first.key, false));
  }
  assert.ok(!nextAuthCallback([base + '?token_hash=dummy-hash'], null, false));
});

test('expired errors and password recovery still reach the auth handler', () => {
  const expired = base + '#error=access_denied&error_code=otp_expired&error_description=Link+expired';
  assert.ok(nextAuthCallback([expired, partial], null, false)?.url === expired);
  const recovery = base + '?type=recovery';
  const complete = incoming.replace('signup', 'recovery');
  assert.ok(nextAuthCallback([recovery, complete], null, true)?.url === complete);
  assert.ok(nextAuthCallback([recovery], null, true)?.url === recovery);
  assert.ok(!nextAuthCallback([recovery], null, false));
});
