import type { Direct, Report } from '../../supabase/functions/_shared/report';
import { uuid } from 'expo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AssistantError, createAIService, type History, type Message, type Turn } from './ai';

type Panel = 'report' | 'chat' | 'history' | 'options' | 'rename' | 'delete' | 'plans';
type Busy = 'loading' | 'thinking' | 'saving' | 'older' | null;
type Attempt = { text: string; source?: string; request: string };
type Failure = { message: string; edit?: boolean; retry: () => void };

export function useAssistant(user: string, workspace: string) {
  const service = useMemo(() => createAIService(user, workspace), [user, workspace]);
  const active = useRef<AbortController | null>(null);
  const [reload, setReload] = useState(0);
  const [report, setReport] = useState<Report>();
  const [data, setData] = useState<History>();
  const [id, setId] = useState<string>();
  const [panel, setPanel] = useState<Panel>('chat');
  const [busy, setBusy] = useState<Busy>('loading');
  const [failure, setFailure] = useState<Failure>();
  const [pending, setPending] = useState<Attempt>();
  const [draft, setDraft] = useState('');
  const [privateWelcome, setPrivateWelcome] = useState(false);
  const [notice, setNotice] = useState('');

  const remaining = data ? Math.max(0, data.usage.limit - data.usage.used) : 0;
  const allowed = !!data?.usage.enabled && remaining > 0;
  const show = useCallback((next: Panel) => {
    if (active.current) return;
    setFailure(undefined);
    setPending(undefined);
    setNotice('');
    setPanel(next);
  }, []);

  function install(result: History, thread?: string) {
    setData(result);
    setId(thread);
    setPanel('chat');
    setDraft('');
    setPending(undefined);
  }

  async function run(kind: Busy, work: (signal: AbortSignal) => Promise<void>, retry: () => void) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(kind);
    setNotice('');
    setFailure(undefined);
    try {
      await work(signal);
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof AssistantError && e.code === 'entitlement') {
        setPending(undefined);
        setPanel('plans');
        setNotice(e.message);
      } else if (
        e instanceof AssistantError &&
        ['ambiguous', 'clarify', 'invalid_range', 'unsupported'].includes(e.code)
      ) {
        setPending(undefined);
        setFailure({ message: e.message, retry: dismiss, edit: true });
      } else if (e instanceof AssistantError && ['month_limit', 'disabled'].includes(e.code)) {
        setData(
          (prev) =>
            prev && {
              ...prev,
              usage: {
                ...prev.usage,
                ...(e.code === 'month_limit' ? { used: prev.usage.limit } : { enabled: false }),
              },
            },
        );
        setPending(undefined);
        setPanel('plans');
      } else {
        setFailure({
          message: e instanceof AssistantError ? e.message : 'Could not reach the local assistant.',
          retry,
        });
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(null);
      }
    }
  }

  function open(thread?: string) {
    void run(
      'loading',
      async (signal) => {
        const result = await service.history(signal, thread);
        if (!signal.aborted) install(result, thread);
      },
      () => open(thread),
    );
  }

  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    service
      .history(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setFailure({
            message: error instanceof AssistantError ? error.message : 'Could not load your workspace.',
            retry: () => {
              setBusy('loading');
              setFailure(undefined);
              setReload((n) => n + 1);
            },
          });
      })
      .finally(() => {
        if (active.current === controller) {
          active.current = null;
          setBusy(null);
        }
      });
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [service, reload]);

  function briefing(tool: Direct) {
    void run(
      'loading',
      async (signal) => {
        const result = await service.briefing(tool, signal);
        if (!signal.aborted) {
          setReport(result);
          setPanel('report');
        }
      },
      () => briefing(tool),
    );
  }

  function refreshUsage() {
    void run(
      'saving',
      async (signal) => {
        const { usage, activity, plans } = await service.history(signal);
        if (!signal.aborted) setData((prev) => prev && { ...prev, usage, activity, plans });
      },
      refreshUsage,
    );
  }

  function older() {
    if (!data?.hasOlder || !data.messages[0]?.id || !id) return;
    void run(
      'older',
      async (signal) => {
        const page = await service.history(signal, id, { before: data.messages[0].id });
        if (!signal.aborted) setData({ ...page, messages: [...page.messages, ...data.messages] });
      },
      older,
    );
  }

  function append(turn: Turn, keepDraft: boolean) {
    const meta = { provider: turn.provider, request_id: turn.requestId, created_at: turn.createdAt };
    const pair: Message[] = [
      { ...meta, role: 'user', content: turn.prompt },
      { ...meta, role: 'assistant', content: turn.answer, snapshot: turn.snapshot },
    ];
    setData(
      (prev) =>
        prev && {
          ...prev,
          messages: [...prev.messages, ...pair],
          title: prev.title ?? turn.prompt.slice(0, 100),
          usage: { ...prev.usage, ...turn.usage },
        },
    );
    setId(turn.conversationId);
    setPending(undefined);
    if (!keepDraft) setDraft('');
  }

  function attempt(job: Attempt, retry = false) {
    if (active.current || !allowed) return;
    let current = job;
    setPending(job);
    void run(
      'thinking',
      async (signal) => {
        if (retry) {
          // A lost response may have committed. Only a known failed attempt can get a fresh ID.
          const receipt = await service.receipt(job.request, signal);
          if (signal.aborted) return;
          if (receipt.state === 'succeeded' && receipt.conversationId) {
            const result = await service.history(signal, receipt.conversationId);
            if (!signal.aborted) install(result, receipt.conversationId);
            return;
          }
          if (receipt.state === 'deleted') throw new AssistantError('not_found');
          if (receipt.state === 'pending') throw new AssistantError('conflict');
          if (receipt.state === 'failed') current = { ...job, request: uuid.v4() };
        }
        const turn =
          job.source && id
            ? await service.regenerate(id, job.source, signal, current.request)
            : await service.send(job.text, signal, id, current.request);
        if (!signal.aborted) append(turn, !!job.source || job.text !== draft.trim());
      },
      () => attempt(current, true),
    );
  }

  function send(text = draft, source?: string) {
    if (text.trim() && !active.current) attempt({ text: text.trim(), source, request: uuid.v4() });
  }

  function manage(title?: string) {
    if (!id) return;
    void run(
      'saving',
      async (signal) => {
        if (title !== undefined) {
          await service.rename(id, title, signal);
          if (signal.aborted) return;
          setData((prev) => prev && { ...prev, title: title.trim() });
          setPanel('chat');
          setNotice('Conversation renamed');
        } else {
          await service.remove(id, signal);
          if (signal.aborted) return;
          setData(undefined);
          setId(undefined);
          setDraft('');
          setPending(undefined);
          setPanel('chat');
          const fresh = await service.history(signal);
          if (!signal.aborted) {
            install(fresh);
            setNotice('Conversation deleted');
          }
        }
      },
      () => (title === undefined ? open() : manage(title)),
    );
  }

  function dismiss() {
    setPending(undefined);
    setFailure(undefined);
  }

  return {
    workspaceBeta: service.workspaceBeta,
    service,
    report,
    briefing,
    data,
    id,
    panel,
    show,
    busy,
    failure,
    dismiss,
    pending,
    draft,
    setDraft,
    open,
    send,
    older,
    manage,
    refreshUsage,
    privateWelcome,
    setPrivateWelcome,
    notice,
    setNotice,
    allowed,
    remaining,
  };
}
export type AssistantState = ReturnType<typeof useAssistant>;
