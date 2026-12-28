import { direct, type Report } from '../_shared/report.ts';
import { execute } from './intelligence/registry.ts';
import { intent } from './intelligence/intent.ts';
import { ToolError } from './intelligence/data.ts';
import { snapshotOf, type Snapshot } from '../_shared/assistant.ts';
import { MockAIProvider, topicFor, type AIProvider } from './providers.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (body: object, status = 200) => Response.json(body, { status, headers });
const fail = (error: string, status: number) => reply({ error }, status);
const errors: Record<string, number> = {
  invalid: 400,
  entitlement: 403,
  ambiguous: 422,
  clarify: 422,
  invalid_range: 422,
  incomplete: 503,
  too_large: 413,
  not_found: 404,
  disabled: 403,
  conflict: 409,
  rate_limit: 429,
  month_limit: 429,
  failed: 504,
};
const isId = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

interface Config {
  url: string;
  anon: string;
  service: string;
  workspaceBeta?: boolean;
}

export function assistantConfig(env: (key: string) => string | undefined): Config | null {
  const url = env('SUPABASE_URL');
  if (url !== 'https://glrvpyvyiprhsfyhuhzh.supabase.co') return localConfig(env);
  const anon = env('SUPABASE_ANON_KEY');
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!anon || !service || !env('DENO_DEPLOYMENT_ID') || env('FRELIO_AI_DISABLED') === 'true' ||
      !['mock', 'workspace'].includes(env('FRELIO_AI_PROVIDER') ?? 'workspace')) return null;
  return { url, anon, service, workspaceBeta: true };
}

const questions = new Set([
  'which tasks are overdue', 'how much is outstanding on invoices', "what's due in the next 7 days",
  'how much revenue came in this month', 'what have i spent this month', 'how are my projects progressing',
  'help me plan my week', 'client revenue', 'revenue by client', 'which clients contributed the most revenue',
  'outstanding invoices', 'unpaid invoices', 'upcoming deadlines', 'project deadlines', 'upcoming project deadlines',
  'monthly revenue', 'monthly expenses', 'expenses', 'revenue', 'overdue tasks', 'project progress',
  'task priorities', 'what should i prioritise', 'what should i prioritize', 'order my tasks',
]);

export function localConfig(env: (key: string) => string | undefined): Config | null {
  const url = env('SUPABASE_URL');
  const anon = env('SUPABASE_ANON_KEY');
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  // No remote provider selection in Phase 01, even if keys exist.
  if (
    !url ||
    !anon ||
    !service ||
    env('FRELIO_AI_DISABLED') === 'true' ||
    env('DENO_DEPLOYMENT_ID') ||
    !['', 'local'].includes(env('SB_REGION') ?? '') ||
    !['http://kong:8000', 'http://supabase_kong_Frelio:8000', 'http://127.0.0.1:54321'].includes(url) ||
    (env('FRELIO_AI_PROVIDER') ?? 'mock') !== 'mock'
  )
    return null;
  return { url, anon, service };
}

async function parse(request: Request, signal: AbortSignal) {
  const reader = request.body?.getReader();
  if (!reader || !/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) return null;
  signal.addEventListener(
    'abort',
    () => {
      void reader.cancel();
    },
    { once: true },
  );
  const buffer = new Uint8Array(16384);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > buffer.length) {
      void reader.cancel();
      return null;
    }
    buffer.set(value, size);
    size += value.length;
  }
  const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)));
  if (!body || !isId(body.workspaceId) || (body.conversationId != null && !isId(body.conversationId)))
    return null;
  const keys = ['action', 'workspaceId', 'conversationId'];
  const valid = (s: unknown, max: number): s is string =>
    typeof s === 'string' &&
    s.length <= max &&
    !/[\ud800-\udfff]/u.test(s) &&
    !/[^\t\n\r\x20-\uffff]/.test(s);
  switch (body.action) {
    case 'brief':
      keys.push('tool');
      if (!direct.includes(body.tool) || body.conversationId) return null;
      break;
    case 'send':
      keys.push('requestId', 'message');
      if (!isId(body.requestId) || !valid(body.message, 2000) || !body.message.trim()) return null;
      body.message = body.message.trim();
      break;
    case 'regenerate':
      keys.push('requestId', 'sourceId');
      if (!body.conversationId || !isId(body.sourceId) || !isId(body.requestId)) return null;
      break;
    case 'history':
      keys.push('query', 'offset', 'before');
      if (body.query !== undefined && !valid(body.query, 100)) return null;
      if (
        body.offset !== undefined &&
        (!Number.isInteger(body.offset) || body.offset < 0 || body.offset > 1000000)
      )
        return null;
      if (
        body.before !== undefined &&
        (!body.conversationId || typeof body.before !== 'string' || !/^[1-9]\d{0,17}$/.test(body.before))
      )
        return null;
      break;
    case 'receipt':
      keys.push('requestId');
      if (!isId(body.requestId)) return null;
      break;
    case 'rename':
      keys.push('title');
      if (
        !body.conversationId ||
        !valid(body.title, 100) ||
        !body.title.trim() ||
        /[\r\n]/.test(body.title)
      )
        return null;
      break;
    case 'delete':
      if (!body.conversationId) return null;
      break;
    default:
      return null;
  }
  return Object.keys(body).every((k) => keys.includes(k)) ? body : null;
}

