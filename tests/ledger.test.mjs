import assert from 'node:assert/strict';
import test from 'node:test';
import {
  amount,
  invoiceStatus,
  lineCents,
  progress,
  series,
  totals,
  validDate,
} from '../src/services/ledger.ts';

const line = (quantity, rate) => ({ id: 'line', name: 'Design', quantity, rate });
const invoice = (status, paidOn, currency, rate) => ({
  id: 'invoice',
  status,
  paidOn,
  currency,
  issue: '2026-01-01',
  due: '2026-01-31',
  items: [line(1, rate)],
  discount: 0,
  tax: 0,
});

test('rounds each line before discount and tax, including fractional quantities', () => {
  assert.equal(lineCents(line(0.5, 20.15)), 1008);
  assert.deepEqual(totals([line(2, 100.5), line(1, 50)], 10, 15), {
    subtotal: 251,
    discount: 25.1,
    tax: 33.89,
    total: 259.79,
  });
  assert.equal(totals([line(1, 125)], 100, 20).total, 0);
});

test('counts paid invoices by payment date, in the chosen currency and calendar period', () => {
  const records = {
    invoices: [
      invoice('Paid', '2025-12-31', 'USD', 120),
      invoice('Paid', '2026-01-02', 'USD', 200),
      invoice('Paid', '2026-01-02', 'EUR', 300),
      invoice('Sent', '', 'USD', 700),
      invoice('Draft', '', 'USD', 1000),
      invoice('Paid', '2026-01-30', 'USD', 50),
    ],
    expenses: [
      { date: '2026-01-03', amount: 20.15, currency: 'USD' },
      { date: '2026-01-08', amount: 0.25, currency: 'USD' },
      { date: '2026-01-05', amount: 70, currency: 'EUR' },
    ],
  };
  const now = new Date(2026, 0, 10, 12);
  const month = series(records, 'USD', 'This month', now);
  assert.deepEqual(
    month.map((v) => [v.label, v.income, v.expense]),
    [
      ['1–7', 200, 20.15],
      ['8–10', 0, 0.25],
    ],
  );
  assert.deepEqual(
    series(records, 'USD', '3 months', now).map((v) => v.income),
    [0, 120, 200],
  );
  assert.equal(series(records, 'USD', 'This year', now).length, 1);
  assert.equal(series(records, 'EUR', 'This year', now)[0].income, 300);
  assert.equal(amount(records.invoices[0]), 120);
});

test('derives overdue status, validates calendar dates and counts task completion', () => {
  assert.equal(invoiceStatus({ status: 'Sent', due: '2000-01-01' }), 'Overdue');
  assert.equal(invoiceStatus({ status: 'Draft', due: '2000-01-01' }), 'Draft');
  assert.equal(invoiceStatus({ status: 'Paid', due: '2000-01-01' }), 'Paid');
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2025-02-29'), false);
  assert.equal(progress({ status: 'Active', tasks: [{ done: true }, { done: false }] }), 50);
  assert.equal(progress({ status: 'Active', tasks: [] }), 0);
  assert.equal(progress({ status: 'Completed', tasks: [] }), 100);
});

test('half-cent rates round before quantity multiplication', () => {
  assert.equal(lineCents(line(3, 10.075)), 3024);
  assert.equal(lineCents(line(3, 10.0749)), 3021);
  assert.equal(lineCents(line(1, 1e-7)), 0);
});

test('annual dashboard with 10000 invoices and 10000 expenses', t => {
  const invoices = Array.from({ length: 10000 }, (_, i) =>
    invoice(i % 2 ? 'Paid' : 'Sent', '2026-01-02', 'USD', 19.99));
  const expenses = Array.from({ length: 10000 }, () =>
    ({ date: '2026-12-31', amount: 0.29, currency: 'USD' }));
  const start = performance.now();
  const months = series({ invoices, expenses }, 'USD', 'This year', new Date(2026, 11, 31));
  const elapsed = performance.now() - start;
  t.diagnostic('Annual aggregation took ' + elapsed.toFixed(1) + ' ms');
  assert.equal(months.length, 12);
  assert.equal(months[0].income, 99950);
  assert.equal(months[11].expense, 2900);
  assert.ok(months.slice(1, 11).every(m => !m.income && !m.expense));
});
