import { useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Card,
  Empty,
  IconButton,
  Row,
  Section,
  T,
  back,
  layout,
} from '@/components/ui/primitives';
import { DateField, Field, Select, optionsOf } from '@/components/ui/fields';
import { useWorkspace, upsert } from '@/services/workspace';
import { id, iso, offsetDate, validDate, totals, money } from '@/services/ledger';
import { edit } from '@/services/navigation';
import { currencies, type Invoice } from '@/types/workspace';
import { FormLayout, decimal, useDraft } from './FormLayout';
const newLine = () => ({ id: id(), name: '', quantity: '1', rate: '' });
export function InvoiceForm({
  invoice,
  clientId,
  projectId,
}: {
  invoice?: Invoice;
  clientId?: string;
  projectId?: string;
}) {
  const { records, profile, change } = useWorkspace();
  const next =
    1 + Math.max(1000, ...records.invoices.map((i) => Number(i.number.match(/(\d+)$/)?.[1] ?? 0)));
  const {
    draft: d,
    field,
    errors,
    setErrors,
  } = useDraft({
    number: invoice?.number ?? profile.prefix + '-' + next,
    clientId: invoice?.clientId ?? clientId ?? '',
    projectId: invoice?.projectId ?? projectId ?? '',
    currency: invoice?.currency ?? profile.currency,
    issue: invoice?.issue ?? iso(),
    due: invoice?.due ?? offsetDate(Number(profile.terms)),
    discount: String(invoice?.discount ?? ''),
    tax: String(invoice?.tax ?? ''),
    notes: invoice?.notes ?? profile.invoiceNotes,
  });
  const [lines, setLines] = useState(() =>
    invoice
      ? invoice.items.map((i) => ({ ...i, quantity: String(i.quantity), rate: String(i.rate) }))
      : [newLine()],
  );
  const items = lines.map((l) => ({
    ...l,
    name: l.name.trim(),
    quantity: decimal(l.quantity, 3),
    rate: decimal(l.rate),
  }));
  const discount = decimal(d.discount || '0'),
    tax = decimal(d.tax || '0');
  const summary = totals(
    items.map((i) => ({ ...i, quantity: i.quantity || 0, rate: i.rate || 0 })),
    Math.min(discount || 0, 100),
    Math.min(tax || 0, 100),
  );
  const updateLine = (key: string, field: 'name' | 'quantity' | 'rate', value: string) =>
    setLines((list) => list.map((l) => (l.id === key ? { ...l, [field]: value } : l)));
  function save(status: Invoice['status']) {
    const e: Record<string, string> = {};
    if (
      !d.number.trim() ||
      records.invoices.some(
        (i) => i.id !== invoice?.id && i.number.toLowerCase() === d.number.trim().toLowerCase(),
      )
    )
      e.number = 'Enter a unique invoice number.';
    if (
      !records.clients.some((c) => c.id === d.clientId) &&
      !(invoice?.billingClient && invoice.clientId === d.clientId)
    )
      e.clientId = 'Choose a client.';
    if (!validDate(d.issue)) e.issue = 'Select an issue date.';
    if (!validDate(d.due) || d.due < d.issue)
      e.due = 'Choose a due date on or after the issue date.';
    if (!Number.isFinite(discount) || discount > 100)
      e.discount = 'Enter a percentage from 0 to 100.';
    if (!Number.isFinite(tax) || tax > 100) e.tax = 'Enter a percentage from 0 to 100.';
    items.forEach((i) => {
      if (!i.name) e[i.id + 'name'] = 'Describe the item.';
      if (!(i.quantity > 0))
        e[i.id + 'quantity'] = 'Enter a quantity above zero (up to 3 decimals).';
      if (!Number.isFinite(i.rate))
        e[i.id + 'rate'] = 'Enter a non-negative rate with up to 2 decimals.';
    });
    if (!Number.isSafeInteger(Math.round(summary.total * 100)))
      e.total = 'Invoice total exceeds the supported range.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Invoice = {
      ...d,
      number: d.number.trim(),
      id: invoice?.id ?? id(),
      items,
      discount,
      tax,
      status,
      paidOn: invoice?.paidOn ?? '',
      billingClient: records.clients.find((c) => c.id === d.clientId) ?? invoice?.billingClient,
    };
    change(
      (r) => ({ ...r, invoices: upsert(r.invoices, item) }),
      'invoice',
      invoice
        ? 'Invoice updated'
        : status === 'Draft'
          ? 'Invoice draft saved'
          : 'Invoice marked as sent',
    );
    back('/finances');
  }
  const clients = [...records.clients];
  if (invoice?.billingClient && !clients.some((c) => c.id === invoice.billingClient?.id))
    clients.push(invoice.billingClient);
  return (
    <FormLayout
      title={invoice ? 'Edit invoice' : 'Create invoice'}
      save={() => save(invoice?.status ?? 'Draft')}
      label={invoice ? 'Save changes' : 'Save draft'}
      error={Object.values(errors).some(Boolean)}
      extra={
        !invoice &&
        clients.length > 0 && <Button secondary label="Save as sent" onPress={() => save('Sent')} />
      }
    >
      {!clients.length && (
        <Empty
          title="Add your first client"
          body="Invoices need a billing contact. Add one, then return to this draft."
          icon="client"
          action="Add client"
          onPress={() => edit('client')}
        />
      )}
      <Field
        label="Invoice number"
        value={d.number}
        onChangeText={(v) => field('number', v)}
        error={errors.number}
      />
      <Select
        label="Bill to"
        value={d.clientId}
        options={clients.map((c) => ({ id: c.id, name: c.company || c.name }))}
        error={errors.clientId}
        onChange={(v) => {
          field('clientId', v);
          field('projectId', '');
        }}
      />
      <Select
        label="Linked project"
        value={d.projectId}
        options={[
          { id: '', name: 'No project' },
          ...records.projects.filter((p) => p.clientId === d.clientId),
        ]}
        onChange={(v) => field('projectId', v)}
      />
      <Select
        label="Currency"
        value={d.currency}
        options={optionsOf(currencies)}
        onChange={(v) => field('currency', v as Invoice['currency'])}
      />
      <DateField
        label="Issue date"
        value={d.issue}
        onChange={(v) => field('issue', v)}
        error={errors.issue}
      />
      <DateField
        label="Due date"
        value={d.due}
        onChange={(v) => field('due', v)}
        error={errors.due}
      />
      <Section title="Line items" />
      {lines.map((l, i) => (
        <Card key={l.id}>
          <View style={layout.between}>
            <T variant="heading">Item {i + 1}</T>
            {lines.length > 1 && (
              <IconButton
                label={'Remove item ' + (i + 1)}
                icon="trash"
                onPress={() => setLines((a) => a.filter((v) => v.id !== l.id))}
              />
            )}
          </View>
          <Field
            label="Item description"
            value={l.name}
            onChangeText={(v) => updateLine(l.id, 'name', v)}
            error={errors[l.id + 'name']}
          />
          <Field
            label="Quantity"
            keyboardType="decimal-pad"
            value={l.quantity}
            onChangeText={(v) => updateLine(l.id, 'quantity', v)}
            error={errors[l.id + 'quantity']}
          />
          <Field
            label="Rate"
            keyboardType="decimal-pad"
            value={l.rate}
            onChangeText={(v) => updateLine(l.id, 'rate', v)}
            error={errors[l.id + 'rate']}
          />
        </Card>
      ))}
      <Button
        label="Add line item"
        icon="plus"
        secondary
        onPress={() => setLines((a) => [...a, newLine()])}
      />
      <Field
        label="Discount (%)"
        keyboardType="decimal-pad"
        placeholder="0"
        value={d.discount}
        onChangeText={(v) => field('discount', v)}
        error={errors.discount}
      />
      <Field
        label="Tax (%)"
        keyboardType="decimal-pad"
        placeholder="0"
        value={d.tax}
        onChangeText={(v) => field('tax', v)}
        error={errors.tax}
      />
      <Field
        label="Invoice notes"
        multiline
        value={d.notes}
        onChangeText={(v) => field('notes', v)}
      />
      <Card>
        <Row title="Subtotal" end={<T>{money(summary.subtotal, d.currency)}</T>} />
        <Row title="Discount" end={<T>−{money(summary.discount, d.currency)}</T>} />
        <Row title="Tax" end={<T>{money(summary.tax, d.currency)}</T>} />
        <Row
          title={'Total · ' + d.currency}
          end={<T variant="section">{money(summary.total, d.currency)}</T>}
        />
        {errors.total && <T>{errors.total}</T>}
      </Card>
    </FormLayout>
  );
}
