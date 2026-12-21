import { useState } from 'react';
import { Sheet } from '@/components/ui/fields';
import { feedback } from '@/components/ui/feedback';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { edit, openProject, openTask, type FormKind } from '@/services/navigation';
import { clientName, deadlines, iso, relative } from '@/services/ledger';
import { Card, Empty, Row, Section, T, Tap, layout } from '@/components/ui/primitives';
import { Icon, type IconName } from '@/components/ui/Icon';
import { usePalette } from '@/hooks/use-theme';
export function QuickActions() {
  const p = usePalette();
  const [chooseProject, setChooseProject] = useState(false);
  const { records, projectsLoading, projectsError } = useWorkspace();
  const actions: { kind: FormKind; label: string; icon: IconName }[] = [
    { kind: 'project', label: 'New project', icon: 'project' },
    { kind: 'invoice', label: 'Create invoice', icon: 'invoice' },
    { kind: 'client', label: 'Add client', icon: 'client' },
    { kind: 'expense', label: 'Add expense', icon: 'expense' },
    { kind: 'task', label: 'Add task', icon: 'task' },
  ];
  return (
    <Card>
      <Section title="Quick actions" />
      <View style={[layout.wrap, { alignItems: 'stretch' }]}>
        {actions.map((v, i) => (
          <Tap
            key={v.kind}
            disabled={v.kind === 'task' && (projectsLoading || !!projectsError)}
            onPress={() => {
              feedback('light');
              if (v.kind !== 'task') return edit(v.kind);
              if (records.projects.length === 1)
                return edit('task', { projectId: records.projects[0].id });
              setChooseProject(true);
            }}
            style={{
              flexGrow: 1,
              flexBasis: '45%',
              backgroundColor: i === 0 ? p.tint : p.inset,
              borderRadius: 16,
              minHeight: v.kind === 'task' ? 50 : 78,
              flexDirection: v.kind === 'task' ? 'row' : 'column',
              alignItems: v.kind === 'task' ? 'center' : 'flex-start',
              padding: 12,
              gap: 9,
              justifyContent: 'center',
            }}
          >
            <Icon name={v.icon} size={22} color={i === 0 ? p.teal : p.ink} />
            <T variant="label">{v.label}</T>
          </Tap>
        ))}
      </View>
      {chooseProject && (
        <Sheet title="Choose a project" close={() => setChooseProject(false)}>
          {records.projects.length ? (
            records.projects.map((project) => (
              <Row
                key={project.id}
                title={project.name}
                sub={project.status}
                icon="project"
                onPress={() => {
                  setChooseProject(false);
                  edit('task', { projectId: project.id });
                }}
              />
            ))
          ) : (
            <Empty
              icon="task"
              title="Tasks live in projects"
              body="Create a project first, then add your next task."
              action="New project"
              onPress={() => {
                setChooseProject(false);
                edit('project');
              }}
            />
          )}
        </Sheet>
      )}
    </Card>
  );
}
export function Upcoming({ all = false }: { all?: boolean }) {
  const { records } = useWorkspace(),
    p = usePalette(),
    items = deadlines(records);
  return (
    <Card>
      <Section
        title="Upcoming deadlines"
        action={all ? undefined : 'View all'}
        onPress={() => router.push('/deadlines')}
      />
      {(all ? items : items.slice(0, 3)).map((t) => {
        const d = new Date(t.due + 'T12:00:00');
        return (
          <Tap
            key={t.id}
            onPress={() => (t.taskId ? openTask(t.taskId, t.projectId) : openProject(t.projectId))}
            style={[
              layout.row,
              { minHeight: 60, paddingVertical: 5, borderTopColor: p.border, borderTopWidth: 1 },
            ]}
          >
            <View
              style={{
                minWidth: 51,
                borderRadius: 14,
                alignItems: 'center',
                paddingVertical: 4,
                backgroundColor: t.due < iso() ? p.rose : t.due === iso() ? p.sand : p.inset,
              }}
            >
              <T
                color={t.due < iso() ? p.danger : t.due === iso() ? p.amber : p.muted}
                variant="micro"
              >
                {d.toLocaleDateString('en', { month: 'short' }).toUpperCase()}
              </T>
              <T variant="heading">{d.getDate()}</T>
            </View>
            <View style={layout.flex}>
              <T variant="label">{t.name}</T>
              <T variant="small" muted>
                {clientName(records, t.clientId)} · {t.priority}
              </T>
              {t.due <= iso() && (
                <T variant="small" color={t.due < iso() ? p.danger : p.amber}>
                  {t.due === iso() ? 'Due today' : 'Past due'}
                </T>
              )}
            </View>
            <Icon name="right" size={14} color={p.muted} />
          </Tap>
        );
      })}
      {!items.length && (
        <T muted>Project and task deadlines will appear here when you set a due date.</T>
      )}
    </Card>
  );
}
export function ActivityList({ all = false }: { all?: boolean }) {
  const { records } = useWorkspace(),
    items = all ? records.activity : records.activity.slice(0, 4);
  return (
    <Card>
      <Section title="Recent activity" />
      {items.length ? (
        items.map((v) => <Row key={v.id} icon={v.kind} title={v.title} sub={relative(v.at)} />)
      ) : (
        <T muted>Your workspace history starts with your first change.</T>
      )}
    </Card>
  );
}
export function WorkspaceLabel() {
  const { state } = useWorkspace(),
    p = usePalette();
  return (
    <View style={[layout.between, { flexWrap: 'wrap' }]}>
      <View
        style={[
          layout.row,
          {
            backgroundColor: p.tint,
            borderWidth: 1,
            borderColor: p.teal + '28',
            paddingHorizontal: 11,
            paddingVertical: 5,
            borderRadius: 20,
            gap: 6,
          },
        ]}
      >
        <Icon name={state.mode === 'demo' ? 'layers' : 'business'} color={p.teal} size={14} />
        <T variant="small" color={p.teal}>
          {state.mode === 'demo' ? 'Demo workspace' : 'Personal workspace'}
        </T>
      </View>
      {!state.onboarded && (
        <Tap
          label={state.introduction ? 'Resume setup' : 'Set up workspace'}
          onPress={() => router.push('/onboarding')}
          style={[layout.row, { minHeight: 44 }]}
        >
          <T variant="label" color={p.teal}>
            {state.introduction ? 'Resume setup' : 'Set up workspace'}
          </T>
          <Icon name="arrow" size={15} color={p.teal} />
        </Tap>
      )}
    </View>
  );
}
export function NoProjects() {
  const { records } = useWorkspace();
  if (!records.clients.length && !records.projects.length)
    return (
      <Empty
        icon="client"
        title="Start with a client"
        body="Add a client to start a project and draft your first invoice."
        action="Add client"
        onPress={() => edit('client')}
      />
    );
  if (records.projects.length)
    return (
      <Empty
        icon="project"
        title="No active projects"
        body="Find planned, on-hold and completed work in Projects."
        action="View projects"
        onPress={() => router.push('/projects')}
      />
    );
  if (records.clients.length === 1) {
    const client = records.clients[0];
    return (
      <Empty
        icon="project"
        title={'Start a project for ' + client.name}
        body="Open the project to add tasks and draft your first invoice."
        action="Create linked project"
        onPress={() => edit('project', { clientId: client.id })}
      />
    );
  }
  return (
    <Empty
      icon="project"
      title="Your next project starts here"
      body="Bring tasks, deadlines and client work together."
      action="New project"
      onPress={() => edit('project')}
    />
  );
}
