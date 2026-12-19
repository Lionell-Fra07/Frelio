import { uuid } from 'expo';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.generated';
import { priorities, type Project, type Task, type Workspace } from '../types/workspace';
import { validDate } from './ledger';

type Db = SupabaseClient<Database>;
type Tables = Database['public']['Tables'];
type TaskRow = Tables['tasks']['Row'];
type Milestone = NonNullable<Project['milestoneRows']>[number];
type Children = { tasks: TaskRow[]; milestones: Tables['project_milestones']['Row'][] };

export class ProjectConflict extends Error {
  constructor(message: string, readonly localId?: string) {
    super(message);
  }
}

const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
export function projectId(workspace: string, id: string) {
  return uuidPattern.test(id) ? id.toLowerCase() : uuid.v5('project:' + id, workspace);
}
function taskId(parent: string, id: string) {
  return uuidPattern.test(id) ? id.toLowerCase() : uuid.v5('task:' + id, parent);
}

export function ensureActive(active: () => boolean) {
  if (!active()) throw Error('Workspace changed');
}

function conflict(): never {
  throw new ProjectConflict('Tasks or milestones differ from the cloud. The device copy was retained. Review both copies before retrying.');
}

function taskFields(t: Task) {
  if (!t.name?.trim() || t.name.trim().length > 200 || !priorities.includes(t.priority) ||
      typeof t.notes !== 'string' || typeof t.done !== 'boolean' || (t.due !== '' && !validDate(t.due)))
    throw new ProjectConflict('Check task names, dates and priorities. The device copy was retained.');
  return { name: t.name, notes: t.notes, done: t.done, priority: t.priority, due_date: t.due || null };
}

function sameTask(row: TaskRow, t: Task) {
  return row.name === t.name && row.notes === t.notes && row.done === t.done &&
    row.priority === t.priority && row.due_date === (t.due || null);
}

function taskMap(parent: string, tasks: Task[]) {
  const map = new Map<string, Task>();
  for (const t of tasks) {
    if (!t.id?.trim()) conflict();
    const id = taskId(parent, t.id);
    if (map.has(id)) conflict();
    taskFields(t);
    map.set(id, t);
  }
  return map;
}

// Match intact lines first, including repeated names. A rename reuses the
// remaining row, so hidden due dates and completion flags travel with it.
export function prepareChildren(before: Project | undefined, next: Project) {
  if (before?.milestoneRows && before.milestones.length === next.milestones.length &&
      next.milestones.every((name, i) => name === before.milestones[i]))
    return { ...next, milestoneRows: before.milestoneRows };
  const available = [...(before?.milestoneRows ?? [])];
  const lines = next.milestones.map(name => {
    if (!name.trim() || name.trim().length > 200)
      throw new ProjectConflict('Use 1–200 characters per milestone.');
    const index = available.findIndex(row => row.name === name);
    return index < 0 ? undefined : available.splice(index, 1)[0];
  });
  const milestoneRows = next.milestones.map((name, position) => ({
    id: (lines[position] ?? available.shift())?.id ?? uuid.v4(), name, position,
  }));
  return { ...next, milestoneRows };
}

// Scope by resolved parent IDs and page both tables independently. An embedded
// PostgREST result can truncate a long checklist at the server row limit.
async function read(db: Db, parents: string[], onlyTask?: string) {
  const groups = new Map<string, Children>();
  for (const id of parents) groups.set(id, { tasks: [], milestones: [] });
  for (let i = 0; i < parents.length; i += 60) {
    const ids = parents.slice(i, i + 60);
    async function page(table: 'tasks' | 'project_milestones') {
      let after: string | undefined;
      for (;;) {
        let query = db.from(table).select('*').in('project_id', ids).order('id').limit(250);
        if (onlyTask) query = query.eq('id', onlyTask);
        if (after) query = query.gt('id', after);
        const { data: rows, error } = await query;
        if (error) throw error;
        for (const row of rows) {
          const parent = groups.get(row.project_id);
          if (!parent) conflict();
          if ('position' in row) parent.milestones.push(row);
          else parent.tasks.push(row);
        }
        if (rows.length < 250) return;
        after = rows[rows.length - 1].id;
      }
    }
    if (onlyTask) await page('tasks');
    else await Promise.all([page('tasks'), page('project_milestones')]);
  }
  return groups;
}

