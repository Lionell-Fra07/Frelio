import { ExpenseConflict, loadExpenses, writeExpense } from './expenses';
import { parseWorkspace } from './workspace-cache';
import { seal, unseal, forgetWorkspaceKey, browserWorkspace } from './protected-storage';
import DeviceStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { currencies } from '@/types/workspace';
import type { Activity, Client, Expense, Invoice, Profile, Project, Records, Workspace } from '@/types/workspace';
import { supabase } from '@/config/supabase';
import { loadClients, LocalClientConflict, replaceClients, writeClient } from './clients';
import { prepareChildren, loadProjects, ProjectConflict, replaceProjects, writeProject, type ProjectAction } from './projects';
import { InvoiceConflict, loadInvoices, writeInvoice } from './invoices';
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
  eraseLocal: (ownerId:string)=>Promise<void>;
  loadError: boolean;
  recoverCache: () => Promise<string | null>;
  saveError: boolean;
  expensesLoading: boolean;
  expensesError: string;
  retryExpenseImport: () => void;
  mutateExpense: (expense: Expense, action: 'create' | 'edit' | 'delete') => Promise<string | null>;
  invoicesLoading: boolean;
  invoicesError: string;
  retryInvoiceImport: () => void;
  mutateInvoice: (invoice: Invoice, action: 'create' | 'edit' | 'delete') => Promise<string | null>;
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
  saveProfile: (profile: Profile, section?: string) => Promise<string | null>;
  finishIntroduction: (mode: Workspace['mode'], details?: Profile) => Promise<string | null>;
  notice: string;
  noticeId: number;
  noticeKind: NoticeKind;
  refreshWorkspace: () => void;
  notify: (value: string, kind?: NoticeKind) => void;
  retry: () => void;
};
type NoticeKind = 'info' | 'saved' | 'completed' | 'paid' | 'task' | 'deleted';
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
  const AsyncStorage = useMemo(() => Platform?.OS === 'web' && userId ? browserWorkspace() : DeviceStorage, [userId]);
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
  const reviewRequest = useRef<string | null>(null);
  const [invoiceSync, setInvoiceSync] = useState<{ owner: string; attempt: number; error: string }>();
  const invoicesLoading = state.mode === 'personal' && !projectsError &&
    (projectsLoading || invoiceSync?.owner !== userId || invoiceSync?.attempt !== clientAttempt);
  const invoicesError = state.mode === 'personal' && !invoicesLoading ? projectsError || invoiceSync?.error || '' : '';
  const expenseReviewRequest = useRef<string | null>(null);
  const [expenseSync, setExpenseSync] = useState<{ owner: string; attempt: number; error: string }>();
  const expensesLoading = state.mode === 'personal' && !projectsError &&
    (projectsLoading || expenseSync?.owner !== userId || expenseSync?.attempt !== clientAttempt);
  const expensesError = state.mode === 'personal' && !expensesLoading ? projectsError || expenseSync?.error || '' : '';
  const scope = useRef({ active: false, saving: false });
  useLayoutEffect(() => {
    const request = { active: true, saving: false };
    scope.current = request;
    return () => { request.active = false; };
  }, [userId, state.mode]);
  const [failedOwner, setFailedOwner] = useState<string>();
  const loadError = !!userId && failedOwner === userId && !ready;
  const lastQueued = useRef(new Map<string,object>());
  const [,refreshDate] = useState(0);
  useEffect(()=>{
    if(!userId) return;
    let timeout: ReturnType<typeof setTimeout>;
    const schedule=()=>{
      const remaining=86400000-((Date.now()+7200000)%86400000);
      timeout=setTimeout(()=>{refreshDate(n=>n+1);schedule()},remaining+100);
    };
    schedule();
    return ()=>clearTimeout(timeout);
  },[userId]);
  const [saveError, setSaveError] = useState(false);
  const [attempt, retry] = useState(0);
  const [saveAttempt, retrySave] = useState(0);
  const [notice, setNotice] = useState({ value: '', seq: 0, kind: 'info' as NoticeKind });
  const erased = useRef(new Set<string>());
  const queue = useRef(Promise.resolve());
  const latestState = useRef(state);
  useLayoutEffect(() => { latestState.current = state; }, [state]);
  // Serialize checkpoints with normal device saves. Rebase if unrelated local
  // records changed while storage was writing. Never publish an uncommitted edit.
  const checkpoint = useCallback(async (ownerId: string, edit: Edit, active: () => boolean) => {
    while (active()) {
      const before = latestState.current;
      const next = edit(before);
      const save = queue.current.then(async () => {
        const slot = keyFor(ownerId);
        if (!erased.current.has(ownerId)) await AsyncStorage.setItem(slot, await seal(slot, JSON.stringify(next)));
      });
      queue.current = save.catch(() => {});
      await save;
      if (!active()) return;
      if (before !== latestState.current) continue;
      latestState.current = next;
      update(next);
      return;
    }
  }, [AsyncStorage]);
  async function recoverCache() {
    if (!userId || !loadError) return 'Retry opening the account first.';
    const key=keyFor(userId), backup=key+'.recovery', request=scope.current;
    const task=queue.current.then(async()=>{
      if(!request.active || erased.current.has(userId)) throw Error();
      const original=await AsyncStorage.getItem(key);
      if(original==null)throw Error();
      // Never replace a previous recovery copy, even after an interrupted restore.
      const existing=await AsyncStorage.getItem(backup);
      if(existing==null) await AsyncStorage.setItem(backup,await seal(key,original,backup));
      const copy=await AsyncStorage.getItem(backup);
      if(copy==null||await unseal(key,copy,backup)!==original)throw Error();
      const fresh={...initialWorkspace(), recoveryCopy:true, useProfileCurrency:true,
        syncedSections:['profile','business','invoicing']};
      const sealed=await seal(key,JSON.stringify(fresh));
      if(await AsyncStorage.getItem(key)!==original||!request.active||erased.current.has(userId))throw Error();
      await AsyncStorage.setItem(key,sealed);
    });
    queue.current=task.catch(()=>{});
    try {
      await task;
      if(request.active)retry(n=>n+1);
      return null;
    } catch {
      return 'Could not verify a recovery copy. Free space, unlock the device or contact support. Keep the app installed.';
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
        setInvoiceSync(undefined);
        setExpenseSync(undefined);
        setOwner(null);
        setNotice(n => ({...n,value:''}));
      });
      return () => {
        active = false;
      };
    }
    const key = keyFor(userId);
    queue.current.then(() => AsyncStorage.getItem(key))
      .then(raw => raw == null ? null : unseal(key, raw))
      .then((raw) => {
        if (!active) return;
        let next = hydrateWorkspace(initialWorkspace(), user);
        // Existing installations may have a device-only currency. Keep it until
        // the user explicitly saves invoicing settings.
        next.useProfileCurrency = true;
        next.syncedSections = ['profile', 'business', 'invoicing'];
        if (raw !== null) next = hydrateWorkspace(parseWorkspace(raw), user);
        update(next);
        setSync(undefined);
        setProjectSync(undefined);
        setInvoiceSync(undefined);
        setExpenseSync(undefined);
        setOwner(userId);
        setFailedOwner(undefined);
        setSaveError(false);
      })
      .catch(() => {
        if (active) setFailedOwner(userId);
      });
    return () => {
      active = false;
    };
  }, [attempt, userId, AsyncStorage]);

  const profileRevision=useRef('');
  const cachedWorkspace = useEffectEvent(() => state);
  useEffect(() => {
    if (!userId || !ready) return;
    let active = true;
    const cache = cachedWorkspace();
    async function load() {
      if (!supabase || !userId) throw Error('Client workspace unavailable');
      const { clients, workspace, remoteProfile: row } = await loadClients(supabase, userId, cache);
      if (!active) return;
      profileRevision.current=row?.updated_at??'';
      update(s => {
        const personal = replaceClients(s.personal, clients);
        // Prior to import, missing clients are conflicts, not confirmed deletions.
        if (!s.invoiceWorkspaceId) personal.invoices = s.personal.invoices;
        if (!s.projectWorkspaceId) personal.projects = s.personal.projects;
        const profile = { ...s.profile };
        // Preserve legacy device-only preferences until their section is saved.
        if (row) {
          const sections = s.syncedSections ?? [];
          if (sections.includes('setup') || sections.includes('profile')) profile.name = row.name;
          if (sections.includes('profile')) {
            profile.email = row.email;
            profile.title = row.title;
          }
          if (sections.includes('business')) {
            profile.business = row.business;
            profile.businessEmail = row.business_email;
            profile.phone = row.phone;
            profile.address = row.address;
          }
          if (sections.includes('invoicing')) {
            profile.prefix = row.invoice_prefix;
            profile.invoiceNotes = row.invoice_notes;
            profile.terms = String(row.payment_terms_days);
          }
          if (s.useProfileCurrency)
            profile.currency = currencies.find(code => code === row.currency) ?? profile.currency;
        }
        return { ...s, clientWorkspaceId: workspace, personal, profile };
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
      const projects = await loadProjects(supabase, workspace, cache, () => active);
      if (!active) return;
      // Persist the import marker BEFORE allowing deletes. Missing rows on later
      // launches are deletions and must never trigger another legacy upload.
      await checkpoint(userId, s => ({
        ...s, projectWorkspaceId: workspace, childWorkspaceId: workspace, pendingProject: undefined,
        // Never erase an unresolved legacy invoice or expense reference during project hydration.
        personal: { ...replaceProjects(s.personal, projects), invoices: s.personal.invoices, expenses: s.personal.expenses },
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
  }, [personalMode, clientAttempt, ready, userId, current, clientsError, projectsLoading, checkpoint]);
  useEffect(() => {
    if (!personalMode || !ready || !userId || projectsLoading || projectsError || !invoicesLoading) return;
    const cache = cachedWorkspace();
    const workspace = cache.projectWorkspaceId;
    let active = true;
    async function load() {
      if (!supabase || !userId || !workspace) throw Error('Invoice workspace unavailable');
      const { invoices, review } = await loadInvoices(supabase, workspace, cache, () => active,
        reviewRequest.current === userId);
      if (!active) return;
      await checkpoint(userId, s => ({
        ...s, invoiceWorkspaceId: workspace, invoiceReview: review, personal: { ...s.personal, invoices },
      }), () => active);
      if (active) {
        reviewRequest.current = null;
        setInvoiceSync({ owner: userId, attempt: clientAttempt, error: '' });
      }
    }
    void load().catch(error => {
      if (!active) return;
      setInvoiceSync({ owner: userId, attempt: clientAttempt, error: error instanceof InvoiceConflict
        ? error.message + ' The device copy was retained.'
        : 'Could not sync invoices. Check your connection and device storage, then retry.' });
    });
    return () => { active = false; };
  }, [personalMode, ready, userId, clientAttempt, projectsLoading, projectsError, invoicesLoading, checkpoint]);
  useEffect(() => {
    if (!personalMode || !ready || !userId || projectsLoading || projectsError || !expensesLoading) return;
    const cache = cachedWorkspace();
    const workspace = cache.projectWorkspaceId;
    let active = true;
    async function load() {
      if (!supabase || !userId || !workspace) throw Error('Expense workspace unavailable');
      const { expenses, review } = await loadExpenses(supabase, workspace, cache, () => active,
        expenseReviewRequest.current === userId);
      if (!active) return;
      await checkpoint(userId, s => ({
        ...s, expenseWorkspaceId: workspace, expenseReview: review, personal: { ...s.personal, expenses },
      }), () => active);
      if (active) {
        expenseReviewRequest.current = null;
        setExpenseSync({ owner: userId, attempt: clientAttempt, error: '' });
      }
    }
    void load().catch(error => {
      if (!active) return;
      setExpenseSync({ owner: userId, attempt: clientAttempt, error: error instanceof ExpenseConflict
        ? error.message + ' The device copy was retained.'
        : 'Could not sync expenses. Check your connection and device storage, then retry.' });
    });
    return () => { active = false; };
  }, [personalMode, ready, userId, clientAttempt, projectsLoading, projectsError, expensesLoading, checkpoint]);
  useEffect(() => {
    if (!ready || !userId) return;
    let latest = true;
    const key = keyFor(userId);
    const token = {};
    lastQueued.current.set(key, token);
    queue.current = queue.current.then(async () => {
      if (lastQueued.current.get(key) !== token) return;
      lastQueued.current.delete(key);
      try {
        if (!erased.current.has(userId)) await AsyncStorage.setItem(key, await seal(key, JSON.stringify(state)));
        if (latest) setSaveError(false);
      } catch {
        if (latest) setSaveError(true);
      }
    });
    return () => {
      latest = false;
    };
  }, [state, ready, saveAttempt, userId, AsyncStorage]);
  useEffect(() => {
    if (!notice.value) return;
    const t = setTimeout(() => setNotice((n) => ({ ...n, value: '' })), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  const notify = (value: string, kind: NoticeKind = 'info') =>
    setNotice((n) => ({ value, kind, seq: n.seq + 1 }));
  const change: Context['change'] = (edit, kind, title) => {
    const activity: Activity = { id: id(), at: Date.now(), kind, title };
    update((s) => {
      const records = edit(s[s.mode]);
      return {
        ...s,
        [s.mode]: { ...records, activity: [activity, ...records.activity].slice(0, 150) },
      };
    });
    notify(title, 'saved');
  };
  const mutateExpense: Context['mutateExpense'] = async (expense, action) => {
    const request = scope.current;
    const mode = state.mode;
    if (!ready || !userId || expensesLoading || expensesError || request.saving || !request.active)
      return 'Please wait and retry.';
    request.saving = true;
    try {
      if (mode === 'personal') {
        if (!supabase || !state.expenseWorkspaceId) return 'Reload your workspace and retry.';
        await writeExpense(supabase, state.expenseWorkspaceId, state.personal, expense, action, () => request.active);
      }
      if (!request.active) return 'The workspace changed.';
      const title = action === 'delete' ? 'Expense deleted' : action === 'edit' ? 'Expense updated' : 'Expense added';
      const activity: Activity = { id: id(), at: Date.now(), kind: 'expense', title };
      const commit: Edit = s => {
        const records = s[mode];
        const expenses = action === 'delete' ? records.expenses.filter(e => e.id !== expense.id)
          : upsert(records.expenses, expense);
        return { ...s, [mode]: { ...records, expenses, activity: [activity, ...records.activity].slice(0, 150) } };
      };
      if (mode === 'demo') await checkpoint(userId, commit, () => request.active);
      else update(commit);
      if (!request.active) return 'The workspace changed.';
      notify(title, action === 'delete' ? 'deleted' : 'saved');
      return null;
    } catch (error) {
      return error instanceof ExpenseConflict ? error.message : 'Could not verify the expense. Please retry.';
    } finally {
      request.saving = false;
    }
  };
  const mutateInvoice: Context['mutateInvoice'] = async (invoice, action) => {
    const request = scope.current;
    if (!ready || !userId || invoicesLoading || invoicesError || request.saving) return 'Please wait and retry.';
    request.saving = true;
    try {
      if (state.mode === 'personal') {
        if (!supabase || !state.invoiceWorkspaceId) return 'Reload your workspace and retry.';
        await writeInvoice(supabase, state.invoiceWorkspaceId, state.personal, invoice, action, () => request.active);
      }
      if (!request.active) return 'The workspace changed.';
      const before = state[state.mode].invoices.find(v => v.id === invoice.id);
      const title = action === 'delete' ? 'Invoice deleted' : before?.status === invoice.status ? 'Invoice updated'
        : invoice.status === 'Draft' ? 'Invoice draft saved' : invoice.number + ' marked as ' + invoice.status.toLowerCase();
      const mode = state.mode;
      const activity: Activity = { id: id(), at: Date.now(), kind: 'invoice', title };
      const commit: Edit = s => {
        const records = s[mode];
        const invoices = action === 'delete' ? records.invoices.filter(i => i.id !== invoice.id)
          : upsert(records.invoices, invoice);
        return { ...s, [mode]: { ...records, invoices, activity: [activity, ...records.activity].slice(0, 150) } };
      };
      // Personal writes have already been verified by the transaction.
      // The demo partition has only device storage, so wait for its checkpoint.
      if (mode === 'demo') await checkpoint(userId, commit, () => request.active);
      else update(commit);
      if (!request.active) return 'The workspace changed.';
      notify(title, action === 'delete' ? 'deleted'
        : invoice.status === 'Paid' && before?.status !== 'Paid' ? 'paid' : 'saved');
      return null;
    } catch (error) {
      if (!request.active) return 'The workspace changed.';
      if (state.mode === 'demo') return 'Could not save this invoice on the device. Free space and retry.';
      return error instanceof InvoiceConflict ? error.message : 'Could not verify the invoice. Check your connection and retry.';
    } finally {
      request.saving = false;
    }
  };
  const mutateClient: Context['mutateClient'] = async (client, action) => {
    const request = scope.current;
    if (action === 'delete' && invoicesLoading) return 'Wait for invoices to load before deleting this client.';
    if (!ready || !userId || clientsLoading || clientsError || request.saving) return 'Please wait and retry.';
    if (action === 'delete' && projectsLoading) return 'Wait for projects to load before deleting this client.';
    request.saving = true;
    let deleted = false;
    try {
      let saved = client;
      if (state.mode === 'personal') {
        if (!supabase || !state.clientWorkspaceId) return 'Reload your workspace and retry.';
        saved = await writeClient(supabase, state.clientWorkspaceId, client, action,state.personal.clients.find(c=>c.id===client.id));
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
        notify(title, 'deleted');
      } else {
        change(r => ({ ...r, clients: upsert(r.clients, saved) }), 'client',
          action === 'create' ? 'Client added' : 'Client updated');
      }
      return null;
    } catch(error) {
      if(error instanceof LocalClientConflict)return 'This client changed elsewhere. Refresh and review before saving.';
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
    if (action === 'delete' && invoicesLoading) return 'Wait for invoices to load before deleting this project.';
    if (action === 'delete' && (expensesLoading || expensesError)) return 'Sync expenses before deleting this project.';
    const correcting = !!projectsError && projectSync?.conflictId === project.id && action === 'edit';
    if (projectsError && !correcting) return projectsError;
    const mode = state.mode;
    const workspace = state.projectWorkspaceId;
    const active = () => request.active;
    request.saving = true;
    let cloudSaved = false;
    try {
      const before = state[mode].projects.find(p => p.id === project.id);
      if (mode === 'personal' && !correcting) {
        if (!workspace || !supabase) return 'Reload your workspace and retry.';
        // Keep generated milestone identities stable across lost responses.
        const pending = state.pendingProject;
        if (action !== 'delete') {
          const retry = pending?.id === project.id && pending.milestoneRows &&
            JSON.stringify(pending.milestones) === JSON.stringify(project.milestones);
          project = retry ? { ...project, milestoneRows: pending.milestoneRows } : prepareChildren(before, project);
        }
        if (action !== 'delete' && (action !== 'task' || before?.status !== project.status)) {
          await checkpoint(userId, s => ({ ...s, pendingProject: project }), active);
          if (!active()) return 'The workspace changed.';
        }
        await writeProject(supabase, workspace, state.personal, project, action, active);
        cloudSaved = true;
      }
      const title = action === 'delete' ? 'Project deleted' : action === 'create' ? 'Project created'
        : action === 'status' ? 'Project marked ' + project.status.toLowerCase()
        : action === 'task' ? (before && before.tasks.length > project.tasks.length ? 'Task deleted' : 'Task saved') : 'Project updated';
      const activity: Activity = { id: id(), at: Date.now(), kind: action === 'task' ? 'task' : 'project', title };
      const commit: Edit = s => {
        const records = s[mode];
        const projects = action === 'delete' ? records.projects.filter(p => p.id !== project.id)
          : upsert(records.projects, project);
        return {
          ...s, pendingProject: mode === 'personal' ? undefined : s.pendingProject,
          [mode]: { ...replaceProjects(records, projects), activity: [activity, ...records.activity].slice(0, 150) },
        };
      };
      // A confirmed task write is authoritative even when the device cache
      // is full. Publish it and use the provider's storage retry banner.
      if (action === 'task' && cloudSaved && active()) update(commit);
      else await checkpoint(userId, commit, active);
      if (!active()) return 'The workspace changed.';
      if (correcting) retryClients(n => n + 1);
      const completed = project.status === 'Completed' && before?.status !== 'Completed';
      const taskToggle = action === 'task' && before?.tasks.length === project.tasks.length &&
        project.tasks.some((task, i) => task.done !== before.tasks[i]?.done);
      notify(correcting ? 'Device copy updated. Retrying import.' : title,
        action === 'delete' || (action === 'task' && before && before.tasks.length > project.tasks.length)
          ? 'deleted' : completed ? 'completed' : taskToggle ? 'task' : 'saved');
      return null;
    } catch (error) {
      if (!active()) return 'The workspace changed.';
      if (error instanceof ProjectConflict) return error.message;
      if (cloudSaved) return 'Cloud saved, but local changes are pending. Free device storage and retry.';
      return 'Could not save the project. Check your connection and device storage, then retry.';
    } finally {
      request.saving = false;
    }
  };
  const saveProfile: Context['saveProfile'] = async (value, section = 'invoicing') => {
    const request = scope.current;
    if (!ready || !userId || !request.active || request.saving) return 'Please wait and retry.';
    if (state.mode === 'demo' && section !== 'setup') {
      update(s => ({ ...s, demoProfile: value }));
      return null;
    }
    if (!supabase || !state.clientWorkspaceId || clientsLoading || clientsError)
      return 'Load your personal workspace before saving settings.';
    const fields = section === 'profile' ? { name: value.name.trim(), title: value.title, email: value.email }
      : section === 'business' ? { business: value.business, business_email: value.businessEmail,
        phone: value.phone, address: value.address }
      : section === 'setup' ? { name: value.name.trim(), currency: value.currency }
      : { currency: value.currency, invoice_prefix: value.prefix,
        invoice_notes: value.invoiceNotes, payment_terms_days: Number(value.terms) };
    request.saving = true;
    try {
      const { error,data } = await supabase.from('profiles').update(fields).eq('updated_at',profileRevision.current)
        .eq('id', userId).eq('workspace_id', state.clientWorkspaceId).select('updated_at').maybeSingle();
      if(error)throw error;
      if (!request.active) return 'The workspace changed.';
      if(!data)return 'Settings changed elsewhere. Refresh your workspace and review before saving.';
      profileRevision.current=data.updated_at;
      if (section === 'setup') return null;
      update(s => ({
        ...s, profile: { ...value, name: value.name.trim() },
        useProfileCurrency: 'currency' in fields || s.useProfileCurrency,
        syncedSections: [...new Set([...(s.syncedSections ?? []), section])],
      }));
      return null;
    } catch {
      return 'Could not save your settings. Check your connection and retry.';
    } finally {
      request.saving = false;
    }
  };
  const finishIntroduction: Context['finishIntroduction'] = async (mode, details) => {
    const request = scope.current;
    if (!ready || !userId || request.saving || !request.active) return 'Please wait and retry.';
    if (details) {
      const error = await saveProfile(details, 'setup');
      if (error) return error;
    }
    try {
      await checkpoint(userId, s => ({
        ...s, mode, onboarded: true, introduction: undefined,
        ...(details && { profile: details, useProfileCurrency: true,
          syncedSections: [...new Set([...(s.syncedSections ?? []), 'setup'])] }),
      }), () => request.active);
      if (!request.active) return 'The workspace changed.';
      return null;
    } catch {
      return 'Could not finish setup. Check your device storage and retry.';
    }
  };
  const visible = ready ? state : initialWorkspace();
  return (
    <Store.Provider
      value={{
        state: visible,
        records: visible[visible.mode],
        invoicesLoading,
        invoicesError,
        retryInvoiceImport: () => {
          if (scope.current.saving) return;
          reviewRequest.current = userId;
          retryClients(n => n + 1);
        },
        mutateInvoice,
        expensesLoading,
        expensesError,
        mutateExpense,
        retryExpenseImport: () => {
          if (scope.current.saving) return;
          expenseReviewRequest.current = userId;
          retryClients(n => n + 1);
        },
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
        recoverCache,
        saveError: ready && !!userId && saveError,
        eraseLocal: async ownerId=>{
          erased.current.add(ownerId);
          await queue.current;
          await AsyncStorage.multiRemove([keyFor(ownerId),keyFor(ownerId)+'.recovery']);
          await forgetWorkspaceKey(keyFor(ownerId));
        },
        update,
        change,
        saveProfile,
        finishIntroduction,
        notice: ready && userId ? notice.value : '',
        noticeKind: notice.kind,
        noticeId: notice.seq,
        refreshWorkspace: () => {
          if (personalMode && !scope.current.saving && !clientsLoading && !projectsLoading &&
              !invoicesLoading && !expensesLoading) retryClients(n => n + 1);
        },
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
