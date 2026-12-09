import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { dateLabel, invoiceStatus, iso, money, totals, lineCents } from '@/services/ledger';
import { edit, openClient, openProject } from '@/services/navigation';
import {
  Back,
  Badge,
  Button,
  Card,
  Header,
  Missing,
  Row,
  Screen,
  Section,
  T,
  layout,
} from '@/components/ui/primitives';
export default function InvoiceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { records, profile, change, notify } = useWorkspace(),
    i = records.invoices.find((v) => v.id === id);
  if (!i) return <Missing />;
  const live = records.clients.find((c) => c.id === i.clientId),
    c = i.billingClient ?? live,
    p = records.projects.find((p) => p.id === i.projectId),
    s = totals(i.items, i.discount, i.tax);
  const status = (value: 'Sent' | 'Paid') => {
    if (value === 'Paid' && i.issue > iso()) {
      notify('The issue date is in the future. Update it before recording payment.');
      return;
    }
    change(
      (r) => ({
        ...r,
        invoices: r.invoices.map((v) =>
          v.id === id ? { ...v, status: value, paidOn: value === 'Paid' ? iso() : '' } : v,
        ),
      }),
      'invoice',
      i.number + (value === 'Paid' ? ' marked as paid' : ' marked as sent'),
    );
  };
  return (
    <Screen detail>
      <Back fallback="/finances" />
      <Header title={i.number} eyebrow="Invoice" action={<Badge value={invoiceStatus(i)} />} />
      <Card>
        <T variant="micro" muted>
          TOTAL INVOICE · {i.currency}
        </T>
        <T variant="value">{money(s.total, i.currency)}</T>
        <Row title="Issued" sub={dateLabel(i.issue)} />
        <Row title="Due" sub={dateLabel(i.due)} />
        {!!i.paidOn && <Row title="Paid on" sub={dateLabel(i.paidOn)} />}
      </Card>
      <Card>
        <Section title="Billing details" />
        <Row
          title="From"
          sub={
            [
              profile.business || profile.name,
              profile.businessEmail || profile.email,
              profile.phone,
              profile.address,
            ]
              .filter(Boolean)
              .join('\n') || 'Business profile incomplete'
          }
        />
        <Row
          title="Bill to"
          sub={
            [c?.company, c?.name, c?.email, c?.address].filter(Boolean).join('\n') ||
            'Archived client'
          }
          onPress={live ? () => openClient(live.id) : undefined}
        />
        {p && <Row title="Project" sub={p.name} onPress={() => openProject(p.id)} />}
      </Card>
      <Card>
        <Section title="Line items" />
        {i.items.map((v) => (
          <Row
            key={v.id}
            title={v.name}
            sub={v.quantity + ' × ' + money(v.rate, i.currency)}
            end={<T>{money(lineCents(v) / 100, i.currency)}</T>}
          />
        ))}
        <Row title="Subtotal" end={<T>{money(s.subtotal, i.currency)}</T>} />
        {i.discount > 0 && (
          <Row
            title={'Discount (' + i.discount + '%)'}
            end={<T>−{money(s.discount, i.currency)}</T>}
          />
        )}
        {i.tax > 0 && (
          <Row title={'Tax (' + i.tax + '%)'} end={<T>{money(s.tax, i.currency)}</T>} />
        )}
        <Row title="Total" end={<T variant="section">{money(s.total, i.currency)}</T>} />
      </Card>
      {!!i.notes && (
        <Card>
          <Section title="Notes" />
          <T>{i.notes}</T>
        </Card>
      )}
      <View style={layout.wrap}>
        {i.status === 'Draft' && (
          <Button label="Mark as sent" icon="invoice" onPress={() => status('Sent')} />
        )}
        {i.status !== 'Paid' && (
          <Button label="Mark as paid" icon="check" onPress={() => status('Paid')} />
        )}
        <Button
          label="Edit invoice"
          icon="edit"
          secondary
          onPress={() => edit('invoice', { id })}
        />
      </View>
    </Screen>
  );
}
