import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Activity, Client, Profile, Project, Records, Workspace } from '@/types/workspace';
import { supabase } from '@/config/supabase';
import { loadClients, LocalClientConflict, replaceClients, writeClient } from './clients';
import { loadProjects, ProjectConflict, replaceProjects, writeProject, type ProjectAction } from './projects';
import { id } from './ledger';
import { blankProfile, initialWorkspace } from './workspace-defaults';
import { useAuth } from './auth';

const keyFor = (userId: string) => `frelio.workspace.v1.${userId}`;
type Edit = (current: Workspace) => Workspace;
type Context = {
  state: Workspace;
  records: Records;
  profile: Profile;
  ready: boolean;
  loadError: boolean;
  saveError: boolean;
  projectsLoading: boolean;
  projectsError: string;
  conflictId?: string;
  retryProjects: () => void;
  mutateProject: (project: Project, action: ProjectAction) => Promise<string | null>;
  clientsLoading: boolean;
  clientsError: string;
  retryClients: () => void;
  mutateClient: (client: Client, action: 'create' | 'edit' | 'delete') => Promise<string | null>;
  update: (edit: Edit) => void;
  change: (edit: (current: Records) => Records, kind: Activity['kind'], title: string) => void;
  saveProfile: (profile: Profile) => void;
  notice: string;
  notify: (value: string) => void;
  retry: () => void;
};
const Store = createContext<Context | null>(null);
function profileFromAuth(user: { email?: string; user_metadata?: Record<string, unknown> } | null): Profile {
  const metadata = user?.user_metadata ?? {};
  const name = [metadata.full_name, metadata.name, metadata.display_name].find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );
  return { ...blankProfile, name: name?.trim() ?? '', email: user?.email ?? '' };
}
function hydrateWorkspace(workspace: Workspace, user: { email?: string; user_metadata?: Record<string, unknown> } | null) {
  const authProfile = profileFromAuth(user);
  const profile =
    workspace.profile.email.endsWith('.example')
      ? { ...workspace.profile, name: authProfile.name, email: authProfile.email }
      : {
          ...workspace.profile,
          name: workspace.profile.name || authProfile.name,
          email: workspace.profile.email || authProfile.email,
        };
  return { ...workspace, profile };
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [state, update] = useState(() => initialWorkspace());
  const [owner, setOwner] = useState<string | null>();
  const ready = owner === userId;
  const [clientAttempt, retryClients] = useState(0);
  const [sync, setSync] = useState<{ owner: string; attempt: number; error: string }>();
  const current = sync?.owner === userId && sync?.attempt === clientAttempt;
  const clientsLoading = state.mode === 'personal' && (!ready || !current);
  const clientsError = state.mode === 'personal' && current ? sync.error : '';
  const [projectSync, setProjectSync] = useState<{ owner: string; attempt: number; error: string; conflictId?: string }>();
  const projectsLoading = state.mode === 'personal' && !clientsError &&
    (clientsLoading || projectSync?.owner !== userId || projectSync?.attempt !== clientAttempt);
  const projectsError = state.mode === 'personal' && !projectsLoading ? clientsError || projectSync?.error || '' : '';
  const scope = useRef({ active: false, saving: false });
  useLayoutEffect(() => {
    const request = { active: true, saving: false };
    scope.current = request;
    return () => { request.active = false; };
  }, [userId, state.mode]);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [attempt, retry] = useState(0);
  const [saveAttempt, retrySave] = useState(0);
  const [notice, setNotice] = useState({ value: '', seq: 0 });
  const queue = useRef(Promise.resolve());
  const latestState = useRef(state);
  useLayoutEffect(() => { latestState.current = state; }, [state]);
  // Serialize checkpoints with normal device saves. Rebase if unrelated local
  // records changed while storage was writing. Never publish an uncommitted edit.
  async function checkpoint(ownerId: string, edit: Edit, active: () => boolean) {
    while (active()) {
      const before = latestState.current;
      const next = edit(before);
      const save = queue.current.then(() => AsyncStorage.setItem(keyFor(ownerId), JSON.stringify(next)));
      queue.current = save.catch(() => {});
      await save;
      if (!active()) return;
      if (before !== latestState.current) continue;
      latestState.current = next;
      update(next);
      return;
    }
  }
  const currentUser = useEffectEvent(() => user);
  useEffect(() => {
    const user = currentUser();
    let active = true;
    // Never remove another account's partition on sign-out or switch.
    if (!userId) {
      void Promise.resolve().then(() => {
        if (!active) return;
        update(initialWorkspace());
        setSync(undefined);
        setProjectSync(undefined);
        setOwner(null);
      });
      return () => {
        active = false;
      };
    }
    const key = keyFor(userId);
    queue.current.then(() => AsyncStorage.getItem(key))
      .then((raw) => {
        if (!active) return;
        let next = hydrateWorkspace(initialWorkspace(), user);
        if (raw) {
          const saved = JSON.parse(raw) as Workspace;
          if (
            saved.version !== 1 ||
            !saved.demo ||
            !saved.personal ||
            !saved.preferences ||
            !saved.profile ||
            !saved.demoProfile ||
            !['demo', 'personal'].includes(saved.mode)
          )
            throw Error('Invalid workspace');
          for (const records of [saved.demo, saved.personal]) {
            if (
              ![
                records.clients,
                records.projects,
                records.invoices,
                records.expenses,
                records.activity,
              ].every(Array.isArray)
            )
              throw Error('Invalid records');
          }
          next = hydrateWorkspace(saved, user);
        }
        update(next);
        setSync(undefined);
        setProjectSync(undefined);
        setOwner(userId);
        setLoadError(false);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, userId]);

  const cachedWorkspace = useEffectEvent(() => state);
  useEffect(() => {
    if (!userId || !ready) return;
    let active = true;
    const cache = cachedWorkspace();
    async function load() {
      if (!supabase || !userId) throw Error('Client workspace unavailable');
      const { clients, workspace } = await loadClients(supabase, userId, cache);
      if (!active) return;
      update(s => {
        const personal = replaceClients(s.personal, clients);
        // Prior to import, missing clients are conflicts, not confirmed deletions.
        if (!s.projectWorkspaceId) personal.projects = s.personal.projects;
        return { ...s, clientWorkspaceId: workspace, personal };
      });
      setSync({ owner: userId, attempt: clientAttempt, error: '' });
    }
    void load().catch(error => {
      if (!active) return;
      setSync({ owner: userId, attempt: clientAttempt, error: error instanceof LocalClientConflict
        ? 'Some local clients could not be matched safely. Your device records have been retained.'
        : 'Could not load your workspace clients. Check your connection and retry.' });
    });
    return () => { active = false; };
  }, [clientAttempt, ready, userId]);

  const personalMode = state.mode === 'personal';
  useEffect(() => {
    if (!personalMode || !userId || !ready || !current || clientsError || !projectsLoading) return;
    let active = true;
    const cache = cachedWorkspace();
    const workspace = cache.clientWorkspaceId;
    async function load() {
      if (!supabase || !userId || !workspace) throw Error('Project workspace unavailable');
      const projects = await loadProjects(supabase, workspace, cache);
      if (!active) return;
      // Persist the import marker BEFORE allowing deletes. Missing rows on later
      // launches are deletions and must never trigger another legacy upload.
      await checkpoint(userId, s => ({
        ...s, projectWorkspaceId: workspace, pendingProject: undefined,
        personal: replaceProjects(s.personal, projects),
      }), () => active);
      if (active) setProjectSync({ owner: userId, attempt: clientAttempt, error: '' });
    }
    void load().catch(error => {
      if (!active) return;
      const conflict = error instanceof ProjectConflict;
      setProjectSync({ owner: userId, attempt: clientAttempt, conflictId: conflict ? error.localId : undefined,
        error: conflict ? error.message : 'Could not sync projects. Check your connection and device storage, then retry.' });
    });
    return () => { active = false; };
  }, [personalMode, clientAttempt, ready, userId, current, clientsError, projectsLoading]);
  useEffect(() => {
    if (!ready || !userId) return;
    let latest = true;
    const key = keyFor(userId);
    queue.current = queue.current.then(async () => {
      try {
        await AsyncStorage.setItem(key, JSON.stringify(state));
        if (latest) setSaveError(false);
      } catch {
        if (latest) setSaveError(true);
      }
    });
    return () => {
      latest = false;
    };
  }, [state, ready, saveAttempt, userId]);
  useEffect(() => {
    if (!notice.value) return;
    const t = setTimeout(() => setNotice((n) => ({ ...n, value: '' })), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  const notify = (value: string) => setNotice((n) => ({ value, seq: n.seq + 1 }));
  const change: Context['change'] = (edit, kind, title) => {
    const activity: Activity = { id: id(), at: Date.now(), kind, title };
    update((s) => {
      const records = edit(s[s.mode]);
      return {
        ...s,
        [s.mode]: { ...records, activity: [activity, ...records.activity].slice(0, 150) },
      };
    });
    notify(title);
  };
  const mutateClient: Context['mutateClient'] = async (client, action) => {
    const request = scope.current;
    if (!ready || !userId || clientsLoading || clientsError || request.saving) return 'Please wait and retry.';
    if (action === 'delete' && projectsLoading) return 'Wait for projects to load before deleting this client.';
    request.saving = true;
    let deleted = false;
    try {
      let saved = client;
      if (state.mode === 'personal') {
        if (!supabase || !state.clientWorkspaceId) return 'Reload your workspace and retry.';
        saved = await writeClient(supabase, state.clientWorkspaceId, client, action);
        deleted = action === 'delete';
      }
      if (!request.active) return 'The workspace changed.';
      if (action === 'delete') {
        const title = 'Client deleted. Projects unassigned and invoice details retained.';
        const activity: Activity = { id: id(), at: Date.now(), kind: 'client', title };
        const mode = state.mode;
        await checkpoint(userId, s => {
          const r = s[mode];
          const next = replaceClients(r, r.clients.filter(c => c.id !== client.id));
          return { ...s, [mode]: { ...next, activity: [activity, ...r.activity].slice(0, 150) } };
        }, () => request.active);
        if (!request.active) return 'The workspace changed.';
        notify(title);
      } else {
        change(r => ({ ...r, clients: upsert(r.clients, saved) }), 'client',
          action === 'create' ? 'Client added' : 'Client updated');
      }
      return null;
    } catch {
      if (deleted) return 'Client deleted in the cloud. Free device storage and retry to finish unlinking local records.';
      return action === 'delete' ? 'Could not delete this client. Check your connection and retry.'
        : 'Could not save this client. Check your connection and retry.';
    } finally {
      request.saving = false;
    }
  };
  const mutateProject: Context['mutateProject'] = async (project, action) => {
    const request = scope.current;
    if (!ready || !userId || projectsLoading || request.saving) return 'Please wait and retry.';
    const correcting = !!projectsError && projectSync?.conflictId === project.id && action === 'edit';
    if (projectsError && !correcting) return projectsError;
    const mode = state.mode;
    const workspace = state.projectWorkspaceId;
    const active = () => request.active;
    request.saving = true;
    let cloudSaved = false;
    try {
      const localTask = action === 'task' && state[mode].projects.find(p => p.id === project.id)?.status === project.status;
      if (mode === 'personal' && !correcting && !localTask) {
        if (!workspace || !supabase) return 'Reload your workspace and retry.';
        // Stage device-only fields so a crash after a cloud commit can recover
        // tasks and milestones by matching the persisted project on next load.
        if (action !== 'delete') {
          await checkpoint(userId, s => ({ ...s, pendingProject: project }), active);
          if (!active()) return 'The workspace changed.';
        }
        await writeProject(supabase, workspace, state.personal, project, action);
        cloudSaved = true;
      }
      const title = action === 'delete' ? 'Project deleted' : action === 'create' ? 'Project created'
        : action === 'status' ? 'Project marked ' + project.status.toLowerCase()
        : action === 'task' ? 'Task saved' : 'Project updated';
      const activity: Activity = { id: id(), at: Date.now(), kind: action === 'task' ? 'task' : 'project', title };
      await checkpoint(userId, s => {
        const records = s[mode];
        const projects = action === 'delete' ? records.projects.filter(p => p.id !== project.id)
          : upsert(records.projects, project);
        return {
          ...s, pendingProject: mode === 'personal' ? undefined : s.pendingProject,
          [mode]: { ...replaceProjects(records, projects), activity: [activity, ...records.activity].slice(0, 150) },
        };
      }, active);
      if (!active()) return 'The workspace changed.';
      if (correcting) retryClients(n => n + 1);
      notify(correcting ? 'Device copy updated. Retrying import.' : title);
      return null;
    } catch (error) {
      if (error instanceof ProjectConflict) return error.message;
      if (cloudSaved) return 'Cloud saved, but local changes are pending. Free device storage and retry.';
      return 'Could not save the project. Check your connection and device storage, then retry.';
    } finally {
      request.saving = false;
    }
  };
  const saveProfile = (value: Profile) =>
    update((s) => ({ ...s, [s.mode === 'demo' ? 'demoProfile' : 'profile']: value }));
  const visible = ready ? state : initialWorkspace();
  return (
    <Store.Provider
      value={{
        state: visible,
        records: visible[visible.mode],
        projectsLoading,
        projectsError,
        conflictId: projectSync?.conflictId,
        retryProjects: () => retryClients(n => n + 1),
        mutateProject,
        clientsLoading,
        clientsError,
        mutateClient,
        retryClients: () => retryClients(n => n + 1),
        profile: visible.mode === 'demo' ? visible.demoProfile : visible.profile,
        ready,
        loadError,
        saveError,
        update,
        change,
        saveProfile,
        notice: notice.value,
        notify,
        retry: () => ready ? retrySave(n => n + 1) : retry(n => n + 1),
      }}
    >
      {children}
    </Store.Provider>
  );
}
export function useWorkspace() {
  const context = useContext(Store);
  if (!context) throw Error('A workspace provider is required.');
  return context;
}
export function upsert<T extends { id: string }>(list: T[], item: T) {
  return list.some((v) => v.id === item.id)
    ? list.map((v) => (v.id === item.id ? item : v))
    : [item, ...list];
}
