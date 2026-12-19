import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from 'react';
import { clients, fixture, ledger, localStack, mount, projects } from './workspace-harness.mjs';

const local = { skip: !process.env.FRELIO_LOCAL_ANON_KEY };
const key = user => 'frelio.workspace.v1.' + user.id;
const task = { id: 'legacy', name: 'Review', priority: 'High', notes: 'Proof', done: false, due: '2027-01-01' };
const project = ui => ui.ctx.records.projects[0];

async function open(t, db, user, storage = new Map(), service = projects) {
  const ui = await mount(t, db, user, storage, clients, service);
  await ui.wait();
  assert.equal(ui.ctx.projectsError, '');
  await ui.go('projects');
  return ui;
}

async function detail(ui, id) {
  ui.id = id;
  ui.params = { projectId: project(ui).id };
  ui.route = 'task';
  await ui.render();
}

async function phaseSix(t) {
  const { db, account, query } = await localStack(t);
  const { user } = await account();
  const cache = fixture();
  const { workspace } = await clients.loadClients(db, user.id, cache);
  cache.clientWorkspaceId = workspace;
  cache.personal.invoices = [];
  cache.personal.projects[0].milestones = [];
  await projects.loadProjects(db, workspace, cache);
  cache.projectWorkspaceId = workspace;
  cache.personal.projects[0].tasks = [task, { ...task, id: 'older', name: 'Plan', due: '' }];
  cache.personal.projects[0].milestones = ['Plan', 'Proof', 'Plan'];
  const storage = new Map([[key(user), JSON.stringify(cache)]]);
  const rows = table => query(db.from(table).select('*'));
  assert.deepEqual(await rows('tasks'), []);
  return { db, query, account, user, cache, storage, rows };
}

test('local Supabase: Phase 6 children survive failed import checkpoint, clean session, and RLS', local, async t => {
  const { db, account, user, query, rows, storage } = await phaseSix(t);
  const set = storage.set.bind(storage);
  storage.set = (k, v) => {
    if (JSON.parse(v).childWorkspaceId) throw Error('storage unavailable');
    return set(k, v);
  };
  const ui = await mount(t, db, user, storage);
  await ui.wait();
  assert.ok(ui.ctx.projectsError);
  assert.equal(JSON.parse(storage.get(key(user))).childWorkspaceId, undefined);
  const tasks = await rows('tasks');
  const lines = await rows('project_milestones');
  assert.equal(tasks.length, 2);
  assert.equal(lines.length, 3);
  storage.set = set;
  await ui.go('projects');
  await ui.press('Retry');
  await ui.wait();
  assert.equal(ui.ctx.projectsError, '');
  assert.deepEqual(project(ui).tasks[0], task);
  assert.equal(project(ui).id, 'p');
  assert.equal(ui.ctx.state.childWorkspaceId, ui.ctx.state.projectWorkspaceId);
  const clean = await open(t, db, user);
  assert.deepEqual(project(clean).tasks.map(v => v.name), ['Review', 'Plan']);
  assert.deepEqual(project(clean).milestones, ['Plan', 'Proof', 'Plan']);
  assert.deepEqual(project(clean).tasks[0], { ...task, id: tasks.find(v => v.name === task.name).id });
  assert.ok([...tasks, ...lines].every(r => r.project_id === project(clean).id));
  await query(db.auth.signOut());
  const b = await account();
  for (const table of ['tasks', 'project_milestones']) {
    assert.deepEqual(await rows(table), []);
    assert.deepEqual(await query(db.from(table).update({ name: 'Denied' }).eq('project_id', project(clean).id).select()), []);
    assert.equal((await db.from(table).insert({ project_id: project(clean).id, name: 'Denied', ...(table === 'tasks' ? {} : { position: 5 }) })).error.code, '42501');
  }
  assert.equal((await open(t, db, b.user)).list.length, 0);
  await query(db.auth.signOut());
});