function legacyLines(id: string, project: Project) {
  return project.milestones.map((name, position) => {
    if (!name.trim() || name.trim().length > 200) conflict();
    return { id: uuid.v5('milestone:' + position, id), project_id: id, name, position };
  });
}

async function importChildren(db: Db, parent: string, tasks: Map<string, Task>, lines: ReturnType<typeof legacyLines>,
    current: Children, active: () => boolean) {
  const existing = new Map(current.tasks.map(row => [row.id, row]));
  for (const row of current.tasks) {
    const t = tasks.get(row.id);
    if (t && !sameTask(row, t)) conflict();
  }
  for (const row of current.milestones) {
    const line = lines[row.position];
    if (line && (line.id !== row.id || line.name !== row.name)) conflict();
  }
  // TaskForm prepends tasks. Separate inserts oldest first preserve that
  // sequence using the database creation time, without inventing dates.
  for (const [id, task] of [...tasks].reverse()) {
    if (existing.has(id)) continue;
    ensureActive(active);
    const { error } = await db.from('tasks').insert({ id, project_id: parent, ...taskFields(task) });
    if (error?.code === '23505') conflict();
    if (error) throw error;
  }
  const existingLines = new Set(current.milestones.map(row => row.id));
  const missing = lines.filter(line => !existingLines.has(line.id));
  if (missing.length) {
    ensureActive(active);
    const { error } = await db.from('project_milestones').insert(missing);
    if (error?.code === '23505') conflict();
    if (error) throw error;
  }
}

export async function hydrateChildren(db: Db, workspace: string, cache: Workspace, projects: Project[], active: () => boolean) {
  const parents = new Map(projects.map(p => [projectId(workspace, p.id), p]));
  const importing = !cache.childWorkspaceId;
  if (importing && cache.personal.projects.some(p => (p.tasks.length || p.milestones.length) &&
      !parents.has(projectId(workspace, p.id))))
    throw new ProjectConflict('A project with local tasks or milestones is missing from the cloud. Keep the device copy and review the missing project.');
  const groups = await read(db, [...parents.keys()]);
  for (const [id, project] of parents) {
    ensureActive(active);
    let rows = groups.get(id)!;
    const aliases = taskMap(id, project.tasks);
    if (importing && (project.tasks.length || project.milestones.length)) {
      const lines = legacyLines(id, project);
      await importChildren(db, id, aliases, lines, rows, active);
      ensureActive(active);
      rows = (await read(db, [id])).get(id)!;
      const tasksById = new Map(rows.tasks.map(t => [t.id, t]));
      const linesById = new Map(rows.milestones.map(m => [m.id, m]));
      for (const [key, t] of aliases) {
        const stored = tasksById.get(key);
        if (!stored || !sameTask(stored, t)) conflict();
      }
      for (const m of lines) {
        const stored = linesById.get(m.id);
        if (!stored || !sameLine(stored, m)) conflict();
      }
    }
    rows.tasks.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    project.tasks = rows.tasks.map(row => ({
      id: aliases.get(row.id)?.id ?? row.id, name: row.name, done: row.done, notes: row.notes,
      priority: row.priority as Task['priority'], due: row.due_date ?? '',
    }));
    rows.milestones.sort((a, b) => a.position - b.position);
    project.milestoneRows = rows.milestones.map(({ id, name, position }) => ({ id, name, position }));
    project.milestones = rows.milestones.map(row => row.name);
  }
  return projects;
}

function sameLine(a: Milestone, b: Milestone) {
  return a.name === b.name && a.position === b.position;
}

async function checked<T>(result: PromiseLike<{ data: T | null; error: unknown }>) {
  const { data, error } = await result;
  if (error) throw error;
  if (!data) conflict();
  return data;
}

