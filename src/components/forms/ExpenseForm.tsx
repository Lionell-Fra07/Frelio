import { uuid } from 'expo';
import { useRef, useState } from 'react';
import { Confirm, DateField, Field, Select, optionsOf } from '@/components/ui/fields';
import { Button, T, back } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';
import { iso, validDate } from '@/services/ledger';
import { categories, currencies, type Expense } from '@/types/workspace';
import { FormLayout, decimal, useDraft } from './FormLayout';
export function ExpenseForm({ expense }: { expense?: Expense }) {
  const { mutateExpense, profile, records } = useWorkspace(),
    [itemId] = useState(() => expense?.id ?? uuid.v4()),
    busy = useRef(false),
    [saving, setSaving] = useState(false),
    [failure, setFailure] = useState(''),
    [deleteFailed, setDeleteFailed] = useState(false),
    [remove, setRemove] = useState(false);
  const {
    draft: d,
    field,
    errors,
    setErrors,
  } = useDraft({
    name: expense?.name ?? '',
    currency: expense?.currency ?? profile.currency,
    amount: expense ? String(expense.amount) : '',
    category: expense?.category ?? 'Software',
    date: expense?.date ?? iso(),
    projectId: expense?.projectId ?? '',
  });
  async function submit(item: Expense, deleting = false) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFailure('');
    setDeleteFailed(false);
    const message = await mutateExpense(item, deleting ? 'delete' : expense ? 'edit' : 'create');
    busy.current = false;
    setSaving(false);
    if (message) {
      setDeleteFailed(deleting);
      setFailure(message);
    } else back('/finances');
  }
  function save() {
    const e: Record<string, string> = {};
    if (!d.name.trim()) e.name = 'Enter a description.';
    if (!(decimal(d.amount) > 0))
      e.amount = 'Enter an amount above zero, with up to two decimal places.';
    if (!validDate(d.date)) e.date = 'Select an expense date.';
    setErrors(e);
    if (Object.keys(e).length) return;
    return submit({ ...d, id: itemId, name: d.name.trim(), amount: decimal(d.amount) });
  }
  return (
    <FormLayout
      title={expense ? 'Edit expense' : 'Add expense'}
      save={save}
      saving={saving}
      label={expense ? 'Save changes' : 'Add expense'}
      error={Object.values(errors).some(Boolean)}
      extra={
        expense && (
          <Button label="Delete expense" icon="trash" danger onPress={() => setRemove(true)} />
        )
      }
    >
      {!!failure && <T accessibilityRole="alert">{failure}</T>}
      {deleteFailed && expense && (
        <Button label="Retry deletion" danger onPress={() => submit(expense, true)} />
      )}
      <Field
        label="Description"
        value={d.name}
        onChangeText={(v) => field('name', v)}
        error={errors.name}
      />
      <Field
        label="Amount"
        placeholder="0.00"
        value={d.amount}
        keyboardType="decimal-pad"
        onChangeText={(v) => field('amount', v)}
        error={errors.amount}
      />
      <Select
        label="Currency"
        value={d.currency}
        options={optionsOf(currencies)}
        onChange={(v) => field('currency', v as Expense['currency'])}
      />
      <Select
        label="Category"
        value={d.category}
        options={optionsOf(categories)}
        onChange={(v) => field('category', v as Expense['category'])}
      />
      <DateField
        label="Expense date"
        value={d.date}
        onChange={(v) => field('date', v)}
        error={errors.date}
      />
      <Select
        label="Linked project"
        value={d.projectId}
        options={[{ id: '', name: 'No project' }, ...records.projects]}
        onChange={(v) => field('projectId', v)}
      />
      {remove && expense && (
        <Confirm
          title="Delete expense?"
          body={'Remove “' + expense.name + '” from your financial records?'}
          close={() => setRemove(false)}
          onConfirm={() => {
            setRemove(false);
            return submit(expense, true);
          }}
        />
      )}
    </FormLayout>
  );
}
