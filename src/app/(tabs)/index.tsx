import { ExpenseStatus, InvoiceStatus } from '@/components/InvoiceStatus';
import { ProjectStatus } from '@/components/ProjectStatus';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { money, amount, series, type Period } from '@/services/ledger';
import { usePalette } from '@/hooks/use-theme';
import {
  Avatar,
  Header,
  IconButton,
  Screen,
  Section,
  T,
  Tap,
  layout,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { Wordmark } from '@/components/navigation/WorkspaceNav';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { RevenueChart } from '@/components/dashboard/RevenueChart';
import {
  ActivityList,
  NoProjects,
  QuickActions,
  WorkspaceLabel,
  Upcoming,
} from '@/components/dashboard/HomeSections';
import { ProjectCard } from '@/components/records/ProjectCard';
export default function HomeScreen() {
  const {
      records,
      expensesLoading,
      expensesError,
      invoicesLoading,
      invoicesError,
      profile,
      projectsLoading,
      projectsError,
    } = useWorkspace(),
    p = usePalette(),
    { width } = useWindowDimensions(),
    wide = width >= 1140;
  const [period, setPeriod] = useState<Period>('6 months');
  const unavailable = projectsLoading || !!projectsError;
  const active = records.projects.filter((p) => p.status === 'Active'),
    unpaid = records.invoices.filter((i) => i.currency === profile.currency && i.status === 'Sent');
  const now = new Date(),
    hour = now.getHours(),
    first = profile.name.trim().split(/\s+/)[0];
  const greeting =
    (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') +
    (first ? ', ' + first : '');
  const actions = (
    <View style={[layout.row, { gap: width < 360 ? 6 : 10 }]}>
      <IconButton
        icon="bell"
        label="Notifications"
        dot={records.activity.some((a) => a.at > records.seenAt)}
        onPress={() => router.push('/notifications')}
      />
      <Tap
        onPress={() => router.push('/more')}
        label="Profile and settings"
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
          borderRadius: 22, borderWidth: 1, borderColor: p.teal, backgroundColor: p.surface }}
      >
        <Avatar name={profile.name} size={38} />
      </Tap>
    </View>
  );
  const projects = (
    <View style={layout.stack}>
      <Section title="Active projects" action="View all" onPress={() => router.push('/projects')} />
      {unavailable ? (
        <ProjectStatus />
      ) : active.length ? (
        <View style={{ flexDirection: width >= 700 ? 'row' : 'column', gap: 12 }}>
          {active.slice(0, 2).map((v) => (
            <View key={v.id} style={layout.flex}>
              <ProjectCard compact project={v} />
            </View>
          ))}
        </View>
      ) : (
        <NoProjects />
      )}
    </View>
  );
  return (
    <Screen refresh>
      <View style={layout.between}>
        {width < 1000 ? (
          <View style={layout.flex}><Wordmark /></View>
        ) : (
          <View style={layout.row}>
            <Icon name="grid" size={16} color={p.muted} />
            <T muted variant="label">
              Workspace overview
            </T>
          </View>
        )}
        {actions}
      </View>
      <View style={{ gap: 8 }}>
        <T variant="small" muted style={{ fontFamily: 'DMMedium' }}>
          {now.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
        </T>
        <Header title={greeting} />
        <WorkspaceLabel />
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 18, alignItems: 'stretch' }}>
        <View style={{ flex: wide ? 2 : undefined, minWidth: 0, gap: 18 }}>
          {invoicesLoading || invoicesError ? (
            <InvoiceStatus />
          ) : (
            <RevenueChart period={period} setPeriod={setPeriod} />
          )}
          <View style={[layout.wrap, { alignItems: 'stretch' }]}>
            <MetricCard
              label="Outstanding"
              onPress={() => router.push('/finances')}
              value={
                invoicesLoading || invoicesError
                  ? '—'
                  : money(
                      unpaid.reduce((n, i) => n + amount(i), 0),
                      profile.currency,
                    )
              }
              note={
                invoicesLoading || invoicesError ? 'Unavailable' : unpaid.length + ' open invoices'
              }
              icon="invoice"
              tone="amber"
            />
            <MetricCard
              label="Active projects"
              onPress={() => router.push('/projects')}
              value={unavailable ? '—' : String(active.length)}
              note={unavailable ? 'Unavailable' : 'In progress'}
              icon="project"
              tone="blue"
            />
            <MetricCard
              label="Active clients"
              onPress={() => router.push('/clients')}
              value={
                unavailable
                  ? '—'
                  : String(new Set(active.map((v) => v.clientId).filter(Boolean)).size)
              }
              note={unavailable ? 'Unavailable' : 'On active projects'}
              icon="client"
            />
            {width < 640 && (
              <MetricCard
                label="Monthly expenses"
                tone="rose"
                onPress={() => router.push('/finances')}
                value={
                  expensesLoading || expensesError
                    ? '—'
                    : money(
                        series(records, profile.currency, 'This month').reduce(
                          (n, v) => n + v.expense,
                          0,
                        ),
                        profile.currency,
                      )
                }
                note={expensesLoading || expensesError ? 'Unavailable' : 'This calendar month'}
                icon="expense"
              />
            )}
          </View>
          {(expensesLoading || expensesError) && <ExpenseStatus />}
          {wide && projects}
          {wide && <ActivityList />}
        </View>
        <View style={{ flex: wide ? 1 : undefined, minWidth: 0, gap: 18 }}>
          <QuickActions />
          {!wide && projects}
          {!unavailable && <Upcoming />}
          {!wide && <ActivityList />}
        </View>
      </View>
    </Screen>
  );
}
