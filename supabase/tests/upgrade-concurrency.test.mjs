// Local Docker only. Rehearse all migrations in a unique empty database with
// a minimal Auth schema. The separate pgTAP suites use the real local Auth schema.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const container = 'supabase_db_Frelio';
const database = 'frelio_test_' + randomUUID().replaceAll('-', '');
const psql = ['exec', '-i', container, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', database];
const directory = new URL('../migrations/', import.meta.url);
const files = readdirSync(directory).filter(f => f.endsWith('.sql')).sort();
const sql = file => readFileSync(new URL(file, directory), 'utf8');

function run(input) {
  return execFileSync('docker', psql, { input, encoding: 'utf8', timeout: 20000 }).trim();
}

function session() {
  const child = spawn('docker', psql, { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const closed = new Promise(resolve => child.on('close', resolve));
  return {
    async execute(statement) {
      child.stdin.write(statement + '\n\\echo completed\n');
      const result = await lines.next();
      assert.equal(result.value, 'completed', 'SQL session stopped before completing its statement');
    },
    async close() {
      child.stdin.end();
      await closed;
    },
  };
}

test('populated upgrade reconciles in-flight registrations and preserves existing records', async () => {
  assert.match(files[7], /_harden_workspace_foundation\.sql$/);
  execFileSync('docker', ['exec', container, 'createdb', '-U', 'postgres', '-T', 'template0', database]);
  const connections = [];
  try {
    run(`
      create schema auth;
      create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as 'select null::uuid';
      insert into auth.users(email, raw_user_meta_data) values ('prior@example.test', '{"name":"Prior"}');
    `);
    for (const file of files.slice(0, 7)) run('begin;\n' + sql(file) + '\ncommit;');

    assert.equal(run(`select count(*) from public.profiles p join public.workspaces w
      on w.owner_id = p.id and w.id = p.workspace_id join public.workspace_preferences q on q.workspace_id = w.id
      where p.name = 'Prior'`), '1');
    run(`
      update public.profiles set name = 'Customized';
      update public.workspace_preferences set appearance = 'Dark';
      insert into public.clients(workspace_id, name) select id, 'Original' from public.workspaces;
      insert into public.invoices(workspace_id, client_id, number, due_date)
        select workspace_id, id, 'BEFORE', current_date from public.clients;
      update public.clients set name = 'Renamed';
      insert into auth.users(email, raw_user_meta_data) values ('missing@example.test', '{"full_name":"Restored"}');
      delete from public.workspaces where owner_id = (select id from auth.users where email = 'missing@example.test');
    `);
    const before = run(`select row_to_json(i) from public.invoices i`);
    const signup = session();
    const upgrade = session();
    connections.push(signup, upgrade);
    // Reproduce a writer that saw the original provisioning behavior and has
    // not committed when the correction requests its Auth table lock.
    await signup.execute(`
      begin;
      insert into auth.users(email) values ('inflight@example.test');
      delete from public.workspace_preferences where workspace_id =
        (select workspace_id from public.profiles where email = 'inflight@example.test');
    `);
    const pending = upgrade.execute("begin; set local lock_timeout = '15s';\n" + sql(files[7]) + '\ncommit;');
    try {
      const deadline = Date.now() + 10000;
      while (run(`select count(*) from pg_locks where relation = 'auth.users'::regclass
          and database = (select oid from pg_database where datname = current_database())
          and mode = 'ShareLock' and not granted`) !== '1') {
        assert.ok(Date.now() < deadline, 'upgrade did not wait for the signup');
        await delay(50);
      }
    } finally {
      await signup.execute('commit;');
      await pending;
    }
    for (const file of files.slice(8)) run('begin;\n' + sql(file) + '\ncommit;');
    run("insert into auth.users(email) values ('after@example.test');");
    assert.equal(run(`select count(*) from auth.users u join public.workspaces w on w.owner_id = u.id
      join public.profiles p on p.workspace_id = w.id and p.id = u.id
      join public.workspace_preferences q on q.workspace_id = w.id`), '4');
    assert.equal(run(`select p.name, q.appearance from public.profiles p join public.workspace_preferences q
      using (workspace_id) where p.email = 'prior@example.test'`), 'Customized|Dark');
    assert.equal(run("select name from public.profiles where email = 'missing@example.test'"), 'Restored');
    assert.equal(run('select row_to_json(i) from public.invoices i'), before);
  } finally {
    await Promise.all(connections.map(connection => connection.close()));
    // The name is generated here and createdb must have succeeded before cleanup.
    execFileSync('docker', ['exec', container, 'dropdb', '-U', 'postgres', database]);
  }
});
