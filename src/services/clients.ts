import { uuid } from 'expo';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.generated';
import type { Client, Records, Workspace } from '../types/workspace';

type Db = SupabaseClient<Database>;
const columns = 'id,name,company,email,phone,address,notes';
const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
export class LocalClientConflict extends Error {}

// Existing projects and invoice snapshots keep their local IDs. Only the database
// boundary translates legacy base-36 IDs, deterministically within one workspace.
export function databaseId(workspace: string, id: string) {
  return uuidPattern.test(id) ? id.toLowerCase() : uuid.v5('client:' + id, workspace);
}

function fields({ name, company, email, phone, address, notes }: Client) {
  return { name, company, email, phone, address, notes };
}

export async function loadClients(db: Db, userId: string, cache: Workspace) {
  // profiles_workspace_owner_fk binds (workspace_id, id) to (id, owner_id).
  const { data: profile, error } = await db.from('profiles').select('*').eq('id', userId).single();
  if (error) throw error;
  const workspace = profile.workspace_id;
  if (cache.clientWorkspaceId && cache.clientWorkspaceId !== workspace) throw new LocalClientConflict();
  const aliases = new Map<string, Client>();
  const rows = cache.personal.clients.map(client => {
    if (!client || typeof client.id !== 'string' || !client.id.trim() ||
        Object.values(fields(client)).some(value => typeof value !== 'string') ||
        !client.name.trim() || client.name.trim().length > 200) throw new LocalClientConflict();
    const id = databaseId(workspace, client.id);
    if (aliases.has(id)) throw new LocalClientConflict();
    aliases.set(id, client);
    return { ...fields(client), id, workspace_id: workspace };
  });

  // Only import the authenticated user's pre-sync personal partition. Retrying
  // after an interrupted import cannot overwrite edits or create another row.
  if (!cache.clientWorkspaceId && rows.length) {
    const { error } = await db.from('clients').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
  }
  const clients: Client[] = [];
  let cursor: string | undefined;
  for (;;) {
    let query = db.from('clients').select(columns).eq('workspace_id', workspace).order('id').limit(250);
    if (cursor) query = query.gt('id', cursor);
    const { data, error } = await query;
    if (error) throw error;
    if (!data.length) break;
    for (const row of data) {
      const local = aliases.get(row.id);
      if (!cache.clientWorkspaceId && local && JSON.stringify(fields(local)) !== JSON.stringify(fields(row))) {
        // A previously occupied ID with different data is not a safe match.
        throw new LocalClientConflict();
      }
      clients.push({ ...row, id: local?.id ?? row.id });
      aliases.delete(row.id);
    }
    cursor = data[data.length - 1].id;
    if (data.length < 250) break;
  }
  if (!cache.clientWorkspaceId && aliases.size) throw new LocalClientConflict();
  return { workspace, clients, remoteProfile: profile };
}

export async function writeClient(db: Db, workspace: string, client: Client, action: 'create' | 'edit' | 'delete', previous?: Client) {
  const id = databaseId(workspace, client.id);
  const table = db.from('clients');
  let revision = '';
  if(action !== 'create'){
    const current=await table.select('*').eq('workspace_id',workspace).eq('id',id).maybeSingle();
    if(current.error)throw current.error;
    if(!current.data && action==='delete')return client;
    if(action==='edit' && current.data && JSON.stringify(fields(current.data))===JSON.stringify(fields(client)))return client;
    if(!previous || !current.data || JSON.stringify(fields(previous))!==JSON.stringify(fields(current.data)))throw new LocalClientConflict();
    revision=current.data.updated_at;
  }
  const result = action === 'create'
    ? await table.insert({ ...fields(client), id, workspace_id: workspace }).select(columns).single()
    : await (action === 'delete' ? table.delete() : table.update(fields(client)))
        .eq('workspace_id', workspace).eq('id', id).eq('updated_at',revision).select(columns).single();
  if (result.error) {
    if (action === 'delete' && result.error.code === 'PGRST116') {
      // A previous attempt may have deleted the row before the device save failed.
      const owner = await db.from('profiles').select('workspace_id').eq('workspace_id', workspace).single();
      if (!owner.error) {
        const check = await table.select('id').eq('workspace_id', workspace).eq('id', id).maybeSingle();
        if (!check.error && !check.data) return client;
      }
    }
    if(result.error.code==='PGRST116')throw new LocalClientConflict();
    // A timeout can hide a committed insert. Confirm that the retry matches it.
    if (action !== 'create' || result.error.code !== '23505') throw result.error;
    const { data, error } = await table.select(columns).eq('workspace_id', workspace).eq('id', id).single();
    if (error || JSON.stringify(fields(data)) !== JSON.stringify(fields(client))) throw result.error;
    return client;
  }
  return { ...result.data, id: client.id };
}

// Mirror SET NULL and keep the billing snapshot for archived clients.
export function replaceClients(records: Records, clients: Client[]): Records {
  const remaining = new Set(clients.map(c => c.id));
  const removed = new Map(records.clients.filter(c => !remaining.has(c.id)).map(c => [c.id, c]));
  if (!removed.size) return { ...records, clients };
  return {
    ...records, clients,
    projects: records.projects.map(p => removed.has(p.clientId) ? { ...p, clientId: '' } : p),
    invoices: records.invoices.map(i => {
      const archived = removed.get(i.clientId);
      return archived ? { ...i, clientId: '', billingClient: { ...(i.billingClient ?? archived), id: '' } } : i;
    }),
  };
}
