import { ProjectStatus } from '@/components/ProjectStatus';
import { useState } from 'react';
import { useWorkspace } from '@/services/workspace';
import { clientName } from '@/services/ledger';
import { edit } from '@/services/navigation';
import { statuses } from '@/types/workspace';
import { Button, Choices, Empty, Header, ListScreen } from '@/components/ui/primitives';
import { Search } from '@/components/ui/fields';
import { ProjectCard } from '@/components/records/ProjectCard';
export default function Projects() {
  const { records, state, projectsLoading, projectsError } = useWorkspace(),
    [q, setQ] = useState(''),
    [filter, setFilter] = useState<string>('All');
  const unavailable = projectsLoading || !!projectsError;
  const data = (unavailable ? [] : records.projects).filter(
    (p) =>
      (filter === 'All' || p.status === filter) &&
      (p.name + ' ' + clientName(records, p.clientId))
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <ListScreen
      grid
      data={data}
      header={
        <>
          <Header
            eyebrow={state.mode === 'demo' ? 'Demo workspace' : 'My workspace'}
            title="Projects"
            subtitle={
              unavailable
                ? undefined
                : records.projects.length +
                  (records.projects.length === 1 ? ' project' : ' projects') +
                  ' in your workspace'
            }
          />
          {(unavailable || records.projects.length > 0) && (
            <>
              <Button
                icon="plus"
                label="New project"
                disabled={unavailable}
                onPress={() => edit('project')}
              />
              <Search value={q} onChange={setQ} placeholder="Search projects or clients" />
              <Choices value={filter} options={['All', ...statuses]} onChange={setFilter} />
            </>
          )}
        </>
      }
      render={(v) => <ProjectCard project={v} />}
      empty={
        unavailable ? (
          <ProjectStatus />
        ) : (
          <Empty
            icon="project"
            title={records.projects.length ? 'No matching projects' : 'No projects yet'}
            body={
              records.projects.length
                ? 'Try another name or status.'
                : 'Give your work a home for tasks, milestones and deadlines.'
            }
            action={records.projects.length ? 'Clear filters' : 'New project'}
            onPress={() => {
              if (records.projects.length) {
                setQ('');
                setFilter('All');
              } else edit('project');
            }}
          />
        )
      }
    />
  );
}
