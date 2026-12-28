import type { Finding } from '../../../supabase/functions/_shared/report';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Switch, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Field } from '@/components/ui/fields';
import { Icon, Mark } from '@/components/ui/Icon';
import { Button, Card, Row, Section, T, Tap, layout } from '@/components/ui/primitives';
import { appear } from '@/components/ui/motion';
import { usePalette } from '@/hooks/use-theme';
import type { Conversation, History, Plan } from '@/services/ai';
import type { AssistantState } from '@/services/use-assistant';
import { topics, BusinessResponse } from './BusinessResponse';

type Props = { chat: AssistantState };
type Activity = keyof History['activity'];
const counts: Record<Activity, [string, string]> = {
  overdue: ['overdue task', 'overdue tasks'],
  outstanding: ['unpaid invoice', 'unpaid invoices'],
  deadlines: ['deadline in the next week', 'deadlines in the next week'],
  progress: ['project', 'projects'],
  expenses: ['expense this month', 'expenses this month'],
  revenue: ['invoice paid this month', 'invoices paid this month'],
};

export const stamp = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
export const resetDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

function ThreadRow({ item, chat }: Props & { item: Conversation }) {
  const p = usePalette();
  return (
    <Tap
      label={'Open ' + item.title}
      disabled={!!chat.busy}
      onPress={() => chat.open(item.id)}
      style={[layout.row, { minHeight: 58 }]}
    >
      <Icon name="chat" color={p.teal} size={19} />
      <View style={layout.flex}>
        <T variant="label" numberOfLines={1}>
          {item.title}
        </T>
        <T muted variant="small">
          {stamp(item.updated_at)}
        </T>
      </View>
      <Icon name="right" size={16} color={p.muted} />
    </Tap>
  );
}

