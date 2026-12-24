import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewPeriod, invoiceAmounts, invoiceStatus, collectionTotals } from '../src/invoiceMetrics.js';

test('month comparisons use issue dates, previous December and independent currencies', () => {
  const invoices = [
    { issueDate: '2027-01-01', status: 'paid', currency: 'EUR', total: 250 },
    { issueDate: '2027-01-04', status: 'sent', currency: 'USD', total: 900 },
    { issueDate: '2026-12-31', status: 'paid', currency: 'EUR', total: 50 },
    { issueDate: '2026-12-01', status: 'paid', currency: 'USD', total: 100 },
    { issueDate: '2025-07-01', status: 'paid', currency: 'USD', total: 500 },
  ];
  const period = overviewPeriod(invoices, new Date(2027, 0, 15));
  assert.equal(period.current.length, 2);
  assert.equal(period.paid.length, 1);
  assert.equal(period.paid[0].total, 250);
  assert.match(period.comparison, /\+EUR\s200\.00/);
  assert.match(period.comparison, /-USD\s100\.00/);
  assert.match(invoiceAmounts(period.current), /EUR\s250\.00 · USD\s900\.00/);
});

test('empty months and legacy invoices without a currency remain readable', () => {
  assert.equal(invoiceAmounts([]), '—');
  assert.match(invoiceAmounts([{ total: '125.50' }]), /USD\s125\.50/);
  assert.equal(overviewPeriod([], new Date(2026, 6, 1)).comparison, 'No paid invoices in either month');
});

test('only unpaid sent or pending invoices become overdue after their due day', () => {
  const today = '2027-01-01';
  for (const status of ['sent', 'pending']) {
    assert.equal(invoiceStatus({ status, dueDate: '2026-12-31' }, today), 'overdue');
    assert.equal(invoiceStatus({ status, dueDate: today }, today), status);
    assert.equal(invoiceStatus({ status }, today), status);
  }
  for (const status of ['paid', 'draft', 'cancelled', 'overdue']) {
    assert.equal(invoiceStatus({ status, dueDate: '2026-12-31' }, today), status);
  }
});

test('billed and outstanding exclude drafts and cancellations, overdue is a subset', () => {
  const invoices = [
    { status: 'paid', total: 100 }, { status: 'sent', total: '50' },
    { status: 'pending', total: 15 }, { status: 'overdue', total: 30 },
    { status: 'draft', total: 1000 }, { status: 'cancelled', total: 2000 },
  ];
  assert.deepEqual(collectionTotals(invoices), { paid: 100, outstanding: 95, overdue: 30, billed: 195 });
});
