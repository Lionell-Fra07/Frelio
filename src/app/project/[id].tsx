import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { motion } from '@/constants/theme';
import { appear, reflow } from '@/components/ui/motion';
import { InvoiceStatus } from '@/components/InvoiceStatus';
import { ProjectStatus } from '@/components/ProjectStatus';
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { dateLabel, money, progress, clientName } from '@/services/ledger';
import { edit, openTask, openClient, openInvoice } from '@/services/navigation';
import { statuses, type Project } from '@/types/workspace';
import {
  Back,
  Badge,
  Button,
  Card,
  Empty,
  Header,
  IconButton,
  Missing,
  Row,
  Screen,
  Section,
  T,
  Tap,
  back,
  layout,
} from '@/components/ui/primitives';
import { Confirm, Sheet } from '@/components/ui/fields';
import { ProgressBar, ProjectArt } from '@/components/records/ProjectCard';
import { TaskCheck } from '@/components/records/TaskCheck';
function TaskTitle({ name, done }: { name: string; done: boolean }) {
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(done ? 0.82 : 1, { duration: motion.quick }),
    transform: [{ translateX: withTiming(done ? 2 : 0, { duration: motion.quick }) }],
  }));
  return (
    <Animated.View style={style}>
      <T variant="label" muted={done} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>{name}</T>
    </Animated.View>
  );
}

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { records, invoicesLoading, invoicesError, mutateProject, projectsLoading, projectsError } = useWorkspace(),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState(''),
    [menu, setMenu] = useState<'actions' | 'status' | 'delete' | null>(null);
  if (projectsLoading || projectsError) return <ProjectStatus detail />;
  const p = records.projects.find((v) => v.id === id);
  if (!p) return <Missing />;
  const invoices = records.invoices.filter((i) => i.projectId === p.id);
  const persist = async (item: Project, action: 'status' | 'delete') => {
    if (busy) return;
    setMenu(null);
    setBusy(true);
    setFailure('');
    const error = await mutateProject(item, action);
    setBusy(false);
    if (error) return setFailure(error);
    if (action === 'delete') back('/projects');
  };
  const setStatus = (status: Project['status']) => persist({
    ...p, status, tasks: status === 'Completed' ? p.tasks.map(t => ({ ...t, done: true })) : p.tasks,
  }, 'status');
  return (
    <Screen detail>
      <View style={layout.between}>
        <Back fallback="/projects" />
        <IconButton icon="dots" label="Project actions" onPress={() => !busy && setMenu('actions')} />
      </View>
      {busy && <T>Saving project…</T>}
      {!!failure && <T accessibilityRole="alert">{failure} Reopen Project actions to retry.</T>}
      <View style={layout.row}>
        <ProjectArt seed={id} size={54} />
        <View style={layout.flex}><Header title={p.name} eyebrow="Project" /></View>
      </View>
      {!!p.description && <T muted>{p.description}</T>}
      <View style={layout.wrap}>
        <Badge value={p.status} />
        <Badge value={p.priority} />
      </View>
      <Card>
        <Row
          icon="client" title="Client"
          sub={clientName(records, p.clientId)}
          onPress={p.clientId ? () => openClient(p.clientId) : undefined}
        />
        <Row title="Schedule" sub={dateLabel(p.start) + ' → ' + dateLabel(p.due)} icon="calendar" />
        <Row title="Budget" icon="finance" end={<T variant="heading">{money(p.budget, p.currency)}</T>} />
        <Row title="Project progress" end={<T variant="heading">{progress(p)}%</T>} />
        <ProgressBar value={progress(p)} />
      </Card>
      <Card>
        <Section
          title="Task checklist"
          action="Add task"
          onPress={() => edit('task', { projectId: id })}
        />
        {p.tasks.map((t) => (
          <Animated.View key={t.id} entering={appear} layout={reflow} style={layout.row}>
            <TaskCheck task={t} projectId={id} />
            <Tap
              onPress={() => openTask(t.id, id)}
              style={[layout.flex, { minHeight: 44, justifyContent: 'center' }]}
            >
              <TaskTitle name={t.name} done={t.done} />
              <T variant="small" muted>
                {t.priority} · {t.due ? dateLabel(t.due) : 'No due date'}
              </T>
            </Tap>
          </Animated.View>
        ))}
        {!p.tasks.length && (
          <Empty
            icon="task"
            title="No tasks yet"
            body="Add the next step for this project."
            action="Add task"
            onPress={() => edit('task', { projectId: id })}
          />
        )}
      </Card>
      <Card>
        <Section title="Milestones" />
        {p.milestones.length ? (
          p.milestones.map((v, i) => <Row key={i} icon="flag" title={v} />)
        ) : (
          <T muted>Add milestones in project details.</T>
        )}
        <Section title="Project notes" />
        <T muted>{p.notes || 'No project notes yet.'}</T>
      </Card>
      <Card>
        <Section
          title="Related invoices"
          action={p.clientId ? 'Create invoice' : undefined}
          onPress={() => edit('invoice', { clientId: p.clientId, projectId: id })}
        />
        {invoicesLoading || invoicesError ? <InvoiceStatus /> : invoices.length ? (
          invoices.map((i) => (
            <Row key={i.id} icon="invoice" title={i.number} onPress={() => openInvoice(i.id)} />
          ))
        ) : (
          <T muted>No invoices linked to this project.</T>
        )}
      </Card>
      {menu === 'actions' && (
        <Sheet title="Project actions" close={() => setMenu(null)}>
          <Row
            icon="edit"
            title="Edit project"
            onPress={() => {
              setMenu(null);
              edit('project', { id });
            }}
          />
          <Row icon="swap" title="Change status" onPress={() => setMenu('status')} />
          {p.status !== 'Completed' && (
            <Row icon="check" title="Mark completed" onPress={() => setStatus('Completed')} />
          )}
          <Row
            icon="plus"
            title="Add task"
            onPress={() => {
              setMenu(null);
              edit('task', { projectId: id });
            }}
          />
          <Button danger label="Delete project" onPress={() => setMenu('delete')} />
        </Sheet>
      )}
      {menu === 'status' && (
        <Sheet title="Change status" close={() => setMenu(null)}>
          {statuses.map((s) => (
            <Row key={s} title={s} onPress={() => setStatus(s)} />
          ))}
        </Sheet>
      )}
      {menu === 'delete' && (
        <Confirm
          title="Delete project?"
          body="This removes the project and its tasks. Its invoices and expenses stay in your financial records."
          close={() => setMenu(null)}
          onConfirm={() => persist(p, 'delete')}
        />
      )}
    </Screen>
  );
}