test('local Supabase: task form, detail, deadlines, progress, failed save and toggle, restart and deletion', local, async t => {
  const { db, user, storage, rows } = await phaseSix(t);
  let offline = false;
  let loseToggleResponse = false;
  const proxy = { from: table => {
    if (offline && table === 'tasks') throw Error('offline');
    const relation = db.from(table);
    if (table === 'tasks' && loseToggleResponse) {
      const update = relation.update.bind(relation);
      relation.update = (...args) => {
        const builder = update(...args);
        const single = builder.maybeSingle.bind(builder);
        builder.maybeSingle = async () => {
          await single();
          loseToggleResponse = false;
          throw Error('lost response');
        };
        return builder;
      };
    }
    return relation;
  } };
  const ui = await open(t, proxy, user, storage);
  await ui.press('Open Old work');
  await ui.press('Add task');
  await ui.press('Task name', 'Deliver');
  await ui.press('Task notes', 'Notes');
  await ui.press('Due date', '2027-04-05');
  await ui.press('Priority', 'Low');
  offline = true;
  await ui.press('Save changes');
  assert.equal(ui.inputs['Task name'], 'Deliver');
  assert.equal(ui.route, 'form');
  assert.ok(ui.alerts.length);
  assert.equal((await rows('tasks')).length, 2);
  offline = false;
  await ui.press('Save changes');
  const created = project(ui).tasks[0];
  assert.deepEqual(created, { name: 'Deliver', due: '2027-04-05', priority: 'Low', notes: 'Notes', done: false, id: created.id });
  await detail(ui, created.id);
  await ui.press('Edit task');
  await ui.press('Task name', 'Delivery');
  await ui.press('Save changes');
  const saved = async () => (await rows('tasks')).find(v => v.id === created.id);
  assert.equal((await saved()).name, 'Delivery');
  await detail(ui, created.id);
  offline = true;
  await ui.press('Delivery');
  assert.equal((await saved()).done, false);
  assert.equal(project(ui).tasks[0].done, false);
  assert.match(ui.ctx.notice, /retry/i);
  offline = false;
  loseToggleResponse = true;
  await ui.press('Delivery');
  assert.equal(loseToggleResponse, false);
  assert.equal((await saved()).done, true);
  assert.equal(ledger.progress(project(ui)), 33);
  await ui.go('dashboard');
  assert.ok(ui.labels.includes('Review') && !ui.labels.includes('Delivery'));
  await ui.press('Open Old work');
  await ui.press('Delivery');
  assert.equal((await saved()).done, false);
  assert.equal(ledger.progress(project(ui)), 0);
  await ui.go('deadlines');
  assert.ok(ui.labels.includes('Delivery'));
  await detail(ui, created.id);
  await ui.press('Delete task');
  await ui.press('confirm');
  assert.equal(await saved(), undefined);
  const stale = JSON.parse(storage.get(key(user)));
  stale.personal.projects[0].tasks.unshift(created);
  storage.set(key(user), JSON.stringify(stale));
  const again = await open(t, db, user, storage);
  assert.equal(project(again).tasks.length, 2);
  await again.press('Open Old work');
  await again.press('Project actions');
  await again.press('Delete project');
  await again.press('confirm');
  assert.deepEqual(await rows('tasks'), []);
  assert.deepEqual(await rows('project_milestones'), []);
});

test('local Supabase: milestone reorder, rename and removal preserve identity and hidden fields', local, async t => {
  const { db, user, storage, query, rows } = await phaseSix(t);
  const ui = await open(t, db, user, storage);
  const proof = project(ui).milestoneRows[1];
  await query(db.from('project_milestones').update({ completed: true, due_date: '2027-06-01' }).eq('id', proof.id));
  await ui.press('Open Old work');
  await ui.press('Project actions');
  await ui.press('Edit project');
  await ui.press('Milestones (one per line)', 'Proof\nRevised');
  await ui.press('Save changes');
  assert.equal(ui.route, 'projects');
  const restarted = await open(t, db, user, storage);
  assert.deepEqual(project(restarted).milestones, ['Proof', 'Revised']);
  const saved = (await rows('project_milestones')).find(v => v.id === proof.id);
  assert.equal(saved.completed, true);
  assert.equal(saved.due_date, '2027-06-01');
  assert.equal(saved.position, 0);
  assert.equal((await rows('project_milestones')).length, 2);
});

test('local Supabase: occupied child and missing parent retain the Phase 6 partition', local, async t => {
  const { db, user, storage, query, rows } = await phaseSix(t);
  const [parent] = await rows('projects');
  await query(db.from('project_milestones').insert({ project_id: parent.id, position: 0, name: 'Different' }));
  const ui = await mount(t, db, user, storage);
  await ui.wait();
  assert.match(ui.ctx.projectsError, /retained/);
  assert.equal((await rows('project_milestones'))[0].name, 'Different');
  await query(db.from('projects').delete().eq('id', parent.id));
  await ui.go('projects');
  await ui.press('Retry');
  await ui.wait();
  assert.match(ui.ctx.projectsError, /missing/);
  const kept = JSON.parse(storage.get(key(user)));
  assert.deepEqual(kept.personal.projects[0].tasks[0], task);
  assert.equal(kept.childWorkspaceId, undefined);
});

