import { PlaceholderScreen } from '@/components/ui/PlaceholderScreen';
import { ActionButton } from '@/components/ui/primitives';
export default function ClientsScreen() { return <PlaceholderScreen title="Clients" subtitle="Relationships that keep your business moving." icon="person.2" emptyTitle="Meet your first client" body="Your client list will make it easy to find contact details and see the work you do together." action={<ActionButton label="Add client" icon="plus" />} />; }
