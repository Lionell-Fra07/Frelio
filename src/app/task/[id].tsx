import { useState } from 'react';
import { Confirm } from '@/components/ui/fields';
import { ProjectStatus } from '@/components/ProjectStatus';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { dateLabel } from '@/services/ledger';
import { edit, openProject } from '@/services/navigation';
import { back, Back, Badge, Button, Card, Header, Missing, Row, Screen, T } from '@/components/ui/primitives';
import { TaskCheck } from '@/components/records/TaskCheck';
export default function TaskDetail() {
  const { id, projectId } = useLocalSearchParams<{ id: string; projectId: string }>(),
    { records, projectsLoading, projectsError, mutateProject } = useWorkspace();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  if (projectsLoading || projectsError) return <ProjectStatus detail />;
  const p = records.projects.find((v) => v.id === projectId),
    t = p?.tasks.find((v) => v.id === id);
  if (!p || !t) return <Missing />;
  return (
    <Screen detail>
      <Back fallback="/projects" />
      <Header eyebrow="Task" title={t.name} />
      <Card>
        <Row title={t.done ? 'Completed' : 'To do'} end={<TaskCheck task={t} projectId={p.id} />} />
        <Row icon="project" title="Project" sub={p.name} onPress={() => openProject(p.id)} />
        <Row title="Due date" sub={t.due ? dateLabel(t.due) : 'No due date'} icon="calendar" />
        <Row title="Priority" end={<Badge value={t.priority} />} icon="flag" />
        <T muted>{t.notes || 'No task notes yet.'}</T>
      </Card>
      <Button icon="edit" label="Edit task" onPress={() => edit('task', { id, projectId: p.id })} />
      <Button danger label="Delete task" onPress={() => setConfirm(true)} />
      {!!error && <T accessibilityRole="alert">{error}</T>}
      {confirm && <Confirm title="Delete task?" body="Remove this task from the project?"
        close={() => setConfirm(false)}
        onConfirm={async () => {
          setConfirm(false);
          const failure = await mutateProject({ ...p, tasks: p.tasks.filter(v => v.id !== id) }, 'task');
          if (failure) setError(failure);
          else back('/projects');
        }} />}
    </Screen>
  );
}