test('demo task changes remain local and a late child load cannot cross accounts', async t => {
  const cache = fixture();
  cache.mode = 'demo';
  cache.demo.projects = [{ ...cache.personal.projects[0], tasks: [task] }];
  const first = { id: 'a' };
  const storage = new Map([[key(first), JSON.stringify(cache)]]);
  const wait = Promise.withResolvers();
  const service = { ...projects, loadProjects: async (_, workspace) => workspace === 'b' ? wait.promise : [] };
  const ui = await mount(t, {}, first, storage,
    { ...clients, loadClients: async (_, workspace) => ({ workspace, clients: [] }) }, service);
  await ui.wait();
  await ui.go('projects');
  await ui.press('Open Old work');
  await ui.press('Review');
  assert.equal(project(ui).tasks[0].done, true);
  assert.equal(ui.ctx.state.personal.projects[0].tasks.length, 0);
  ui.user = { id: 'b' };
  await ui.render();
  await ui.go('projects');
  assert.equal(ui.ctx.projectsLoading, true);
  ui.user = { id: 'c' };
  await ui.render();
  await ui.wait();
  await act(async () => wait.resolve(cache.demo.projects));
  assert.equal(ui.ctx.state.childWorkspaceId, 'c');
  assert.deepEqual(ui.ctx.records.projects, []);
});

test('local Supabase: restart resumes a partially reordered milestone list', local, async t => {
  const { db, user, storage, rows } = await phaseSix(t);
  let mutations = 0;
  const interrupted = { from(table) {
    const relation = db.from(table);
    if (table === 'project_milestones') {
      const update = relation.update.bind(relation);
      relation.update = (...args) => {
        if (++mutations === 2) throw Error('disconnected');
        return update(...args);
      };
    }
    return relation;
  } };
  const ui = await open(t, interrupted, user, storage);
  await ui.press('Open Old work');
  await ui.press('Project actions');
  await ui.press('Edit project');
  const ordered = ['Proof', 'Plan', 'Plan', 'Ship'];
  await ui.press('Milestones (one per line)', ordered.join('\n'));
  await ui.press('Save changes');
  assert.equal(ui.route, 'form');
  assert.equal(ui.inputs['Milestones (one per line)'], ordered.join('\n'));
  assert.ok(ui.alerts.length);
  assert.equal(mutations, 2);
  const recovered = await open(t, db, user, storage);
  assert.deepEqual(project(recovered).milestones, ordered);
  assert.deepEqual((await rows('project_milestones')).map(m => m.position).sort(), [0, 1, 2, 3]);
  assert.equal(recovered.ctx.state.pendingProject, undefined);
});

test('local Supabase: switching accounts while child rows are loading cancels the old import', local, async t => {
  const { db, account, user, storage, rows, query } = await phaseSix(t);
  let started = false;
  const release = Promise.withResolvers();
  const slow = { from(table) {
    const relation = db.from(table);
    if (table === 'tasks') {
      const select = relation.select.bind(relation);
      relation.select = (...args) => {
        const builder = select(...args);
        const then = builder.then.bind(builder);
        builder.then = (ok, fail) => then(async result => {
          started = true;
          await release.promise;
          ok(result);
        }, fail);
        return builder;
      };
    }
    return relation;
  } };
  const ui = await mount(t, slow, user, storage);
  t.after(() => release.resolve());
  // Let React flush the workspace effects before waiting for the child query.
  for (let n = 0; n < 200 && !started; n++)
    await act(() => new Promise(resolve => setTimeout(resolve, 25)));
  assert.equal(started, true, 'expected a pending task query');
  await act(async () => {
    await query(db.auth.signOut());
    ui.user = (await account()).user;
  });
  await ui.render();
  await ui.wait();
  await act(async () => release.resolve());
  assert.equal(ui.ctx.projectsError, '');
  assert.equal(ui.ctx.records.projects.length, 0);
  assert.equal(JSON.parse(storage.get(key(user))).childWorkspaceId, undefined);
  assert.deepEqual(await rows('tasks'), []);
});

test('local Supabase: a mid-import interruption leaves a repeatable task prefix and no duplicates', local, async t => {
  const { db, user, storage, rows } = await phaseSix(t);
  let inserts = 0;
  const interrupted = { from(table) {
    const relation = db.from(table);
    if (table === 'tasks') {
      const insert = relation.insert.bind(relation);
      relation.insert = (...args) => {
        if (++inserts === 2) throw Error('disconnected during import');
        return insert(...args);
      };
    }
    return relation;
  } };
  const ui = await mount(t, interrupted, user, storage);
  await ui.wait();
  assert.ok(ui.ctx.projectsError);
  const [first] = await rows('tasks');
  assert.equal(first.name, 'Plan');
  assert.equal(JSON.parse(storage.get(key(user))).childWorkspaceId, undefined);
  const restarted = await open(t, db, user, storage);
  assert.deepEqual(project(restarted).tasks.map(v => v.id), ['legacy', 'older']);
  const saved = await rows('tasks');
  assert.equal(saved.length, 2);
  assert.equal(saved.find(v => v.name === 'Plan').id, first.id);
  assert.equal((await rows('project_milestones')).length, 3);
});
