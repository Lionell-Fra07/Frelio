import { useState } from 'react';
import { View } from 'react-native';
import { useWorkspace } from '@/services/workspace';
import {
  amount,
  clientName,
  invoiceStatus,
  iso,
  money,
  series,
  type Period,
} from '@/services/ledger';
import { edit } from '@/services/navigation';
import { categories } from '@/types/workspace';
import {
  Button,
  Card,
  Choices,
  Empty,
  Header,
  ListScreen,
  Row,
  Screen,
  Section,
  T,
  layout,
} from '@/components/ui/primitives';
import { Search } from '@/components/ui/fields';
import { RevenueChart } from '@/components/dashboard/RevenueChart';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { InvoiceCard, ExpenseCard } from '@/components/records/FinanceRows';
export default function Finances() {
  const { records, profile, state } = useWorkspace(),
    [tab, setTab] = useState('Overview'),
    [period, setPeriod] = useState<Period>('6 months');
  const [q, setQ] = useState(''),
    [filter, setFilter] = useState('All');
  const currency = profile.currency,
    invoices = records.invoices,
    expenses = records.expenses;
  const changeTab = (v: string) => {
    setTab(v);
    setFilter('All');
    setQ('');
  };
  const header = (
    <>
      <Header
        eyebrow={state.mode === 'demo' ? 'Demo workspace' : 'My workspace'}
        title="Finances"
        subtitle="Income, invoices and business spending."
      />
      <Choices options={['Overview', 'Invoices', 'Expenses']} value={tab} onChange={changeTab} />
    </>
  );
  const clear = () => {
    setQ('');
    setFilter('All');
  };
  if (tab === 'Invoices') {
    const visible = invoices
      .filter(
        (i) =>
          (filter === 'All' || invoiceStatus(i) === filter) &&
          (i.number + ' ' + clientName(records, i.clientId))
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
      )
      .sort((a, b) => b.issue.localeCompare(a.issue) || b.number.localeCompare(a.number));
    return (
      <ListScreen
        grid
        data={visible}
        header={
          <>
            {header}
            <Button icon="plus" label="Create invoice" onPress={() => edit('invoice')} />
            <Search value={q} onChange={setQ} placeholder="Search invoice number or client" />
            <Choices
              options={['All', 'Draft', 'Sent', 'Paid', 'Overdue']}
              value={filter}
              onChange={setFilter}
            />
          </>
        }
        render={(i) => <InvoiceCard invoice={i} />}
        empty={
          <Empty
            icon="invoice"
            title={invoices.length ? 'No matching invoices' : 'No invoices yet'}
            body="Create an invoice or adjust your search."
            action={invoices.length ? 'Clear filters' : 'Create invoice'}
            onPress={() => (invoices.length ? clear() : edit('invoice'))}
          />
        }
      />
    );
  }
  if (tab === 'Expenses') {
    const visible = expenses
      .filter(
        (e) =>
          (filter === 'All' || e.category === filter) &&
          e.name.toLowerCase().includes(q.trim().toLowerCase()),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    return (
      <ListScreen
        data={visible}
        header={
          <>
            {header}
            <Button icon="plus" label="Add expense" onPress={() => edit('expense')} />
            <Search value={q} onChange={setQ} placeholder="Search expenses" />
            <Choices options={['All', ...categories]} value={filter} onChange={setFilter} />
          </>
        }
        render={(e) => <ExpenseCard expense={e} />}
        empty={
          <Empty
            icon="expense"
            title={expenses.length ? 'No matching expenses' : 'No expenses yet'}
            body="Track business purchases in their original currency."
            action={expenses.length ? 'Clear filters' : 'Add expense'}
            onPress={() => (expenses.length ? clear() : edit('expense'))}
          />
        }
      />
    );
  }
  const data = series(records, currency, period),
    income = data.reduce((n, v) => n + v.income, 0),
    cost = data.reduce((n, v) => n + v.expense, 0);
  const month = series(records, currency, 'This month').reduce((n, v) => n + v.expense, 0);
  const unpaid = invoices.filter((i) => i.status === 'Sent' && i.currency === currency),
    late = unpaid.filter((i) => invoiceStatus(i) === 'Overdue');
  const spend = expenses.filter(
    (e) => e.currency === currency && e.date >= data[0].from && e.date <= iso(),
  );
  const largest = categories
    .map((category) => ({
      category,
      value: spend.filter((e) => e.category === category).reduce((n, e) => n + e.amount, 0),
    }))
    .sort((a, b) => b.value - a.value)[0];
  return (
    <Screen>
      {header}
      <RevenueChart period={period} setPeriod={setPeriod} expenses />
      <View style={[layout.wrap, { alignItems: 'stretch' }]}>
        <MetricCard
          icon="finance"
          label="Net earnings"
          value={money(income - cost, currency)}
          note={period}
        />
        <MetricCard
          icon="invoice"
          tone="amber"
          label="Outstanding invoices"
          value={money(
            unpaid.reduce((n, i) => n + amount(i), 0),
            currency,
          )}
          note={unpaid.length + ' awaiting payment'}
        />
        <MetricCard
          icon="expense"
          tone="blue"
          label="Monthly expenses"
          value={money(month, currency)}
          note="This calendar month"
        />
      </View>
      <Card>
        <Section title="Financial insights" />
        <T muted variant="small">
          Figures shown in {currency}. Other currencies stay in their original records.
        </T>
        <Row
          icon="time"
          title={late.length + ' overdue invoices'}
          sub="Outstanding in your selected currency"
          onPress={() => {
            changeTab('Invoices');
            setFilter('Overdue');
          }}
        />
        {largest.value > 0 && (
          <Row
            icon="expense"
            title={largest.category + ' is your largest expense category'}
            sub={money(largest.value, currency) + ' · ' + period}
          />
        )}
      </Card>
      <View style={layout.wrap}>
        <Button label="Create invoice" icon="invoice" onPress={() => edit('invoice')} />
        <Button label="Add expense" secondary icon="expense" onPress={() => edit('expense')} />
      </View>
    </Screen>
  );
}
