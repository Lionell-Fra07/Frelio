import { ensureActive, hydrateChildren, projectId, ProjectConflict, writeChildren } from './project-children';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.generated';
import { currencies, priorities, statuses, type Client, type Project, type Records, type Workspace } from '../types/workspace';
import { databaseId } from './clients';
import { validDate } from './ledger';

export { ProjectConflict, prepareChildren } from './project-children';

type Db = SupabaseClient<Database>;
type Row = Database['public']['Tables']['projects']['Row'];
export type ProjectAction = 'create' | 'edit' | 'delete' | 'task' | 'status';
function fields(p: Project, clients: Map<string, string>) {
  const client = clients.get(p.clientId);
  if (p.clientId !== '' && !client)
    throw new ProjectConflict('The client for “' + p.name + '” is missing. Choose another client or explicitly select No client.', p.id);
  if (!validDate(p.start))
    throw new ProjectConflict('Choose a valid start date for “' + p.name + '” to continue.', p.id);
  if (!p.name?.trim() || p.name.trim().length > 200 || (p.due && (!validDate(p.due) || p.due < p.start)) ||
      !Number.isFinite(p.budget) || p.budget < 0 || !statuses.includes(p.status) ||
      !priorities.includes(p.priority) || !currencies.includes(p.currency))
    throw new ProjectConflict('Check the project name, dates, budget and options before retrying.', p.id);
  return {
    name: p.name, description: p.description, client_id: client ?? null,
    start_date: p.start, due_date: p.due || null, budget: p.budget,
    currency: p.currency, priority: p.priority, status: p.status, notes: p.notes,
  };
}

function matches(row: Row, values: ReturnType<typeof fields>) {
  return (Object.keys(values) as (keyof typeof values)[]).every(key => row[key] === values[key]);
}

function clientIds(workspace: string, clients: Client[]) {
  return new Map(clients.map(c => [c.id, databaseId(workspace, c.id)]));
}

export async function loadProjects(db: Db, workspace: string, cache: Workspace, active = () => true) {
  if ((cache.childWorkspaceId && cache.childWorkspaceId !== workspace) ||
      cache.clientWorkspaceId !== workspace || (cache.projectWorkspaceId && cache.projectWorkspaceId !== workspace))
    throw new ProjectConflict('Workspace mismatch. Sign back into the original account before retrying.');
  const ids = clientIds(workspace, cache.personal.clients);
  const aliases = new Map([...ids].map(([local, remote]) => [remote, local]));
  const local = new Map<string, Project>();
  const imports = new Map<string, ReturnType<typeof fields>>();
  let issue: ProjectConflict | undefined;
  for (const p of cache.personal.projects) {
    if (!p?.id?.trim() || local.has(projectId(workspace, p.id)))
      throw new ProjectConflict('Duplicate or missing project ID. Keep the device copy and resolve the duplicate before retrying.');
    const id = projectId(workspace, p.id);
    local.set(id, p);
    if (!cache.projectWorkspaceId) {
      try {
        imports.set(id, fields(p, ids));
      } catch (error) {
        if (!(error instanceof ProjectConflict)) throw error;
        issue ??= error;
      }
    }
  }
  // The insert is repeatable even if the app stopped before recording the import.
  // Never merge into an occupied UUID. Compare returned rows before replacing the cache.
  if (imports.size) {
    const rows = [...imports].map(([id, values]) => ({ ...values, id, workspace_id: workspace }));
    const { error } = await db.from('projects').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
  }
  const projects: Project[] = [];
  let resume: Project | undefined;
  let cursor: string | undefined;
  for (;;) {
    let query = db.from('projects').select('*').eq('workspace_id', workspace).order('id').limit(250);
    if (cursor) query = query.gt('id', cursor);
    const { data, error } = await query;
    if (error) throw error;
    if (!data.length) break;
    for (const row of data) {
      const expected = imports.get(row.id);
      if (expected && !matches(row, expected))
        throw new ProjectConflict('“' + expected.name + '” differs from the cloud record. Both copies were kept. Review the cloud record before retrying.');
      imports.delete(row.id);
      const clientId = row.client_id ? aliases.get(row.client_id) : '';
      if (clientId === undefined) throw new ProjectConflict('The client list changed. Reload clients and projects.');
      if (!statuses.includes(row.status as Project['status']) || !priorities.includes(row.priority as Project['priority']) ||
          !currencies.includes(row.currency as Project['currency']))
        throw new ProjectConflict('A cloud project uses unsupported options. Review its currency, status and priority.');
      const pending = cache.pendingProject;
      let previous = local.get(row.id);
      if (pending && projectId(workspace, pending.id) === row.id &&
          (!pending.clientId || ids.has(pending.clientId)) && matches(row, fields(pending, ids))) {
        previous = pending;
        if (cache.childWorkspaceId && pending.milestoneRows) resume = pending;
      }
      projects.push({
        id: previous?.id ?? row.id, name: row.name, clientId, description: row.description,
        start: row.start_date, due: row.due_date ?? '', budget: row.budget,
        status: row.status as Project['status'], currency: row.currency as Project['currency'],
        priority: row.priority as Project['priority'], notes: row.notes,
        tasks: previous?.tasks ?? [], milestones: previous?.milestones ?? [],
      });
    }
    cursor = data[data.length - 1].id;
    if (data.length < 250) break;
  }
  if (issue) throw issue;
  if (imports.size) throw new ProjectConflict('An imported project could not be verified. The device copy was kept. Retry the import.');
  // Phase 6 pending edits only carried local children. Phase 7 keeps a
  // write plan for interrupted multi-row updates, tied to the saved parent.
  ensureActive(active);
  if (resume) {
    const parent = projectId(workspace, resume.id);
    await writeChildren(db, parent, local.get(parent), resume, active);
  }
  return hydrateChildren(db, workspace, cache, projects, active);
}

