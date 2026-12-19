import { useState } from 'react';
import { DateField, Field, Select, optionsOf } from '@/components/ui/fields';
import { back, T } from '@/components/ui/primitives';
import { useWorkspace, upsert } from '@/services/workspace';
import { uuid } from 'expo';
import { validDate } from '@/services/ledger';
import { priorities, type Project, type Task, type Priority } from '@/types/workspace';
import { FormLayout, useDraft } from './FormLayout';
export function TaskForm({ project, task }: { project: Project; task?: Task }) {
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const { mutateProject } = useWorkspace(),
    {
      draft: d,
      field,
      errors,
      setErrors,
    } = useDraft<Task>(
      task ?? { id: '', name: '', notes: '', due: '', done: false, priority: 'Normal' },
    );
  const [taskId] = useState(() => task?.id ?? uuid.v4());
  async function save() {
    if (saving) return;
    if (!d.name.trim()) {
      setErrors({ name: 'Enter a task name.' });
      return;
    }
    if (d.name.trim().length > 200) return setErrors({ name: 'Use 200 characters or fewer.' });
    if (d.due && !validDate(d.due)) return setFailure('Choose a valid due date.');
    const item = { ...d, id: taskId, name: d.name.trim() };
    setFailure('');
    setSaving(true);
    const error = await mutateProject({
      ...project,
      status: project.status === 'Completed' && !item.done ? 'Active' : project.status,
      tasks: upsert(project.tasks, item),
    }, 'task');
    setSaving(false);
    if (error) return setFailure(error);
    back('/projects');
  }
  return (
    <FormLayout title={task ? 'Edit task' : 'Add task'} save={save} saving={saving} workspaceLabel="My workspace">
      {!!failure && <T accessibilityRole="alert">{failure}</T>}
      <Field
        label="Task name"
        value={d.name}
        onChangeText={(v) => field('name', v)}
        error={errors.name}
      />
      <DateField label="Due date" value={d.due} onChange={(v) => field('due', v)} />
      <Select
        label="Priority"
        value={d.priority}
        options={optionsOf(priorities)}
        onChange={(v) => field('priority', v as Priority)}
      />
      <Field multiline label="Task notes" value={d.notes} onChangeText={(v) => field('notes', v)} />
    </FormLayout>
  );
}
