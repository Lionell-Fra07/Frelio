import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const config = JSON.parse(read('app.json')).expo;
const profiles = JSON.parse(read('eas.json')).build;
function resolve(env) {
  const mod = {};
  compileFunction(read('app.config.js'), ['module', 'process'])(mod, { env });
  return mod.exports({ config });
}
test('release profiles pin HTTPS project, switches and environment with no credentials in config', () => {
  const beta = 'glrvpyvyiprhsfyhuhzh.supabase.co';
  const production = 'fixtureproject000001.supabase.co';
  for (const name of ['beta-apk', 'beta', 'preview', 'production']) {
    const host = name === 'production' ? production : beta;
    const wrong = host === beta ? production : beta;
    const env = {
      ...profiles[name].env,
      EAS_BUILD_PROFILE: name,
      FRELIO_APPROVED_HOST: host,
      EXPO_PUBLIC_SUPABASE_URL: 'https://' + host,
      EXPO_PUBLIC_SUPABASE_KEY: 'sb_publishable_fixture',
      EXPO_PUBLIC_SUPPORT_EMAIL: 'qa@example.invalid',
    };
    assert.equal(resolve(env).android.allowBackup, false);
    assert.ok(!JSON.stringify(resolve(env)).includes('sb_publishable_'));
    for (const invalid of [
      { FRELIO_APPROVED_HOST: wrong, EXPO_PUBLIC_SUPABASE_URL: 'https://' + wrong },
      { EXPO_PUBLIC_SUPABASE_URL: 'http://localhost:54321' },
      { EXPO_PUBLIC_APP_ENV: 'development' },
      { FRELIO_APPROVED_HOST: 'differentproject1234.supabase.co' },
      { EXPO_PUBLIC_DISABLE_ASSISTANT: 'false' },
      { EXPO_PUBLIC_SUPABASE_KEY: 'private' },
      { EXPO_PUBLIC_SUPPORT_EMAIL: '' },
      { EXPO_PUBLIC_DEV_SOCIAL_AUTH: 'true' },
    ]) {
      assert.throws(() => resolve({ ...env, ...invalid }));
    }
  }
  assert.equal(profiles.beta.distribution, 'store');
  assert.equal(profiles.preview.android.buildType, 'apk');
  assert.equal(profiles.preview.distribution, 'internal');
  const apk = profiles['beta-apk'];
  assert.equal(apk.distribution, 'internal');
  assert.equal(apk.developmentClient, false);
  assert.equal(apk.android.buildType, 'apk');
  assert.equal(apk.environment, 'preview');
  assert.equal(apk.env.EXPO_PUBLIC_SUPABASE_URL, 'https://' + beta);
  assert.equal(apk.env.EXPO_PUBLIC_DISABLE_ASSISTANT, 'true');
  assert.equal(apk.env.EXPO_PUBLIC_DEV_SOCIAL_AUTH, 'false');
  assert.equal(profiles.beta.environment, 'preview');
  assert.equal(profiles.production.environment, 'production');
  assert.equal(config.scheme, 'frelio');
  assert.equal(config.ios.bundleIdentifier, config.android.package);
});
