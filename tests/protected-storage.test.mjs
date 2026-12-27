import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

// Exercise the actual adapter against an OS key-store double and Web Crypto.
// Device keychain integration still needs signed acceptance.
const source = readFileSync(new URL('../src/services/protected-storage.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const keys = new Map();
const wrap = (bytes) => ({
  encoded: () => bytes.toString('hex'),
  key: crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']),
});
const modules = {
  'react-native': { Platform: { OS: 'ios' } },
  'expo-secure-store': {
    getItemAsync: (k) => keys.get(k),
    setItemAsync: (k, v) => keys.set(k, v),
    deleteItemAsync: (k) => keys.delete(k),
  },
  'expo-crypto': {
    AESEncryptionKey: {
      generate: () => wrap(crypto.getRandomValues(Buffer.alloc(32))),
      import: (s) => wrap(Buffer.from(s, 'hex')),
    },
    AESSealedData: { fromCombined: (s) => Buffer.from(s, 'base64') },
    async aesEncryptAsync(plain, k) {
      const iv = crypto.getRandomValues(Buffer.alloc(12));
      const value = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await k.key, plain);
      return { combined: () => Buffer.concat([iv, Buffer.from(value)]).toString('base64') };
    },
    async aesDecryptAsync(value, k) {
      return crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: value.subarray(0, 12) },
        await k.key,
        value.subarray(12),
      );
    },
  },
};
const api = {};
test('browser retains only expiring PKCE state across tabs, never sessions or workspace data', async () => {
  const web = {};
  compileFunction(outputText, ['exports', 'require'])(web, name =>
    name === 'react-native' ? { Platform: { OS: 'web' } } : modules[name]);
  const data = new Map();
  const store = { getItem: key => data.get(key), setItem: (k,v) => data.set(k,v), removeItem: key => data.delete(key) };
  const a = web.sessionStorageAdapter(store), b = web.sessionStorageAdapter(store);
  a.setItem('session', 'private');
  a.setItem('flow-code-verifier','one-time');
  assert.equal(data.size, 1);
  assert.equal(a.getItem('session'), 'private');
  assert.equal(b.getItem('session'), null);
  assert.equal(b.getItem('flow-code-verifier'), 'one-time');
  data.set('flow-code-verifier', JSON.stringify({value:'old',expires:1}));
  assert.equal(b.getItem('flow-code-verifier'), null);
  assert.equal(data.size, 0);
  const workspace = web.browserWorkspace();
  await workspace.setItem('ledger','financial');
  assert.equal(await web.browserWorkspace().getItem('ledger'), null);
  await workspace.multiRemove(['ledger']);
  assert.equal(await workspace.getItem('ledger'), null);
});
compileFunction(outputText, ['exports', 'require'])(api, (name) => modules[name]);
test('native session adapter migrates large plaintext once, checks slots and clears only its session', async () => {
  const old = 'sensitive'.repeat(1000);
  const data = new Map([
    ['session', old],
    ['other', 'existing'],
  ]);
  const storage = api.sessionStorageAdapter({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  });
  assert.equal(await storage.getItem('session'), old);
  assert.equal(data.get('session').includes('sensitive'), false);
  assert.equal(await storage.getItem('session'), old);
  data.set('different', data.get('session'));
  await assert.rejects(storage.getItem('different'));
  await storage.removeItem('session');
  assert.equal(await storage.getItem('session'), null);
  assert.equal(data.get('other'), 'existing');
});
test('native workspace slots reject swaps, damage and missing keys', async () => {
  const [a, b] = await Promise.all([api.seal('a', 'one'), api.seal('a', 'two')]);
  assert.equal(await api.unseal('a', a), 'one');
  assert.equal(await api.unseal('a', b), 'two');
  await api.seal('b', 'other');
  await assert.rejects(api.unseal('b', a));
  await assert.rejects(api.unseal('a', a.slice(0, -8)));
  await api.forgetWorkspaceKey('a');
  await assert.rejects(api.unseal('a', a));
});
