import { DateField, Field, Select, optionsOf } from '@/components/ui/fields';
import { back } from '@/components/ui/primitives';
import { useWorkspace, upsert } from '@/services/workspace';
import { id, iso, validDate } from '@/services/ledger';
import { currencies, statuses, priorities, type Project } from '@/types/workspace';
import { FormLayout, decimal, useDraft } from './FormLayout';
export function ProjectForm({ project, clientId }: { project?: Project; clientId?: string }) {
  const { change, records, profile } = useWorkspace();
  const {
    draft: d,
    field,
    errors,
    setErrors,
  } = useDraft({
    name: project?.name ?? '',
    description: project?.description ?? '',
    clientId: project?.clientId ?? clientId ?? '',
    start: project?.start ?? iso(),
    due: project?.due ?? '',
    budget: project ? String(project.budget) : '',
    currency: project?.currency ?? profile.currency,
    status: project?.status ?? 'Planning',
    priority: project?.priority ?? 'Normal',
    notes: project?.notes ?? '',
    milestones: project?.milestones.join('\n') ?? '',
  });
  const save = () => {
    const e: Record<string, string> = {};
    if (!d.name.trim()) e.name = 'Give this project a name.';
    if (d.budget && !Number.isFinite(decimal(d.budget)))
      e.budget = 'Enter a positive amount or zero, with up to two decimal places.';
    if (d.start && !validDate(d.start)) e.start = 'Choose a valid date.';
    if (d.due && (!validDate(d.due) || d.due < d.start))
      e.due = 'Choose a deadline on or after the start date.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Project = {
      ...d,
      name: d.name.trim(),
      id: project?.id ?? id(),
      budget: decimal(d.budget || '0'),
      milestones: d.milestones
        .split('\n')
        .map((v) => v.trim())
        .filter(Boolean),
      tasks: (project?.tasks ?? []).map((t) =>
        d.status === 'Completed' ? { ...t, done: true } : t,
      ),
    };
    change(
      (r) => ({ ...r, projects: upsert(r.projects, item) }),
      'project',
      project ? 'Project updated' : 'Project created',
    );
    back('/projects');
  };
  return (
    <FormLayout
      title={project ? 'Edit project' : 'New project'}
      save={save}
      label={project ? 'Save changes' : 'Create project'}
      error={Object.values(errors).some(Boolean)}
    >
      <Field
        label="Project name"
        value={d.name}
        onChangeText={(v) => field('name', v)}
        error={errors.name}
      />
      <Field
        multiline
        label="Description"
        value={d.description}
        onChangeText={(v) => field('description', v)}
      />
      <Select
        label="Client"
        value={d.clientId}
        onChange={(v) => field('clientId', v)}
        options={[
          { id: '', name: 'No client' },
          ...records.clients.map((c) => ({ id: c.id, name: c.company || c.name })),
        ]}
      />
      <DateField
        label="Start date"
        value={d.start}
        onChange={(v) => field('start', v)}
        error={errors.start}
      />
      <DateField
        label="Deadline"
        value={d.due}
        onChange={(v) => field('due', v)}
        error={errors.due}
      />
      <Field
        label="Project budget"
        keyboardType="decimal-pad"
        value={d.budget}
        onChangeText={(v) => field('budget', v)}
        error={errors.budget}
      />
      <Select
        label="Currency"
        value={d.currency}
        options={optionsOf(currencies)}
        onChange={(v) => field('currency', v as Project['currency'])}
      />
      <Select
        label="Status"
        value={d.status}
        options={optionsOf(statuses)}
        onChange={(v) => field('status', v as Project['status'])}
      />
      <Select
        label="Priority"
        value={d.priority}
        options={optionsOf(priorities)}
        onChange={(v) => field('priority', v as Project['priority'])}
      />
      <Field
        label="Project notes"
        multiline
        value={d.notes}
        onChangeText={(v) => field('notes', v)}
      />
      <Field
        label="Milestones (one per line)"
        multiline
        value={d.milestones}
        onChangeText={(v) => field('milestones', v)}
      />
    </FormLayout>
  );
}