export function Welcome({ chat, name }: Props & { name: string }) {
  const p = usePalette();
  const [more, setMore] = useState(false);
  const data = chat.data!;
  const [preview, setPreview] = useState<Finding>();
  const previewAllowed = !chat.privateWelcome && data.usage.enabled && data.usage.tier !== 'free';
  useEffect(() => {
    if (!previewAllowed) return;
    const controller = new AbortController();
    chat.service
      .briefing('get_business_insights', controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPreview(result.rows[0]);
      })
      .catch(() => {
        /* Keep the verified activity counts if the optional preview is unavailable. */
      });
    return () => controller.abort();
  }, [chat.service, previewAllowed]);
  const signal = previewAllowed ? preview : undefined;
  const first = name.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const keys = Object.keys(topics) as Activity[];
  const active = chat.privateWelcome ? [] : keys.filter((k) => data.activity[k] > 0);
  const focus = active[0];
  const other = [
    ...new Set([...active.slice(1), 'revenue' as const, 'deadlines' as const, ...keys]),
  ].filter((k) => k !== focus);
  const ask = (prompt: string) => (chat.allowed ? chat.send(prompt) : chat.show('plans'));
  const advanced = !chat.workspaceBeta || (data.usage.enabled && data.usage.tier !== 'free');
  const premium = !chat.workspaceBeta || (data.usage.enabled && data.usage.tier === 'premium');
  return (
    <Animated.View entering={appear} style={{ gap: 20, paddingTop: 12 }}>
      <View style={{ gap: 5 }}>
        <T variant="title" accessibilityRole="header">
          {greeting}
          {first && !chat.privateWelcome ? ', ' + first : ''}
        </T>
        <T muted>{chat.workspaceBeta ? 'Choose a listed question for a read-only report from synced records. No language model or general chat.' : 'What would you like to work on?'}</T>
      </View>
      <Tap
        card
        label={signal ? signal.title : focus ? topics[focus].prompt : 'Help me plan my week'}
        onPress={() =>
          signal
            ? chat.briefing('get_business_insights')
            : ask(focus ? topics[focus].prompt : 'Help me plan my week')
        }
        style={{ gap: 12, borderRadius: 24, padding: 19, backgroundColor: p.brand }}
      >
        <View style={[layout.row, { gap: 6 }]}>
          <Mark size={23} />
          <T variant="micro" color={p.mint}>
            {signal ? 'BUSINESS INSIGHT' : focus ? 'WORKSPACE SNAPSHOT' : 'START HERE'}
          </T>
        </View>
        <View style={layout.between}>
          <View style={[layout.flex, { gap: 5 }]}>
            <T variant="section" color="#FFFFFF">
              {signal
                ? signal.title
                : focus
                  ? data.activity[focus] + ' ' + counts[focus][data.activity[focus] === 1 ? 0 : 1]
                  : 'Plan my week'}
            </T>
            <T variant="small" color={p.mint}>
              {signal
                ? signal.detail
                : focus
                  ? 'Review synced records'
                  : 'Check this week’s scheduled work'}
            </T>
          </View>
          <View style={{ backgroundColor: p.mint, padding: 11, borderRadius: 24 }}>
            <Icon name="arrow" size={20} color={p.brand} />
          </View>
        </View>
      </Tap>
      <View style={{ gap: 6 }}>
        <View style={layout.wrap}>
          <Button
            secondary
            label="Daily briefing"
            icon="calendar"
            onPress={() => chat.briefing('get_daily_briefing')}
          />
          {advanced && <Button
            secondary
            label="Business insights"
            icon="chart"
            onPress={() => chat.briefing('get_business_insights')}
          />}
          {more && advanced && (
            <>
              <Button
                secondary
                label="Weekly briefing"
                onPress={() => chat.briefing('get_weekly_briefing')}
              />
              {premium && <Button
                secondary
                label="Monthly summary"
                onPress={() => chat.briefing('get_monthly_summary')}
              />}
            </>
          )}
        </View>
        <T muted variant="small">
          Briefing buttons use no chat requests. Availability depends on your plan.
        </T>
        <Section title="Ask Frelio" action={more ? 'Less' : 'All topics'} onPress={() => setMore(!more)} />
        {more && chat.workspaceBeta && advanced && (
          <View style={layout.wrap}>
            <Button secondary label="Client revenue · Pro+" onPress={() => ask('Client revenue')} />
            {premium && <Button secondary label="Task priorities · Premium" onPress={() => ask('Task priorities')} />}
          </View>
        )}
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {other.slice(0, more ? undefined : 3).map((key, i) => (
            <Tap
              key={key}
              label={topics[key].prompt}
              onPress={() => ask(topics[key].prompt)}
              style={[
                layout.row,
                { minHeight: 58, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: p.border },
              ]}
            >
              <Icon name={topics[key].icon} color={p.teal} size={19} />
              <T variant="label" style={layout.flex}>
                {topics[key].prompt}
              </T>
              <Icon name="out" size={16} color={p.muted} />
            </Tap>
          ))}
        </Card>
      </View>
      {!chat.privateWelcome && data.conversations.length > 0 && (
        <View>
          <Section title="Recent" action="History" onPress={() => chat.show('history')} />
          {data.conversations.slice(0, 3).map((item) => (
            <ThreadRow key={item.id} item={item} chat={chat} />
          ))}
        </View>
      )}
    </Animated.View>
  );
}

function Results({ chat, query }: Props & { query: string }) {
  const [page, setPage] = useState<{ items: Conversation[]; more: boolean }>();
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        chat.service
          .history(controller.signal, undefined, { query, offset })
          .then((result) => {
            if (controller.signal.aborted) return;
            setPage((prev) => ({
              items: [...(offset ? (prev?.items ?? []) : []), ...result.conversations],
              more: result.hasMore,
            }));
            setStatus('ready');
          })
          .catch(() => {
            if (!controller.signal.aborted) setStatus('failed');
          });
      },
      query ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, offset, attempt, chat.service]);
  return (
    <>
      {page?.items.map((item) => (
        <ThreadRow key={item.id} item={item} chat={chat} />
      ))}
      {status === 'loading' && <ActivityIndicator accessibilityLabel="Searching conversations" />}
      {status === 'failed' && (
        <Button
          secondary
          label="Retry history"
          onPress={() => {
            setStatus('loading');
            setAttempt((n) => n + 1);
          }}
        />
      )}
      {status === 'ready' && !page?.items.length && (
        <T muted>
          {query
            ? 'No matching conversations.'
            : 'Your conversations will appear here after your first question.'}
        </T>
      )}
      {status === 'ready' && page?.more && (
        <Button
          secondary
          label="Show more conversations"
          onPress={() => {
            setStatus('loading');
            setOffset(page.items.length);
          }}
        />
      )}
    </>
  );
}

