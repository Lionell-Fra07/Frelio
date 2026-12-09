import { useState } from 'react';
import { Confirm, DateField, Field, Select, optionsOf } from '@/components/ui/fields';
import { Button, back } from '@/components/ui/primitives';
import { useWorkspace, upsert } from '@/services/workspace';
import { id, iso, validDate } from '@/services/ledger';
import { categories, currencies, type Expense } from '@/types/workspace';
import { FormLayout, decimal, useDraft } from './FormLayout';
export function ExpenseForm({ expense }: { expense?: Expense }) {
  const { change, profile, records } = useWorkspace(),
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
  function save() {
    const e: Record<string, string> = {};
    if (!d.name.trim()) e.name = 'Enter a description.';
    if (!(decimal(d.amount) > 0))
      e.amount = 'Enter an amount above zero, with up to two decimal places.';
    if (!validDate(d.date)) e.date = 'Select an expense date.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const item = { ...d, id: expense?.id ?? id(), name: d.name.trim(), amount: decimal(d.amount) };
    change(
      (r) => ({ ...r, expenses: upsert(r.expenses, item) }),
      'expense',
      expense ? 'Expense updated' : 'Expense added',
    );
    back('/finances');
  }
  return (
    <FormLayout
      title={expense ? 'Edit expense' : 'Add expense'}
      save={save}
      label={expense ? 'Save changes' : 'Add expense'}
      error={Object.values(errors).some(Boolean)}
      extra={
        expense && (
          <Button label="Delete expense" icon="trash" danger onPress={() => setRemove(true)} />
        )
      }
    >
      <Field
        label="Description"
        value={d.name}
        onChangeText={(v) => field('name', v)}
        error={errors.name}
      />
      <Field
        label="Amount"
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
            change(
              (r) => ({ ...r, expenses: r.expenses.filter((v) => v.id !== expense.id) }),
              'expense',
              'Expense deleted',
            );
            back('/finances');
          }}
        />
      )}
    </FormLayout>
  );
}
