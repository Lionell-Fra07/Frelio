import { PlaceholderScreen } from '@/components/ui/PlaceholderScreen';
import { ActionButton } from '@/components/ui/primitives';
export default function FinancesScreen() { return <PlaceholderScreen title="Finances" subtitle="A clear view of what you earn and what’s due." icon="chart.bar" emptyTitle="Your finances, made clearer" body="Invoices, income and expenses will come together here as you build your workspace." action={<ActionButton label="Create invoice" icon="plus" />} />; }
