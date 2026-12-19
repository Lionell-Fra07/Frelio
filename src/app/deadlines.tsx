import { ProjectStatus } from '@/components/ProjectStatus';
import { useWorkspace } from '@/services/workspace';
import { Back, Screen } from '@/components/ui/primitives';
import { Upcoming } from '@/components/dashboard/HomeSections';
export default function Deadlines() {
  const { projectsLoading, projectsError } = useWorkspace();
  if (projectsLoading || projectsError) return <ProjectStatus detail />;
  return (
    <Screen detail>
      <Back />
      <Upcoming all />
    </Screen>
  );
}
