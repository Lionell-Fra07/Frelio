import { progress } from '../../_shared/assistant.ts';
import type { Finding, Scope } from '../../_shared/report.ts';
import { clean, type Dataset, type Task, type Project } from './data.ts';
import { cents, decimal, inside, sum, type Period, unit } from './finance.ts';
import { shift } from './intent.ts';

export const rules = { horizon: 7, urgentDays: 3, concentration: 50, expenseRise: 25, overlap: 2 };
const dateOrder = (a: { due: string | null }, b: { due: string | null }) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999');
const priority = (t: Task) => ['High', 'Normal', 'Low'].indexOf(t.priority);
export function work(d: Dataset) {
  const projects = new Map(d.projects.map((p) => [p.id, p]));
  const tasks = new Map<string, Task[]>();
  for (const t of d.tasks) {
    const list = tasks.get(t.project_id) ?? [];
    list.push(t);
    tasks.set(t.project_id, list);
  }
  const today = d.today,
    end = shift(today, rules.horizon - 1);
  const open = d.projects.filter((p) => p.status !== 'Completed');
  const upcoming = open.filter((p) => p.due && p.due >= today && p.due <= end).sort(dateOrder);
  const pending = d.tasks.filter((t) => !t.done && projects.get(t.project_id)?.status !== 'Completed');
  const overdue = pending.filter((t) => t.due && t.due < today);
  const soon = pending.filter((t) => t.due && t.due >= today && t.due <= end);
  const band = (t: Task) =>
    t.due && t.due < today ? 0 : t.due === today ? 1 : t.due && t.due <= end ? 2 : 3;
  const ordered = [...pending].sort(
    (a, b) => band(a) - band(b) || priority(a) - priority(b) || dateOrder(a, b) || a.id.localeCompare(b.id),
  );
  const summaries = d.projects.map((project) => {
    const all = tasks.get(project.id) ?? [],
      done = all.filter((t) => t.done).length;
    const incomplete = project.milestones - project.achieved;
    const late = all.filter((t) => !t.done && t.due && t.due < today).length;
    const reasons: string[] = [];
    if (project.status !== 'Completed') {
      if (project.due && project.due < today) reasons.push('Project overdue');
      else if (project.due && project.due <= end) reasons.push('Due ' + project.due);
      if (late) reasons.push(late + ' late task(s)');
      if (incomplete) reasons.push(incomplete + ' incomplete milestone(s)');
      if (project.milestone_due && project.milestone_due < today) reasons.push('Milestone overdue');
    }
    const score =
      (!reasons.length ? 0 : 1) +
      (project.due && project.due < today ? 8 : 0) +
      (late ? 4 : 0) +
      (project.due && project.due <= shift(today, rules.urgentDays) ? 2 : 0);
    const row: Finding = {
      title: clean(project.name),
      link: { kind: 'project', id: project.id },
      percent: progress({ ...project, tasks: all.length, done }),
      detail: [
        project.status,
        done + '/' + all.length + ' tasks done',
        all.length - done + ' open',
        project.achieved + '/' + project.milestones + ' milestones',
        ...reasons,
      ].join(' · '),
    };
    return { project, row, reasons, score };
  });
  const risks = summaries
    .filter((x) => x.reasons.length)
    .sort((a, b) => b.score - a.score || dateOrder(a.project, b.project));
  const taskRow = (t: Task): Finding => ({
    title: clean(t.name),
    detail:
      clean(projects.get(t.project_id)?.name ?? 'Project') +
      ' · ' +
      t.priority +
      ' · ' +
      (t.done ? 'Done · ' : '') +
      (t.due ? 'Due ' + t.due : 'No date'),
    link: { kind: 'project', id: t.project_id },
  });
  const dueRow = (p: Project): Finding => ({
    title: clean(p.name),
    detail: 'Project due ' + p.due,
    link: { kind: 'project', id: p.id },
  });
  return { projects, open, upcoming, pending, overdue, soon, ordered, summaries, risks, taskRow, dueRow };
}
export type Work = ReturnType<typeof work>;

