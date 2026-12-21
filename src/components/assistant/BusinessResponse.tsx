import { reportOf, type Report, type Link } from '../../../supabase/functions/_shared/report';
import { useWorkspace } from '@/services/workspace';
import { openClient, openInvoice, openProject } from '@/services/navigation';
import { View } from 'react-native';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Card, T, Tap, layout } from '@/components/ui/primitives';
import { usePalette } from '@/hooks/use-theme';
import {
  amount,
  progress,
  snapshotOf,
  type Snapshot,
  type Topic,
} from '../../../supabase/functions/_shared/assistant';

export const topics: Record<
  Exclude<Topic, 'general'>,
  { icon: IconName; label: string; prompt: string }
> = {
  overdue: { icon: 'task', label: 'Overdue tasks', prompt: 'Which tasks are overdue?' },
  outstanding: {
    icon: 'invoice',
    label: 'Outstanding invoices',
    prompt: 'How much is outstanding on invoices?',
  },
  deadlines: { icon: 'calendar', label: 'Upcoming deadlines', prompt: 'What’s due in the next 7 days?' },
  revenue: { icon: 'chart', label: 'Monthly revenue', prompt: 'How much revenue came in this month?' },
  expenses: { icon: 'expense', label: 'Monthly expenses', prompt: 'What have I spent this month?' },
  progress: { icon: 'project', label: 'Project progress', prompt: 'How are my projects progressing?' },
};

export function followUps(data?: Snapshot | Report | null) {
  if (data?.topic === 'report') {
    if (data.scope.tool.includes('expense'))
      return ['Compare expenses with last month', 'Where am I spending the most?'];
    if (data.scope.tool.includes('revenue'))
      return ['Which clients contributed the most?', 'Compare that to last month'];
    return [topics.deadlines.prompt, topics.overdue.prompt];
  }
  if (!data || data.topic === 'general') return [topics.deadlines.prompt, topics.revenue.prompt];
  if (data.topic === 'deadlines' || data.topic === 'overdue') {
    return [topics.progress.prompt, topics[data.topic === 'overdue' ? 'deadlines' : 'overdue'].prompt];
  }
  if (data.topic === 'progress') return [topics.overdue.prompt, topics.deadlines.prompt];
  const filter =
    'currency' in data && data.currency
      ? 'Show all currencies again'
      : data.rows.length > 1 && 'currency' in data.rows[0]
        ? 'Only ' + data.rows[0].currency
        : 'Refresh those figures';
  return [filter, topics[data.topic === 'revenue' ? 'expenses' : 'revenue'].prompt];
}

function period(s: Snapshot) {
  const day = (d: string) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const asOf = day(s.asOf);
  const month = s.asOf.endsWith('-01') ? asOf : '1–' + asOf;
  switch (s.topic) {
    case 'expenses':
      return 'Recorded expenses · ' + month;
    case 'revenue':
      return 'Paid invoices · ' + month;
    case 'outstanding':
      return 'Sent, including overdue · ' + asOf;
    case 'progress':
      return 'Up to 8 by name · ' + asOf;
    case 'deadlines':
      return 'First 8 in the week starting ' + asOf;
    case 'overdue':
      return 'First 8 before ' + asOf;
  }
}

function RecordLink({ link }: { link: Link }) {
  const {
    records,
    state,
    clientsLoading,
    projectsLoading,
    invoicesLoading,
    clientsError,
    projectsError,
    invoicesError,
  } = useWorkspace();
  const p = usePalette();
  const ready =
    link.kind === 'client'
      ? !clientsLoading && !clientsError
      : link.kind === 'project'
        ? !projectsLoading && !projectsError
        : !invoicesLoading && !invoicesError;
  const list =
    link.kind === 'client'
      ? records.clients
      : link.kind === 'project'
        ? records.projects
        : records.invoices;
  if (!ready || state.mode !== 'personal' || !list.some((x) => x.id === link.id)) return null;
  const open = link.kind === 'client' ? openClient : link.kind === 'project' ? openProject : openInvoice;
  return (
    <Tap label={'View ' + link.kind} onPress={() => open(link.id)} style={[layout.row, { minHeight: 44 }]}>
      <T variant="label" color={p.teal}>
        View {link.kind}
      </T>
      <Icon name="out" size={16} color={p.teal} />
    </Tap>
  );
}

