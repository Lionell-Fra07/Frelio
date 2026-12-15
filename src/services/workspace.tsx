import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Activity, Profile, Records, Workspace } from '@/types/workspace';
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
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [attempt, retry] = useState(0);
  const [notice, setNotice] = useState({ value: '', seq: 0 });
  const queue = useRef(Promise.resolve());
  const currentUserId = useRef<string | null | undefined>(undefined);
  const loadedUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const previousUserId = currentUserId.current;
    if (previousUserId === userId && ready) return;
    currentUserId.current = userId;
    loadedUserId.current = undefined;
    setReady(false);
    setLoadError(false);
    setSaveError(false);
    let active = true;
    void Promise.resolve().then(() => {
      if (active) update(hydrateWorkspace(initialWorkspace(), user));
    });
    if (previousUserId && previousUserId !== userId) {
      const previousKey = keyFor(previousUserId);
      queue.current = queue.current.then(() => AsyncStorage.removeItem(previousKey));
    }
    if (!userId) {
      void Promise.resolve().then(() => {
        if (!active) return;
        setReady(true);
      });
      return () => {
        active = false;
      };
    }
    const key = keyFor(userId);
    AsyncStorage.getItem(key)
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
        loadedUserId.current = userId;
        setLoadError(false);
        setReady(true);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, ready, user, userId]);
  useEffect(() => {
    if (!ready || !userId || loadedUserId.current !== userId) return;
    let latest = true;
    const key = keyFor(userId);
    queue.current = queue.current.then(async () => {
      try {
        if (currentUserId.current !== userId) return;
        await AsyncStorage.setItem(key, JSON.stringify(state));
        if (latest) setSaveError(false);
      } catch {
        if (latest) setSaveError(true);
      }
    });
    return () => {
      latest = false;
    };
  }, [state, ready, attempt, userId]);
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
  const saveProfile = (value: Profile) =>
    update((s) => ({ ...s, [s.mode === 'demo' ? 'demoProfile' : 'profile']: value }));
  return (
    <Store.Provider
      value={{
        state,
        records: state[state.mode],
        profile: state.mode === 'demo' ? state.demoProfile : state.profile,
        ready,
        loadError,
        saveError,
        update,
        change,
        saveProfile,
        notice: notice.value,
        notify,
        retry: () => retry((n) => n + 1),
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