export function operations(d: Dataset, s: Scope, p: Period, w: Work): Finding[] {
  switch (s.tool) {
    case 'get_client_summary': {
      const groups = new Map<string, Project[]>();
      for (const x of d.projects)
        if (x.client_id) {
          const group = groups.get(x.client_id) ?? [];
          group.push(x);
          groups.set(x.client_id, group);
        }
      const soon = new Set(w.upcoming.map((x) => x.id));
      const rows: Finding[] = [];
      for (const c of d.clients) {
        const all = groups.get(c.id) ?? [],
          active = all.filter((x) => x.status === 'Active'),
          open = all.filter((x) => x.status !== 'Completed');
        const dates = open.filter((x) => soon.has(x.id));
        if (
          (s.filter === 'open' && !open.length) ||
          (s.filter === 'active' && !active.length) ||
          (s.filter === 'due' && !dates.length)
        )
          continue;
        rows.push({
          title: clean(c.name),
          detail:
            all.length +
            ' projects · ' +
            active.length +
            ' active · ' +
            open.length +
            ' unfinished · ' +
            dates.length +
            ' due within 7 days',
          link: { kind: 'client', id: c.id },
        });
      }
      return [
        {
          title: rows.length + ' matching clients',
          detail: 'Activity means a linked project with Active status.',
        },
        ...rows,
        ...(s.clientId ? w.summaries.map((x) => x.row) : []),
      ];
    }
    case 'get_project_summary': {
      const expenses = new Map<string, typeof d.expenses>();
      for (const e of d.expenses)
        if (e.project_id && e.day <= d.today) {
          const list = expenses.get(e.project_id) ?? [];
          list.push(e);
          expenses.set(e.project_id, list);
        }
      return w.summaries.map(({ project: x, row }) => {
        const items = expenses.get(x.id) ?? [],
          same = unit(items, x.currency);
        const budget = cents(x.budget);
        const budgetText =
          budget > 0n
            ? x.currency +
              ' budget ' +
              decimal(budget) +
              ' · Expenses ' +
              decimal(sum(same)) +
              ' · Remaining ' +
              decimal(budget - sum(same))
            : 'No positive budget';
        return {
          ...row,
          detail:
            row.detail +
            ' · ' +
            budgetText +
            (items.length > same.length ? ' · Other currencies excluded' : ''),
        };
      });
    }
    case 'get_project_progress':
      return w.summaries.map((x) => x.row);
    case 'get_project_risks':
      return w.risks
        .filter(({ project: x }) =>
          s.filter === 'milestones'
            ? x.achieved < x.milestones
            : s.filter === 'overdue'
              ? x.due && x.due < d.today
              : s.filter === 'due'
                ? x.due && x.due >= d.today && x.due <= shift(d.today, 6)
                : true,
        )
        .map((x) => x.row);
    case 'get_upcoming_deadlines':
      return [...w.soon, ...w.upcoming]
        .sort(dateOrder)
        .map((x) => ('project_id' in x ? w.taskRow(x) : w.dueRow(x)));
    case 'get_overdue_tasks':
      return w.overdue.sort(dateOrder).map(w.taskRow);
    case 'get_upcoming_tasks':
      return w.pending
        .filter((x) => inside(x.due, p))
        .sort(dateOrder)
        .map(w.taskRow);
    case 'get_task_priorities':
      return w.ordered.map(w.taskRow);
    case 'get_tasks': {
      const candidates =
        s.filter === 'done'
          ? d.tasks.filter((t) => t.done)
          : s.filter === 'overdue'
            ? w.overdue
            : s.filter === 'due'
              ? w.soon
              : s.filter === 'high'
                ? w.pending.filter((t) => t.priority === 'High')
                : w.pending;
      const list = candidates.filter((t) => !s.from || inside(t.due, p));
      if (s.filter === 'group')
        list.sort((a, b) => a.project_id.localeCompare(b.project_id) || dateOrder(a, b));
      return [
        {
          title: list.length + ' matching tasks',
          detail:
            w.pending.length +
            ' open · ' +
            w.overdue.length +
            ' overdue · ' +
            w.soon.length +
            ' due in 7 days',
        },
        ...list.map(w.taskRow),
      ];
    }
    default:
      throw Error('Unexpected work tool');
  }
}
