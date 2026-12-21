import { ExpenseStatus, InvoiceStatus } from '@/components/InvoiceStatus';
import { useState } from 'react';
import { View } from 'react-native';
import { useWorkspace } from '@/services/workspace';
import {
  amount,
  invoiceClientName,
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
  const {
      records,
      retryExpenseImport,
      retryInvoiceImport,
      expensesLoading,
      expensesError,
      invoicesLoading,
      invoicesError,
      profile,
      state,
    } = useWorkspace(),
    [tab, setTab] = useState('Overview'),
    [period, setPeriod] = useState<Period>('6 months');
  const [fromOverdueInsight, setFromOverdueInsight] = useState(false);
  const [q, setQ] = useState(''),
    [filter, setFilter] = useState('All');
  const currency = profile.currency,
    invoices = records.invoices,
    expenses = records.expenses;
  const changeTab = (v: string) => {
    setTab(v);
    setFilter('All');
    setFromOverdueInsight(false);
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
      {state.mode === 'personal' &&
        tab !== 'Invoices' &&
        !expensesLoading &&
        !!state.expenseReview?.length && (
          <Card>
            <T>Device expenses excluded from totals pending review</T>
            {state.expenseReview.map(({ expense, reason }, index) => (
              <T key={index}>
                {expense.date} · {expense.name} · {expense.currency} {expense.amount} · {reason}
              </T>
            ))}
            {state.expenseReview.some((r) => r.unresolvedProject) && (
              <Button secondary label="Retry expense import" onPress={retryExpenseImport} />
            )}
          </Card>
        )}
      {state.mode === 'personal' &&
        !invoicesLoading &&
        !!state.invoiceReview?.length &&
        tab !== 'Expenses' && (
          <Card>
            <T variant="heading">Local invoices awaiting review</T>
            <T muted>These copies are saved on this device and excluded from totals.</T>
            {state.invoiceReview.map(({ invoice, reason }, index) => (
              <Row key={index} title={invoice.number} sub={reason} />
            ))}
            <Button secondary label="Retry invoice import" onPress={retryInvoiceImport} />
          </Card>
        )}
    </>
  );
  const clear = () => {
    setQ('');
    setFilter('All');
    setFromOverdueInsight(false);
  };
  const hasExpenses = !expensesLoading && !expensesError;
  const hasInvoices = !invoicesLoading && !invoicesError;
  if (tab === 'Expenses' && !hasExpenses)
    return (
      <Screen refresh>
        {header}
        <ExpenseStatus />
      </Screen>
    );
  if (tab === 'Invoices' && !hasInvoices)
    return (
      <Screen refresh>
        {header}
        <InvoiceStatus />
      </Screen>
    );
  if (tab === 'Invoices') {
    const visible = invoices
      .filter(
        (i) =>
          (!fromOverdueInsight || i.currency === currency) &&
          (filter === 'All' || invoiceStatus(i) === filter) &&
          (i.number + ' ' + invoiceClientName(records, i))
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
            {!!invoices.length && (
              <>
                <Button icon="plus" label="Create invoice" onPress={() => edit('invoice')} />
                <Search value={q} onChange={setQ} placeholder="Search invoice number or client" />
                <Choices
                  options={['All', 'Draft', 'Sent', 'Paid', 'Overdue']}
                  value={filter}
                  onChange={(value) => {
                    setFromOverdueInsight(false);
                    setFilter(value);
                  }}
                />
              </>
            )}
            {fromOverdueInsight && <T muted>Showing overdue invoices in {currency}.</T>}
          </>
        }
        render={(i) => <InvoiceCard invoice={i} />}
        empty={
          <Empty
            icon="invoice"
            title={invoices.length ? 'No matching invoices' : 'No invoices yet'}
            body={
              invoices.length
                ? 'Try a different client or status.'
                : 'Draft your first invoice and follow it through to payment.'
            }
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
            {!!expenses.length && (
              <>
                <Button icon="plus" label="Add expense" onPress={() => edit('expense')} />
                <Search value={q} onChange={setQ} placeholder="Search expenses" />
                <Choices options={['All', ...categories]} value={filter} onChange={setFilter} />
              </>
            )}
          </>
        }
        render={(e) => <ExpenseCard expense={e} />}
        empty={
          <Empty
            icon="expense"
            title={expenses.length ? 'No matching expenses' : 'No expenses yet'}
            body={
              expenses.length
                ? 'Try another category or description.'
                : 'Record a business purchase in its original currency.'
            }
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
    <Screen refresh>
      {header}
      {hasInvoices ? (
        <RevenueChart period={period} setPeriod={setPeriod} expenses={hasExpenses} />
      ) : (
        <InvoiceStatus />
      )}
      {!hasExpenses && <ExpenseStatus />}
      <View style={[layout.wrap, { alignItems: 'stretch' }]}>
        <MetricCard
          icon="finance"
          label="Net earnings"
          value={hasInvoices && hasExpenses ? money(income - cost, currency) : '—'}
          note={hasInvoices && hasExpenses ? period : 'Unavailable'}
        />
        <MetricCard
          icon="invoice"
          tone="amber"
          label="Outstanding invoices"
          onPress={() => changeTab('Invoices')}
          value={
            hasInvoices
              ? money(
                  unpaid.reduce((n, i) => n + amount(i), 0),
                  currency,
                )
              : '—'
          }
          note={hasInvoices ? unpaid.length + ' awaiting payment' : 'Unavailable'}
        />
        <MetricCard
          icon="expense"
          tone="blue"
          label="Monthly expenses"
          onPress={() => changeTab('Expenses')}
          value={hasExpenses ? money(month, currency) : '—'}
          note={hasExpenses ? 'This calendar month' : 'Unavailable'}
        />
      </View>
      <Card>
        <Section title="Financial insights" />
        <T muted variant="small">
          Figures shown in {currency}. Other currencies stay in their original records.
        </T>
        {hasInvoices && (
          <Row
            icon="time"
            title={late.length + ' overdue invoices'}
            sub="Outstanding in your selected currency"
            onPress={() => {
              changeTab('Invoices');
              setFilter('Overdue');
              setFromOverdueInsight(true);
            }}
          />
        )}
        {hasExpenses && largest.value > 0 && (
          <Row
            icon="expense"
            title={largest.category + ' is your largest expense category'}
            sub={money(largest.value, currency) + ' · ' + period}
          />
        )}
      </Card>
      <View style={layout.wrap}>
        {hasInvoices && (
          <Button label="Create invoice" icon="invoice" onPress={() => edit('invoice')} />
        )}
        {hasExpenses && (
          <Button label="Add expense" secondary icon="expense" onPress={() => edit('expense')} />
        )}
      </View>
    </Screen>
  );
}