function Plans({ chat }: Props) {
  const p = usePalette();
  const { usage, plans } = chat.data!;
  return (
    <>
      <T variant="section">
        {!usage.enabled
          ? 'Access is disabled'
          : chat.remaining
            ? chat.remaining + ' requests left'
            : 'Monthly limit reached'}
      </T>
      <T muted>
        {usage.used} of {usage.limit} used · Resets {resetDate(usage.resetAt)} at 00:00 UTC
      </T>
      <Card>
        <T variant="heading">Assistant access only</T>
        {(['free', 'pro', 'premium'] as Plan[]).map((tier) => (
          <View key={tier} style={layout.between}>
            <T variant="heading" color={tier === usage.tier ? p.teal : p.ink}>
              {tier[0].toUpperCase() + tier.slice(1)}
              {tier === usage.tier ? ' · Current' : ''}
            </T>
            <T>{plans[tier]} / month</T>
          </View>
        ))}
      </Card>
      <T muted>
        Daily briefings are included on Free. Pro adds insights, client revenue and weekly reports.
        Premium adds monthly summaries and task priorities.
      </T>
      <T muted>
        Each successful question or regeneration uses one request. Reading and managing conversations is free.
        Refresh usage to check for changes to temporary access.
      </T>
      <Button
        secondary
        icon="refresh"
        label="Refresh usage"
        onPress={chat.refreshUsage}
        disabled={!!chat.busy}
        loading={!!chat.busy}
      />
    </>
  );
}

export function Library({ chat }: Props) {
  const p = usePalette();
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState(chat.data?.title ?? '');
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16 }}>
      {chat.panel === 'report' && chat.report && <BusinessResponse snapshot={chat.report} />}
      {chat.panel === 'history' && (
        <>
          <Field
            label="Search conversations"
            value={query}
            placeholder="Titles and messages"
            maxLength={100}
            onChangeText={setQuery}
            clearButtonMode="while-editing"
          />
          <Results key={query.trim()} chat={chat} query={query.trim()} />
        </>
      )}
      {chat.panel === 'plans' && <Plans chat={chat} />}
      {chat.panel === 'options' && (
        <>
          {chat.id && (
            <Card>
              <T variant="heading" numberOfLines={3}>
                {chat.data?.title}
              </T>
              <Row title="Rename conversation" icon="edit" onPress={() => chat.show('rename')} />
              <Row title="Delete conversation" icon="trash" onPress={() => chat.show('delete')} />
            </Card>
          )}
          <Card>
            <View style={layout.between}>
              <T variant="heading">Private welcome screen</T>
              <Switch
                accessibilityLabel="Private welcome screen"
                value={chat.privateWelcome}
                trackColor={{ true: p.teal }}
                onValueChange={chat.setPrivateWelcome}
              />
            </View>
            <T muted>
              Hide your name, activity and recent chats on the welcome screen until you leave the assistant.
            </T>
          </Card>
          <T muted>
            {chat.workspaceBeta ? 'Questions and reports are saved in your beta account until deleted.' :
              'Mock replies use synced personal records. Questions, replies and summaries stay in local Supabase until deleted.'}
            {' '}Copying puts a reply on your device clipboard.
          </T>
          <Button secondary label="Usage and plans" onPress={() => chat.show('plans')} />
        </>
      )}
      {chat.panel === 'rename' && (
        <>
          <Field
            label="Conversation name"
            maxLength={100}
            autoFocus
            value={title}
            onChangeText={setTitle}
          />
          <Button
            label="Save name"
            loading={!!chat.busy}
            disabled={!title.trim() || !!chat.busy}
            onPress={() => chat.manage(title)}
          />
        </>
      )}
      {chat.panel === 'delete' && (
        <>
          <T variant="section">Delete this conversation?</T>
          <T numberOfLines={3}>{chat.data?.title}</T>
          <T muted>
            This removes the messages and saved summaries permanently. It won’t restore used requests.
          </T>
          <Button
            danger
            label="Delete permanently"
            disabled={!!chat.busy}
            loading={!!chat.busy}
            onPress={() => chat.manage()}
          />
          <Button secondary label="Cancel" disabled={!!chat.busy} onPress={() => chat.show('chat')} />
        </>
      )}
    </ScrollView>
  );
}
