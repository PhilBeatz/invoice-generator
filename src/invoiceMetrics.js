export function formatMoney(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', currencyDisplay: 'code' }).format(Number(amount) || 0);
}

function totalsByCurrency(invoices) {
  const totals = new Map();
  for (const invoice of invoices) {
    const currency = invoice.currency || 'USD';
    totals.set(currency, (totals.get(currency) || 0) + (Number(invoice.total) || 0));
  }
  return totals;
}

export function invoiceAmounts(invoices) {
  return [...totalsByCurrency(invoices)].sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amount]) => formatMoney(amount, currency)).join(' · ') || '—';
}

function calendarMonth(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
}

export function overviewPeriod(invoices, now = new Date()) {
  const month = calendarMonth(now);
  const previous = calendarMonth(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const issuedIn = (key) => invoices.filter(inv => inv.issueDate?.slice(0, 7) === key);
  const current = issuedIn(month);
  const paid = current.filter(inv => inv.status === 'paid');
  const before = totalsByCurrency(issuedIn(previous).filter(inv => inv.status === 'paid'));
  const after = totalsByCurrency(paid);
  const currencies = [...new Set([...before.keys(), ...after.keys()])].sort();
  const changes = currencies.map(currency => {
    const delta = (after.get(currency) || 0) - (before.get(currency) || 0);
    return (delta > 0 ? '+' : '') + formatMoney(delta, currency);
  });
  return { month, current, paid, comparison: changes.length ? changes.join(' · ') + ' vs. last month' : 'No paid invoices in either month' };
}

export function localDay(date = new Date()) {
  return calendarMonth(date) + '-' + String(date.getDate()).padStart(2, '0');
}

export function invoiceStatus(invoice, today = localDay()) {
  const status = invoice.status || 'draft';
  const due = invoice.dueDate?.slice(0, 10);
  if ((status === 'pending' || status === 'sent') && due && due < today) return 'overdue';
  return status;
}

export function isOutstanding(status) {
  return ['sent', 'pending', 'overdue'].includes(status);
}

export function collectionTotals(invoices) {
  let paid = 0;
  let outstanding = 0;
  let overdue = 0;
  for (const invoice of invoices) {
    const status = invoiceStatus(invoice);
    const amount = Number(invoice.total) || 0;
    if (status === 'paid') paid += amount;
    if (isOutstanding(status)) outstanding += amount;
    if (status === 'overdue') overdue += amount;
  }
  return { paid, outstanding, overdue, billed: paid + outstanding };
}
