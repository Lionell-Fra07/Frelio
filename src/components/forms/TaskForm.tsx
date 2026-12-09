import { DateField, Field, Select, optionsOf } from '@/components/ui/fields';
import { back } from '@/components/ui/primitives';
import { useWorkspace, upsert } from '@/services/workspace';
import { id } from '@/services/ledger';
import { priorities, type Project, type Task, type Priority } from '@/types/workspace';
import { FormLayout, useDraft } from './FormLayout';
export function TaskForm({ project, task }: { project: Project; task?: Task }) {
  const { change } = useWorkspace(),
    {
      draft: d,
      field,
      errors,
      setErrors,
    } = useDraft<Task>(
      task ?? { id: '', name: '', notes: '', due: '', done: false, priority: 'Normal' },
    );
  function save() {
    if (!d.name.trim()) {
      setErrors({ name: 'Enter a task name.' });
      return;
    }
    const item = { ...d, id: task?.id ?? id(), name: d.name.trim() };
    change(
      (r) => ({
        ...r,
        projects: r.projects.map((p) =>
          p.id === project.id
            ? {
                ...p,
                status: p.status === 'Completed' && !item.done ? 'Active' : p.status,
                tasks: upsert(p.tasks, item),
              }
            : p,
        ),
      }),
      'task',
      task ? 'Task updated' : 'Task added',
    );
    back('/projects');
  }
  return (
    <FormLayout title={task ? 'Edit task' : 'Add task'} save={save}>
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
