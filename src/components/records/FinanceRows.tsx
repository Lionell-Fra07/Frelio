import { ChangedValue } from '@/components/ui/motion';
import { View } from 'react-native';
import { Badge, Card, Row, T, layout } from '@/components/ui/primitives';
import { usePalette } from '@/hooks/use-theme';
import type { Expense, Invoice } from '@/types/workspace';
import { amount, invoiceClientName, dateLabel, money, invoiceStatus } from '@/services/ledger';
import { edit, openInvoice } from '@/services/navigation';
import { useWorkspace } from '@/services/workspace';
export function InvoiceCard({ invoice: i }: { invoice: Invoice }) {
  const { records } = useWorkspace(),
    p = usePalette();
  return (
    <Card onPress={() => openInvoice(i.id)} label={'Open ' + i.number}>
      <View style={layout.between}>
        <View style={layout.flex}>
          <T variant="heading">{i.number}</T>
          <T variant="small" muted>
            {invoiceClientName(records, i)}
          </T>
        </View>
        <Badge value={invoiceStatus(i)} />
      </View>
      <ChangedValue value={money(amount(i), i.currency)}>
        <T variant="value" adjustsFontSizeToFit numberOfLines={1}>
          {money(amount(i), i.currency)}
        </T>
      </ChangedValue>
      <T
        variant="small"
        style={{ paddingTop: 10, borderTopWidth: 1, borderTopColor: p.border }}
        color={invoiceStatus(i) === 'Overdue' ? p.danger : p.muted}
      >
        Issued {dateLabel(i.issue)} · Due {dateLabel(i.due)}
      </T>
    </Card>
  );
}
export function ExpenseCard({ expense: e }: { expense: Expense }) {
  const { records } = useWorkspace(),
    project = records.projects.find((p) => p.id === e.projectId);
  return (
    <Card
      style={{ paddingVertical: 12 }}
      label={e.name}
      hint={e.category + ', ' + money(e.amount, e.currency) + ', ' + dateLabel(e.date)}
      onPress={() => edit('expense', { id: e.id })}
    >
      <Row
        icon="expense"
        title={e.name}
        sub={[e.category, dateLabel(e.date), project?.name].filter(Boolean).join(' · ')}
        end={
          <T
            variant="heading"
            style={{ fontVariant: ['tabular-nums'], textAlign: 'right', maxWidth: '46%' }}
          >
            {money(e.amount, e.currency)}
          </T>
        }
      />
    </Card>
  );
}
