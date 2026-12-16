import { Back, Button, Screen, T } from '@/components/ui/primitives';
import { edit } from '@/services/navigation';
import { useWorkspace } from '@/services/workspace';

export function ProjectStatus({ detail = false }: { detail?: boolean }) {
  const { projectsError, retryProjects, conflictId } = useWorkspace();
  const content = (
    <>
      <T accessibilityLiveRegion="polite">{projectsError || 'Loading projects…'}</T>
      {!!projectsError && !!conflictId && (
        <Button label="Review local project" onPress={() => edit('project', { id: conflictId })} />
      )}
      {!!projectsError && <Button label="Retry" onPress={retryProjects} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/projects" />{content}</Screen> : content;
}
