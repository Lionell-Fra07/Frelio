import { feedback } from '@/components/ui/feedback';
import { ChangedValue } from '@/components/ui/motion';
import { useState } from 'react';
import { InvoiceStatus } from '@/components/InvoiceStatus';
import { Confirm } from '@/components/ui/fields';
import type { Invoice } from '@/types/workspace';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { dateLabel, invoiceStatus, iso, money, totals, lineCents } from '@/services/ledger';
import { edit, openClient, openProject } from '@/services/navigation';
import {
  back,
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
    { state, records, profile, mutateInvoice, invoicesLoading, invoicesError, notify } = useWorkspace(),
    i = records.invoices.find((v) => v.id === id);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [confirm, setConfirm] = useState(false);
  if (invoicesLoading || invoicesError) return <InvoiceStatus detail />;
  if (!i) return <Missing />;
  const live = records.clients.find((c) => c.id === i.clientId),
    c = i.billingClient ?? live,
    p = records.projects.find((p) => p.id === i.projectId),
    s = totals(i.items, i.discount, i.tax);
  const save = async (invoice: Invoice, action: 'edit' | 'delete') => {
    if (busy) return;
    setConfirm(false);
    setBusy(true);
    setFailure('');
    const error = await mutateInvoice(invoice, action);
    setBusy(false);
    if (error) setFailure(error);
    else if (action === 'delete') back('/finances');
  };
  const status = (value: 'Sent' | 'Paid') => {
    if (value === 'Paid' && i.issue > iso()) {
      feedback('warning');
      notify('The issue date is in the future. Update it before recording payment.');
      return;
    }
    return save({ ...i, status: value, paidOn: value === 'Paid' ? iso() : '' }, 'edit');
  };
  return (
    <Screen detail>
      <Back fallback="/finances" />
      <Header title={i.number} eyebrow="Invoice" action={<Badge value={invoiceStatus(i)} />} />
      <Card>
        <T variant="micro" muted>
          TOTAL INVOICE · {i.currency}
        </T>
        <ChangedValue value={money(s.total, i.currency)}>
          <T variant="value" adjustsFontSizeToFit numberOfLines={1}>{money(s.total, i.currency)}</T>
        </ChangedValue>
        <Row icon="calendar" title="Issued" sub={dateLabel(i.issue)} />
        <Row icon="time" title="Due" sub={dateLabel(i.due)} />
        {!!i.paidOn && <Row icon="check" title="Paid on" sub={dateLabel(i.paidOn)} />}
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
            [c?.company, c?.name, c?.email, c?.phone, c?.address].filter(Boolean).join('\n') ||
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
            end={<T style={{ fontVariant: ['tabular-nums'], textAlign: 'right' }}>{money(lineCents(v) / 100, i.currency)}</T>}
          />
        ))}
        <Row title="Subtotal" end={<T style={{ fontVariant: ['tabular-nums'], textAlign: 'right' }}>{money(s.subtotal, i.currency)}</T>} />
        {i.discount > 0 && (
          <Row
            title={'Discount (' + i.discount + '%)'}
            end={<T style={{ fontVariant: ['tabular-nums'], textAlign: 'right' }}>−{money(s.discount, i.currency)}</T>}
          />
        )}
        {i.tax > 0 && (
          <Row title={'Tax (' + i.tax + '%)'} end={<T style={{ fontVariant: ['tabular-nums'], textAlign: 'right' }}>{money(s.tax, i.currency)}</T>} />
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
          <Button disabled={busy} label="Mark as sent" icon="invoice" onPress={() => status('Sent')} />
        )}
        {i.status !== 'Paid' && state.mode==='personal' && <T muted>Marking paid records the full amount today and permanently locks the invoice. Marking sent only changes its status.</T>}
        {i.status !== 'Paid' && (
          <Button disabled={busy} label="Mark as paid" icon="check" onPress={() => status('Paid')} />
        )}
        {i.status==='Paid' && state.mode==='personal' ? <T muted>Paid invoices are locked. Keep the original and contact support for a documented correction. Do not record the same payment twice.</T> : <>
        <Button
          disabled={busy}
          label="Edit invoice"
          icon="edit"
          secondary
          onPress={() => edit('invoice', { id })}
        />
        <Button disabled={busy} danger label="Delete invoice" onPress={() => setConfirm(true)} /></>}
      </View>
      {!!failure && <T accessibilityRole="alert">{failure}</T>}
      {confirm && <Confirm title="Delete invoice?" body="This removes the invoice and its line items."
        close={() => setConfirm(false)} onConfirm={() => save(i, 'delete')} />}
    </Screen>
  );
}
