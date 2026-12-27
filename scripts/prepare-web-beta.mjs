import { cpSync, existsSync, readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

// Only publish a fresh, web-only Expo SPA export, never the project root.
const [source, destination] = process.argv.slice(2);
assert.ok(source && destination, 'Supply the Expo export and an unused staging directory.');
const input = resolve(source), output = resolve(destination);
assert.ok(!existsSync(output), 'Refusing to merge with previous assets.');
assert.ok(existsSync(join(input, 'index.html')));
const files = readdirSync(input, {recursive: true, withFileTypes: true});
let beta = false;
for (const file of files) {
  assert.ok(!file.isSymbolicLink() && !file.name.startsWith('.'));
  if (file.isDirectory()) continue;
  assert.doesNotMatch(file.name, /\.(?:hbc|apk|map|ts|sql|pem|key)$/i);
  if (!/\.(js|html|json)$/.test(file.name)) continue;
  const data = readFileSync(join(file.parentPath, file.name), 'utf8');
  if (data.includes('https://glrvpyvyiprhsfyhuhzh.supabase.co') && data.includes('sb_publishable_')) beta = true;
  if (/emdhhidnfpmkwuswinnn|sb_secret_[a-zA-Z0-9_-]{20,}|qa@example\.invalid/.test(data)) {
    throw Error('Unexpected environment in web output');
  }
}
assert.ok(beta, 'Missing beta client configuration');
mkdirSync(output, { recursive: true });
cpSync(input, output, { recursive: true });
cpSync(new URL('../hosting/netlify/', import.meta.url), output, { recursive: true });
console.log('Staged beta web client, help, fallback and Netlify rules.');
