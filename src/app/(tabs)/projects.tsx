import { router } from 'expo-router';
import { PlaceholderScreen } from '@/components/ui/PlaceholderScreen';
import { ActionButton } from '@/components/ui/primitives';
export default function ProjectsScreen() { return <PlaceholderScreen title="Projects" subtitle="Keep every piece of work moving." icon="folder" emptyTitle="Your projects start here" body="Create a project to organize tasks, deadlines and client work in one place." action={<ActionButton label="New project" icon="plus" onPress={() => router.push('/projects')} />} />; }
