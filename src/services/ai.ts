import type { Direct, Report } from '../../supabase/functions/_shared/report';
import type { Snapshot, Topic } from '../../supabase/functions/_shared/assistant';
import { uuid } from 'expo';
import { supabase } from '@/config/supabase';

export type { Snapshot, Topic };
function localBackend() {
  try {
    const url = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
    return (
      url.protocol === 'http:' &&
      url.port === '54321' &&
      /^(localhost|127\.0\.0\.1|(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+)$/.test(
        url.hostname,
      )
    );
  } catch {
    return false;
  }
}

export const workspaceBeta = process.env.EXPO_PUBLIC_APP_ENV === 'preview' &&
  process.env.EXPO_PUBLIC_SUPABASE_URL === 'https://glrvpyvyiprhsfyhuhzh.supabase.co' &&
  process.env.EXPO_PUBLIC_WORKSPACE_ASSISTANT === 'beta';
export const assistantEnabled = workspaceBeta || (typeof __DEV__ !== 'undefined' && __DEV__ &&
  process.env.EXPO_PUBLIC_DISABLE_ASSISTANT !== 'true' && localBackend());

export interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}
export interface Message {
  id?: string;
  request_id: string;
  snapshot?: Snapshot | Report | null;
  role: 'user' | 'assistant';
  provider: 'mock' | 'openai';
  content: string;
  created_at: string;
}
export type Plan = 'free' | 'pro' | 'premium';
export interface History {
  conversations: Conversation[];
  title: string | null;
  messages: Message[];
  hasMore: boolean;
  hasOlder: boolean;
  usage: { tier: Plan; used: number; limit: number; resetAt: string; enabled: boolean };
  plans: Record<Plan, number>;
  activity: Record<Exclude<Topic, 'general'>, number>;
}
export interface HistoryPage {
  query?: string;
  offset?: number;
  before?: string;
}
interface Receipt {
  state: 'unknown' | 'pending' | 'failed' | 'succeeded' | 'deleted';
  conversationId?: string;
}
export interface Turn {
  conversationId: string;
  requestId: string;
  provider: Message['provider'];
  answer: string;
  prompt: string;
  snapshot: Snapshot | Report;
  createdAt: string;
  usage: { tier: Plan; used: number; limit: number };
}

const reasons: Record<string, string> = {
  unsupported: 'Use a listed workspace question like “Outstanding invoices” or “Monthly revenue”. General chat and editing are unavailable.',
  unauthorized: 'Sign in again to use the assistant.',
  entitlement: 'This report needs a different plan. No request was used.',
  invalid_range: 'Use two dates in YYYY-MM-DD format up to today, no more than 366 days apart.',
  incomplete: 'The records could not be verified. Try again after syncing.',
  too_large: 'This workspace exceeds the current report size limit. No partial totals were shown.',
  ambiguous: 'More than one record matches. Please give the exact name in quotes or use a distinct name.',
  clarify: 'Please specify the topic, or give the exact client or project name in quotes.',
  invalid: 'Enter a question of up to 2,000 characters.',
  not_found: 'This conversation or workspace is unavailable.',
  conflict: 'This request was already sent or a reply is pending. Check recent conversations.',
  disabled: 'Assistant access is disabled for this account.',
  rate_limit: 'Too many requests. Try again in a minute.',
  month_limit: 'This account has reached its monthly assistant limit.',
  timeout: 'The assistant timed out. Check recent conversations before resending.',
  provider_failure: 'The assistant could not answer. Try again.',
  unavailable: 'Could not reach the assistant. Check your connection and recent conversations.',
};

export class AssistantError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(Object.hasOwn(reasons, code) ? reasons[code] : reasons.unavailable);
    this.code = code;
  }
}

export function createAIService(userId: string, workspaceId: string) {
  const db = supabase;
  const currentSession = async (signal: AbortSignal) => {
    const session = (await db?.auth.getSession())?.data.session;
    if (!session || session.user.id !== userId || signal.aborted) throw new AssistantError('unauthorized');
    return session;
  };

  async function invoke<T>(body: Record<string, string | number | undefined>, signal: AbortSignal) {
    if (!assistantEnabled || !db || !workspaceId || !userId) throw new AssistantError('unavailable');
    const session = await currentSession(signal);
    // Pin the caller to this account even if Supabase changes sessions during the request.
    const { data, error } = await db.functions.invoke<T>('assistant', {
      body: { ...body, workspaceId },
      headers: { Authorization: 'Bearer ' + session.access_token },
      timeout: 25000,
      signal,
    });
    await currentSession(signal);
    if (error || !data) {
      const response = error?.context;
      const code = await response
        ?.json?.()
        .then((v: { error?: string }) => v.error)
        .catch(() => null);
      const reason = response?.status === 401 ? 'unauthorized' : code;
      throw new AssistantError(reason ?? 'unavailable');
    }
    return data;
  }

  return {
    workspaceBeta,
    history: (signal: AbortSignal, conversationId?: string, page: HistoryPage = {}) =>
      invoke<History>({ action: 'history', conversationId, ...page }, signal),
    briefing: (tool: Direct, signal: AbortSignal) => invoke<Report>({ action: 'brief', tool }, signal),
    receipt: (requestId: string, signal: AbortSignal) =>
      invoke<Receipt>({ action: 'receipt', requestId }, signal),
    rename: (conversationId: string, title: string, signal: AbortSignal) =>
      invoke<{ ok: true }>({ action: 'rename', conversationId, title: title.trim() }, signal),
    remove: (conversationId: string, signal: AbortSignal) =>
      invoke<{ ok: true }>({ action: 'delete', conversationId }, signal),
    regenerate: (
      conversationId: string,
      sourceId: string,
      signal: AbortSignal,
      requestId: string = uuid.v4(),
    ) => invoke<Turn>({ action: 'regenerate', conversationId, sourceId, requestId }, signal),
    send: (
      message: string,
      signal: AbortSignal,
      conversationId?: string,
      requestId: string = uuid.v4(),
    ) => {
      if (!message.trim() || message.length > 2000) throw new AssistantError('invalid');
      return invoke<Turn>({ action: 'send', conversationId, message: message.trim(), requestId }, signal);
    },
  };
}