class Timeout extends Error {}

async function bounded<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Timeout());
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([run(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function createHandler(
  config: Config | null,
  adapter: AIProvider = new MockAIProvider(),
  transport: typeof fetch = fetch,
  providerMs = 8000,
) {
  // Bound direct reads separately from the durable monthly and burst counters for chat.
  const provider = config?.workspaceBeta ? new MockAIProvider() : adapter;
  const reports = new Map<string, { since: number; count: number }>();
  function acceptRead(id: string) {
    const now = Date.now();
    const bucket = reports.get(id);
    if (bucket && now - bucket.since < 60000) return ++bucket.count <= 30;
    if (reports.size >= 1024) {
      for (const [key, value] of reports) if (now - value.since >= 60000) reports.delete(key);
      if (reports.size >= 1024) return false;
    }
    reports.set(id, { since: now, count: 1 });
    return true;
  }
  return async (request: Request) => {
    if (request.method === 'OPTIONS') return new Response(null, { headers });
    if (request.method !== 'POST') return fail('method', 405);
    if (!config) return fail('unavailable', 503);
    const auth = request.headers.get('authorization');
    if (!auth || !/^Bearer [^\s]+$/i.test(auth)) return fail('unauthorized', 401);
    const input = await bounded(4000, (signal) => parse(request, signal)).catch(() => null);
    if (!input) return fail('invalid', 400);

    // Only history runs under the caller's JWT. All other RPCs require a server credential.
    const rpc = (
      name:
        'ai_intel' | 'ai_threads' | 'ai_manage' | 'ai_overview' | 'ai_begin' | 'ai_complete' | 'ai_finish',
      args: object,
    ) =>
      bounded(4000, async (signal) => {
        const userScope = name === 'ai_threads';
        const res = await transport(config.url + '/rest/v1/rpc/' + name, {
          method: 'POST',
          signal,
          redirect: 'error',
          headers: {
            'Content-Type': 'application/json',
            apikey: userScope ? config.anon : config.service,
            Authorization: userScope ? auth : 'Bearer ' + config.service,
          },
          body: JSON.stringify(args),
        });
        if (!res.ok) throw new Error('Database unavailable');
        return res.json();
      });
    try {
      const user = await bounded(4000, async (signal) => {
        const res = await transport(config.url + '/auth/v1/user', {
          headers: { apikey: config.anon, Authorization: auth },
          signal,
          redirect: 'error',
        });
        if (res.status >= 500) throw new Error('Auth unavailable');
        return res.ok ? res.json() : null;
      });
      if (!isId(user?.id) || user.is_anonymous) return fail('unauthorized', 401);
      if (config.workspaceBeta) {
        if (!user.email_confirmed_at || !user.email) return fail('unauthorized', 401);
        if (input.action === 'send' &&
            !questions.has(input.message.toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ').replace(/[?.]$/, '')))
          return fail('unsupported', 422);
      }
      const scope = { p_workspace: input.workspaceId, p_conversation: input.conversationId ?? null };
      const owner = { p_workspace: input.workspaceId, p_user: user.id };
      if (input.action === 'brief') {
        if (!acceptRead(user.id)) return fail('rate_limit', 429);
        const report = await execute({ tool: input.tool, args: {} }, (tool) =>
          rpc('ai_intel', {
            ...owner,
            p_tool: tool,
            p_conversation: null,
            p_source: null,
            p_request: null,
          }),
        );
        return reply(report);
      }
      if (input.action === 'history' || input.action === 'receipt') {
        const history = await rpc('ai_threads', {
          ...scope,
          p_query: input.query?.trim() ?? '',
          p_offset: input.offset ?? 0,
          p_before: input.before ?? null,
          p_request: input.requestId ?? null,
        });
        if (history.error) return fail(history.error, errors[history.error] ?? 503);
        if (input.action === 'receipt') return reply(history);
        const overview = await rpc('ai_overview', owner);
        if (overview.error) return fail(overview.error, errors[overview.error] ?? 503);
        return reply({ ...history, ...overview });
      }
      if (input.action === 'rename' || input.action === 'delete') {
        const result = await rpc('ai_manage', {
          ...scope,
          ...owner,
          p_action: input.action,
          p_title: input.title?.trim() ?? null,
        });
        return result.error ? fail(result.error, errors[result.error] ?? 503) : reply(result);
      }
      const turn = { ...owner, p_request: input.requestId };
      const requested = intent(input.message ?? '');
      const reserved = await rpc('ai_begin', {
        ...scope,
        ...turn,
        p_provider: provider.name,
        p_topic: requested ? 'report' : topicFor(input.message ?? ''),
        p_source: input.sourceId ?? null,
      });
      if (reserved.error) return fail(reserved.error, errors[reserved.error] ?? 503);
      let answer: string;
      let snapshot: Snapshot | Report;
      const prompt: string = reserved.original ?? input.message;
      try {
        if (config.workspaceBeta && reserved.topic === 'general') {
          await rpc('ai_finish', { ...turn, p_prompt: null, p_answer: null });
          return fail('unsupported', 422);
        }
        if (reserved.topic === 'report') {
          snapshot = await execute(
            { tool: requested ?? 'resume', prompt, regenerate: !!input.sourceId },
            (tool) =>
              rpc('ai_intel', { ...scope, ...turn, p_source: input.sourceId ?? null, p_tool: tool }),
          );
          // No raw dataset or previous messages cross the provider boundary.
          const verified = snapshot;
          answer = (
            await bounded(providerMs, (signal) =>
              provider.respond(
                {
                  prompt,
                  topic: 'general',
                  facts: { asOf: verified.asOf, rows: [] },
                  report: structuredClone({
                    title: verified.title,
                    period: verified.period,
                    note: verified.note,
                    rows: verified.rows.map(({ title, detail, money, percent, comparison, insight }) => ({
                      title,
                      detail,
                      money,
                      percent,
                      comparison,
                      insight,
                    })),
                  }),
                },
                signal,
              ),
            )
          ).trim();
        } else {
          const codes = prompt.toUpperCase().match(/\b(USD|ZAR|EUR|GBP|AUD|CAD)\b/g);
          snapshot = snapshotOf({
            ...reserved.facts,
            topic: reserved.topic,
            currency: codes?.length === 1 ? codes[0] : undefined,
          });
          const facts = snapshot;
          const context = reserved.context
            .slice(0, 3)
            .map(({ prompt, topic }: { prompt: string; topic: string }) => ({ prompt, topic }));
          answer = (
            await bounded(providerMs, (signal) =>
              provider.respond(
                {
                  topic: facts.topic,
                  prompt,
                  facts: structuredClone(facts),
                  context,
                },
                signal,
              ),
            )
          ).trim();
        }
        if (!answer || answer.length > 6000 || answer.includes('\0')) throw new Error('Invalid answer');
      } catch (error) {
        await rpc('ai_finish', { ...turn, p_prompt: null, p_answer: null }).catch(() => undefined);
        if (error instanceof ToolError && Object.hasOwn(errors, error.message))
          return fail(error.message, errors[error.message]);
        return error instanceof Timeout ? fail('timeout', 504) : fail('provider_failure', 502);
      }
      const result = await rpc('ai_complete', {
        ...turn,
        p_prompt: prompt,
        p_answer: answer,
        p_snapshot: snapshot,
      });
      if (result.error) return fail(result.error, errors[result.error] ?? 503);
      return reply({
        conversationId: result.conversationId,
        requestId: input.requestId,
        provider: provider.name,
        answer,
        snapshot,
        prompt,
        createdAt: result.createdAt,
        usage: reserved.usage,
      });
    } catch (error) {
      if (error instanceof ToolError && Object.hasOwn(errors, error.message))
        return fail(error.message, errors[error.message]);
      return error instanceof Timeout ? fail('timeout', 504) : fail('unavailable', 503);
    }
  };
}