export async function writeProject(db: Db, workspace: string, records: Records, project: Project, action: ProjectAction, active = () => true) {
  ensureActive(active);
  await writeParent(db, workspace, records, project, action, active);
  ensureActive(active);
  if (action !== 'delete')
    await writeChildren(db, projectId(workspace, project.id), records.projects.find(p => p.id === project.id), project, active);
}

async function writeParent(db: Db, workspace: string, records: Records, project: Project, action: ProjectAction, active: () => boolean) {
  const ids = clientIds(workspace, records.clients);
  const id = projectId(workspace, project.id);
  const values = fields(project, ids);
  const table = db.from('projects');
  const before = records.projects.find(p => p.id === project.id);
  if (action !== 'create' && !before) throw new ProjectConflict('The project is missing. Reload projects.');
  if (action === 'create') {
    const { error } = await table.insert({ ...values, id, workspace_id: workspace }).select('id').single();
    if (!error) return;
    if (error.code !== '23505') throw error;
  } else if (before) {
    // Compare locally, then guard the write with the database timestamp. This
    // keeps free text (especially project notes) out of request URLs.
    const current = await table.select('*').eq('workspace_id', workspace).eq('id', id).maybeSingle();
    ensureActive(active);
    if (current.error) throw current.error;
    if (action === 'delete' ? !current.data : current.data && matches(current.data, values)) return;
    if (!current.data || !matches(current.data, fields(before, ids)))
      throw new ProjectConflict('This project changed elsewhere. Reopen the workspace before saving again.');
    const { data, error } = await (action === 'delete' ? table.delete() : table.update(values))
      .eq('workspace_id', workspace).eq('id', id).eq('updated_at', current.data.updated_at)
      .select('id').maybeSingle();
    if (error) throw error;
    if (data) return;
  }
  // A retry after a lost response is successful only if the intended state is already present.
  const { data, error } = await table.select('*').eq('workspace_id', workspace).eq('id', id).maybeSingle();
  if (error) throw error;
  if (action === 'delete' ? !data : data && matches(data, values)) return;
  throw new ProjectConflict('This project changed elsewhere. Reopen the workspace before saving again.');
}

export function replaceProjects(records: Records, projects: Project[]): Records {
  const keep = new Set(projects.map(p => p.id));
  const removed = new Set(records.projects.filter(p => !keep.has(p.id)).map(p => p.id));
  if (!removed.size) return { ...records, projects };
  return {
    ...records, projects,
    invoices: records.invoices.map(i => removed.has(i.projectId) ? { ...i, projectId: '' } : i),
    expenses: records.expenses.map(e => removed.has(e.projectId) ? { ...e, projectId: '' } : e),
  };
}
