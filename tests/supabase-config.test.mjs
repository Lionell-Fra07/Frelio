import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const source = readFileSync(new URL('../src/config/supabase.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const evaluate = compileFunction(outputText, ['exports', 'require', 'process', 'console', 'localStorage', '__DEV__']);

function load(env, dev = true) {
  const config = {};
  evaluate(config, name => name === '@supabase/supabase-js' ? { createClient } : {},
    { env }, { warn() {} }, undefined, dev);
  return config;
}

test('preview only connects to beta, even with a valid key and another approved-looking URL', () => {
  const beta = 'https://glrvpyvyiprhsfyhuhzh.supabase.co';
  const other = 'https://fixtureproject000001.supabase.co';
  const configured = (target, url, dev = false) => load({
    EXPO_PUBLIC_APP_ENV: target, EXPO_PUBLIC_SUPABASE_URL: url,
    EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_fixture',
  }, dev).isSupabaseConfigured;
  assert.ok(configured('preview', beta));
  assert.ok(configured('production', other));
  assert.ok(!configured('production', beta));
  assert.ok(!configured('preview', other));
  assert.ok(!configured('preview', other, true));
  assert.ok(!configured('development', other, true));
  assert.ok(!configured(undefined, other, true));
  assert.ok(!configured(undefined, beta));
});

test('invalid Expo settings leave routes importable with authentication disabled', () => {
  for (const url of [undefined, 'http://<LAPTOP_IPV4>:54321', 'http://[', 'ftp://example.test']) {
    const config = load({ EXPO_PUBLIC_SUPABASE_URL: url, EXPO_PUBLIC_SUPABASE_KEY: 'test-key' });
    assert.equal(config.supabase, null);
    assert.equal(config.isSupabaseConfigured, false);
  }
  assert.equal(load({ EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
    EXPO_PUBLIC_SUPABASE_KEY: '<LOCAL_ANON_OR_PUBLISHABLE_KEY>' }).supabase, null);
});

test('local URL accepts either public key variable', () => {
  for (const key of ['EXPO_PUBLIC_SUPABASE_KEY', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY']) {
    const config = load({ EXPO_PUBLIC_SUPABASE_URL: ' http://127.0.0.1:54321 ', [key]: 'test-key' });
    assert.equal(config.isSupabaseConfigured, true);
  }
});