export async function writeChildren(db: Db, parent: string, before: Project | undefined, next: Project, active: () => boolean) {
  const oldTasks = taskMap(parent, before?.tasks ?? []);
  const tasks = taskMap(parent, next.tasks);
  const oldLines = before?.milestoneRows ?? [];
  const lines = next.milestoneRows ?? [];
  const changedLines = oldLines.length !== lines.length ||
    lines.some((m, i) => m.id !== oldLines[i].id || !sameLine(m, oldLines[i]));
  const edits = [...new Set([...oldTasks.keys(), ...tasks.keys()])].filter(id => {
    const a = oldTasks.get(id), b = tasks.get(id);
    return !a || !b || a.done !== b.done || a.name !== b.name || a.priority !== b.priority ||
      a.notes !== b.notes || a.due !== b.due;
  });
  const completing = before?.status !== 'Completed' && next.status === 'Completed';
  if (!changedLines && !edits.length && !completing) return;
  const onlyTask = !changedLines && !completing && edits.length === 1 ? edits[0] : undefined;
  const current = (await read(db, [parent], onlyTask)).get(parent)!;
  const remote = new Map(current.tasks.map(t => [t.id, t]));
  if (completing && current.tasks.some(row => !tasks.has(row.id)))
    conflict();
  for (const id of edits) {
    ensureActive(active);
    const previous = oldTasks.get(id);
    const task = tasks.get(id);
    const row = remote.get(id);
    if (row && task && sameTask(row, task)) continue;
    if (!row && !task) continue;
    if (row ? !previous || !sameTask(row, previous) : previous) conflict();
    const table = db.from('tasks');
    try {
      if (!row && task) {
        await checked(table.insert({ id, project_id: parent, ...taskFields(task) }).select('id').maybeSingle());
      } else if (row) {
        await checked((task ? table.update(taskFields(task)) : table.delete())
          .eq('project_id', parent).eq('id', id).eq('updated_at', row.updated_at).select('id').maybeSingle());
      }
    } catch (error) {
      // A connection may drop after the database commits a checkbox change.
      // Only publish the change if an independent read confirms the result.
      ensureActive(active);
      const result = await db.from('tasks').select('*').eq('project_id', parent).eq('id', id).maybeSingle();
      if (result.error || (task ? !result.data || !sameTask(result.data, task) : result.data)) throw error;
    }
  }
  if (!changedLines) return;
  // Park moved rows first to satisfy UNIQUE(project_id, position), including
  // swaps. Only accept the original, parked or intended version on retry.
  const table = db.from('project_milestones');
  const remaining = new Map(lines.map(m => [m.id, m]));
  const revisions = new Map(current.milestones.map(row => [row.id, row.updated_at]));
  // Check the entire list before moving any rows. A concurrent edit must
  // not leave half the list parked or rewrite another device's new rows.
  for (const row of current.milestones) {
    const old = oldLines.find(m => m.id === row.id);
    const desired = remaining.get(row.id);
    if (desired && sameLine(row, desired)) continue;
    if (!old || !(sameLine(row, old) ||
        (desired && row.position === 2147483647 - old.position && row.name === old.name))) conflict();
  }
  if (oldLines.some(m => remaining.has(m.id) && !revisions.has(m.id))) conflict();
  for (const row of current.milestones) {
    const old = oldLines.find(m => m.id === row.id);
    const desired = remaining.get(row.id);
    if (desired && sameLine(row, desired)) {
      remaining.delete(row.id);
      continue;
    }
    ensureActive(active);
    if (!old) conflict();
    const park = 2147483647 - old.position;
    if (row.position === park && row.name === old.name && desired) continue;
    if (!sameLine(row, old)) conflict();
    if (desired && desired.position === row.position) continue;
    const saved = await checked<{ updated_at: string }>((desired ? table.update({ position: park }) : table.delete())
      .eq('project_id', parent).eq('id', row.id).eq('updated_at', row.updated_at).select('updated_at').maybeSingle());
    revisions.set(row.id, saved.updated_at);
  }
  for (const m of remaining.values()) {
    ensureActive(active);
    const old = oldLines.find(v => v.id === m.id);
    if (!old) {
      await checked(table.insert({ ...m, project_id: parent }).select('id').maybeSingle());
    } else {
      await checked(table.update({ name: m.name, position: m.position }).eq('id', m.id)
        .eq('project_id', parent).eq('updated_at', revisions.get(m.id)!)
        .select('id').maybeSingle());
    }
  }
}
