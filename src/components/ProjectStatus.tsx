import { Back, Button, Screen, Skeleton, T } from '@/components/ui/primitives';
import { edit } from '@/services/navigation';
import { useWorkspace } from '@/services/workspace';

export function ProjectStatus({ detail = false }: { detail?: boolean }) {
  const { projectsError, retryProjects, conflictId } = useWorkspace();
  const content = (
    <>
      {projectsError ? <T accessibilityRole="alert">{projectsError}</T> : <Skeleton label="Loading projects…" />}
      {!!projectsError && !!conflictId && (
        <Button label="Review local project" onPress={() => edit('project', { id: conflictId })} />
      )}
      {!!projectsError && <Button label="Retry" onPress={retryProjects} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/projects" />{content}</Screen> : content;
}