function ReportCard({ report }: { report: Report }) {
  const p = usePalette();
  let data: Report;
  try {
    data = reportOf(report);
  } catch {
    return <T color={p.danger}>This report could not be verified.</T>;
  }
  return (
    <Card>
      <T variant="section" accessibilityRole="header">
        {data.title}
      </T>
      <T variant="small" muted>
        {data.period}
      </T>
      {data.rows.map((r, i) => (
        <View key={i} style={{ gap: 5, paddingTop: 13, borderTopWidth: 1, borderTopColor: p.border }}>
          {r.insight && (
            <T variant="micro" color={r.insight.severity === 'attention' ? p.amber : p.teal}>
              {r.insight.severity.toUpperCase()} · {r.insight.period}
            </T>
          )}
          <T variant="heading">{r.title}</T>
          {r.money && (
            <T selectable variant="section" color={p.teal}>
              {r.money.currency} {amount(r.money.total)}
            </T>
          )}
          {r.comparison && r.money ? (
            <View style={{ gap: 4 }}>
              <T muted variant="small">
                Prior {r.comparison.from} – {r.comparison.to}
              </T>
              <T variant="label">
                {r.money.currency} {amount(r.comparison.previous)} · Change {amount(r.comparison.change)}
              </T>
            </View>
          ) : (
            <T muted variant="small">
              {r.detail}
            </T>
          )}
          {r.percent !== undefined && (
            <View style={{ gap: 4 }}>
              <T variant="label" color={p.teal}>
                {r.percent}%
              </T>
              <View style={{ backgroundColor: p.inset, height: 5, borderRadius: 4 }}>
                <View
                  style={{ height: 5, borderRadius: 4, backgroundColor: p.teal, width: `${r.percent}%` }}
                />
              </View>
            </View>
          )}
          {r.insight && (
            <>
              <T variant="small">
                {r.insight.evidence} · {r.insight.reason}
              </T>
              <View style={{ backgroundColor: p.tint, borderRadius: 12, padding: 12, gap: 4 }}>
                <T variant="micro" color={p.teal}>
                  SUGGESTED NEXT STEP
                </T>
                <T>{r.insight.next}</T>
              </View>
            </>
          )}
          {r.link && <RecordLink link={r.link} />}
        </View>
      ))}
      {!!data.note && (
        <T variant="small" muted>
          {data.note}
        </T>
      )}
    </Card>
  );
}

export function BusinessResponse({ snapshot }: { snapshot: Snapshot | Report }) {
  const p = usePalette();
  if (snapshot.topic === 'report') return <ReportCard report={snapshot} />;
  let data: Snapshot;
  try {
    data = snapshotOf(snapshot);
  } catch {
    return <T color={p.danger}>This saved summary could not be verified.</T>;
  }
  if (data.topic === 'general') return null;
  const info = topics[data.topic];
  const currency = 'currency' in data && data.currency;
  return (
    <Card style={{ gap: 14 }}>
      <View style={layout.row}>
        <View style={{ borderRadius: 13, backgroundColor: p.tint, padding: 10 }}>
          <Icon name={info.icon} color={p.teal} />
        </View>
        <View style={layout.flex}>
          <T variant="heading">{info.label}</T>
          <T muted variant="small">
            {period(data)}
          </T>
        </View>
      </View>
      {!data.rows.length && (
        <T muted>
          {currency
            ? 'No matching records in ' + currency + '.'
            : data.topic === 'overdue' || data.topic === 'deadlines'
              ? 'Nothing pending in this window.'
              : 'No matching records in your synced workspace.'}
        </T>
      )}
      {(data.topic === 'revenue' || data.topic === 'expenses' || data.topic === 'outstanding') &&
        data.rows.map((row) => (
          <View
            key={row.currency}
            style={{ borderTopColor: p.border, borderTopWidth: 1, paddingTop: 12, gap: 3 }}
          >
            <T variant="value" selectable color={p.teal}>
              {row.currency} {amount(row.total)}
            </T>
            <T muted variant="small">
              {row.count} {data.topic === 'expenses' ? 'expense' : 'invoice'}
              {row.count === 1 ? '' : 's'}
            </T>
          </View>
        ))}
      {data.topic === 'progress' &&
        data.rows.map((row, i) => (
          <View key={i} style={{ gap: 6 }}>
            <View style={layout.between}>
              <T variant="label">{row.name}</T>
              <T variant="heading" color={p.teal}>
                {progress(row)}%
              </T>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={row.name}
              accessibilityValue={{ min: 0, max: 100, now: progress(row) }}
              style={{ backgroundColor: p.inset, height: 6, borderRadius: 3 }}
            >
              <View
                style={{
                  width: (progress(row) + '%') as `${number}%`,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: p.teal,
                }}
              />
            </View>
            <T muted variant="small">
              {row.status} · {row.done} of {row.tasks} tasks done
            </T>
          </View>
        ))}
      {(data.topic === 'deadlines' || data.topic === 'overdue') &&
        data.rows.map((row, i) => (
          <View
            key={i}
            style={[layout.row, { paddingTop: 12, borderTopWidth: 1, borderTopColor: p.border }]}
          >
            <View style={layout.flex}>
              <T variant="label">{row.name}</T>
              <T muted variant="small">
                {row.project ?? 'Project deadline'}
              </T>
            </View>
            <T variant="small" color={data.topic === 'overdue' ? p.danger : p.teal}>
              {row.due}
            </T>
          </View>
        ))}
    </Card>
  );
}
