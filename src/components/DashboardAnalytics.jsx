import React, { useState, useEffect } from 'react';
import { formatMoney, invoiceStatus, collectionTotals, isOutstanding, localDay } from '../invoiceMetrics';
import { loadDashboardSummary, useDashboardRecords } from './useDashboardRecords';
import DashboardLoadState from './DashboardLoadState';

// ── Mini Sparkline SVG Component ──
function Sparkline({ data, color = '#10b981', width = 120, height = 40 }) {
  if (!data || data.length < 2) {
    // Flat line if no data
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke={color} strokeWidth="2" strokeOpacity="0.4" />
      </svg>
    );
  }

  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const padding = 4;
  const chartH = height - padding * 2;
  const step = (width - padding * 2) / (data.length - 1);

  const points = data.map((v, i) => {
    const x = padding + i * step;
    const y = padding + chartH - ((v - min) / range) * chartH;
    return `${x},${y}`;
  }).join(' ');

  // Area fill
  const firstX = padding;
  const lastX = padding + (data.length - 1) * step;
  const areaPath = `M${firstX},${height} L${points.split(' ').map(p => p).join(' L')} L${lastX},${height} Z`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#grad-${color.replace('#', '')})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── Mini Bar Chart SVG Component ──
function BarChart({ data, labels, colors: barColors, width = '100%', height = 200 }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data, 1);
  const plotHeight = height - 44;

  return (
    <div style={{ width, height, display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '0 4px' }}>
        {data.map((val, i) => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '11px', fontWeight: '600', color: barColors?.[i] || '#10b981' }}>
              {val > 0 ? val : ''}
            </span>
            <div style={{
              width: '100%',
              maxWidth: '40px',
              height: (Math.max(0, val) / max) * plotHeight,
              background: barColors?.[i] || '#10b981',
              borderRadius: '4px 4px 0 0',
              transition: 'height 0.3s ease',
            }} />
          </div>
        ))}
      </div>
      {labels && (
        <div style={{ display: 'flex', gap: '4px', padding: '6px 4px 0' }}>
          {labels.map((l, i) => (
            <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: '10px', color: '#8b949e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Horizontal Progress Bar ──
function ProgressBar({ label, value, total, color, formatValue }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div style={{ marginBottom: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
        <span style={{ fontSize: '13px', color: '#e6edf3', fontWeight: '500' }}>{label}</span>
        <span style={{ fontSize: '13px', color: '#8b949e' }}>{formatValue ? formatValue(value) : value} ({pct.toFixed(0)}%)</span>
      </div>
      <div style={{ height: '6px', background: '#21262d', borderRadius: '3px', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: '3px', transition: 'width 0.4s ease' }} />
      </div>
    </div>
  );
}


export default function DashboardAnalytics({ darkMode = true }) {
  const { data, state, retry } = useDashboardRecords(loadDashboardSummary);
  const [chosenCurrency, setChosenCurrency] = useState('');
  const [dateRange, setDateRange] = useState('30');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const colors = darkMode ? {
    bg: '#0d1117',
    bgCard: '#161b22',
    bgInput: '#21262d',
    text: '#e6edf3',
    textMuted: '#8b949e',
    border: '#30363d',
    accent: '#3b82f6',
    green: '#10b981',
    yellow: '#f59e0b',
    red: '#ef4444',
    orange: '#f97316',
  } : {
    bg: '#f1f5f9',
    bgCard: '#ffffff',
    bgInput: '#f8fafc',
    text: '#1f2937',
    textMuted: '#6b7280',
    border: '#e5e7eb',
    accent: '#3b82f6',
    green: '#10b981',
    yellow: '#f59e0b',
    red: '#ef4444',
    orange: '#f97316',
  };

  if (state !== 'ready') return <DashboardLoadState state={state} retry={retry} label="analytics" />;
  const [records, customers] = data;
  const currencies = [...new Set(records.map(inv => inv.currency || 'USD'))].sort();
  const currency = currencies.includes(chosenCurrency) ? chosenCurrency : currencies[0] || 'USD';
  const invoices = records.filter(inv => (inv.currency || 'USD') === currency)
    .map(inv => ({ ...inv, status: invoiceStatus(inv) }));

  const now = new Date();
  const daysBack = Number(dateRange);
  const today = localDay(now);
  function daysAgo(days) {
    return localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  }
  const firstDay = daysAgo(daysBack - 1);
  const previousFirstDay = daysAgo(daysBack * 2 - 1);
  const invoiceDay = inv => inv.issueDate?.slice(0, 10) || '';
  const customerDay = customer => customer.createdAt ? localDay(new Date(customer.createdAt)) : '';
  const inPeriod = day => day >= firstDay && day <= today;
  const inPrevious = day => day >= previousFirstDay && day < firstDay;
  const currentInvoices = invoices.filter(inv => inPeriod(invoiceDay(inv)));
  const prevInvoices = invoices.filter(inv => inPrevious(invoiceDay(inv)));
  const currentCustomers = customers.filter(customer => inPeriod(customerDay(customer)));
  const prevCustomers = customers.filter(customer => inPrevious(customerDay(customer)));

  // ── KPI Calculations ──
  const totalInvoices = currentInvoices.length;
  const prevTotalInvoices = prevInvoices.length;

  const totals = collectionTotals(currentInvoices);
  const totalSales = totals.paid;
  const prevTotalSales = collectionTotals(prevInvoices).paid;

  const activeCustomers = currentCustomers.length;
  const prevActiveCustomers = prevCustomers.length;

  const averageValue = items => items.length
    ? items.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0) / items.length
    : null;
  const avgInvoiceValue = averageValue(currentInvoices);
  const prevAvgValue = averageValue(prevInvoices);

  const calcChange = (curr, prev) => {
    if (curr === null || prev === null) return null;
    if (prev === 0 && curr === 0) return 0;
    if (prev === 0) return null;
    return ((curr - prev) / prev) * 100;
  };

  // ── Sparkline Data (daily aggregation) ──
  const getDailyData = (items, valueField = null, getDay = invoiceDay) => {
    const buckets = {};
    const days = Math.min(daysBack, 30);
    for (let i = 0; i < days; i++) {
      const key = daysAgo(days - 1 - i);
      buckets[key] = 0;
    }
    items.forEach(item => {
      const d = getDay(item);
      if (buckets[d] !== undefined) {
        buckets[d] += valueField ? (parseFloat(item[valueField]) || 0) : 1;
      }
    });
    return Object.values(buckets);
  };

  const invoiceSparkline = getDailyData(currentInvoices);
  const salesSparkline = getDailyData(currentInvoices.filter(i => i.status === 'paid'), 'total');
  const customerSparkline = getDailyData(currentCustomers, null, customerDay);
  // ── Status Breakdown ──
  const statusCounts = {};
  const statusAmounts = {};
  currentInvoices.forEach(inv => {
    const s = inv.status || 'draft';
    statusCounts[s] = (statusCounts[s] || 0) + 1;
    statusAmounts[s] = (statusAmounts[s] || 0) + (parseFloat(inv.total) || 0);
  });

  const statusConfig = [
    { key: 'paid', label: 'Paid', color: colors.green },
    { key: 'sent', label: 'Sent', color: colors.accent },
    { key: 'pending', label: 'Pending', color: colors.yellow },
    { key: 'overdue', label: 'Overdue', color: colors.orange },
    { key: 'draft', label: 'Draft', color: colors.textMuted },
    { key: 'cancelled', label: 'Cancelled', color: colors.red },
  ];

  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const month = localDay(date).slice(0, 7);
    const issued = invoices.filter(inv => invoiceDay(inv).startsWith(month));
    return {
      label: date.toLocaleString('default', { month: 'short' }),
      count: issued.length,
      paid: collectionTotals(issued).paid,
    };
  });

  // ── Top Customers ──
  const topCustomers = (() => {
    const map = Object.create(null);
    currentInvoices.filter(inv => inv.status === 'paid' || isOutstanding(inv.status)).forEach(inv => {
      const name = inv.customerName || 'Unknown';
      if (!map[name]) map[name] = { name, count: 0, total: 0 };
      map[name].count++;
      map[name].total += parseFloat(inv.total) || 0;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 5);
  })();

  // ── Collection Rate ──
  const collectionRate = totals.billed > 0 ? (totalSales / totals.billed) * 100 : null;
  const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });
  const selectedDates = dateFormat.formatRange(new Date(firstDay + 'T00:00:00'), now);
  const trendDates = monthFormat.formatRange(new Date(now.getFullYear(), now.getMonth() - 5, 1), now);
  const sectionHeading = { color: colors.text, fontSize: 17, margin: '0 0 12px' };
  const formatCurrency = value => formatMoney(value, currency);
  const formatPct = (v) => {
    const sign = v > 0 ? '+' : '';
    return `${sign}${v.toFixed(1)}%`;
  };

  const cardStyle = {
    background: colors.bgCard,
    borderRadius: '8px',
    border: `1px solid ${colors.border}`,
  };

  const selectStyle = {
    padding: '8px 32px 8px 12px',
    background: colors.bgInput,
    border: `1px solid ${colors.border}`,
    borderRadius: '6px',
    color: colors.text,
    fontSize: '13px',
    fontFamily: "'Inter', sans-serif",
    outline: 'none',
    cursor: 'pointer',
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%238b949e'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 8px center',
    backgroundSize: '14px',
  };

  // ── Stat Card Component ──
  const StatCard = ({ title, value, change, subtitle, sparkData, sparkColor, icon }) => {
    const isPositive = change >= 0;
    const changeColor = change === null || change === 0 ? colors.textMuted : isPositive ? colors.green : colors.red;
    return (
      <div style={{ ...cardStyle, padding: isMobile ? '16px' : '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: isMobile ? 'auto' : '140px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <span style={{ fontSize: '13px', fontWeight: '500', color: colors.textMuted }}>{title}</span>
          <span style={{ fontSize: '16px', opacity: 0.5 }}>{icon}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            {value === null ? (
              <p style={{ fontSize: 14, color: colors.textMuted, margin: 0 }}>No invoices in this period</p>
            ) : (
              <>
                <div style={{ fontSize: isMobile ? 24 : 28, fontWeight: 700, color: colors.text }}>{value}</div>
                <div style={{ fontSize: 12, color: changeColor }}>
                  {change === null ? 'No prior comparison' : change === 0 ? 'No change' : formatPct(change) + ' vs. prior period'}
                </div>
                {subtitle && <div style={{ fontSize: 12, color: colors.textMuted }}>{subtitle}</div>}
              </>
            )}
          </div>
          {sparkData && <div style={{ flexShrink: 0 }}>
            <Sparkline data={sparkData} color={sparkColor || colors.green} width={isMobile ? 80 : 120} height={36} />
          </div>}
        </div>
      </div>
    );
  };

  return (
    <div style={{ padding: isMobile ? '16px' : '24px', fontFamily: "'Inter', sans-serif" }}>
      {/* ── Header ── */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: isMobile ? 'flex-start' : 'center',
        flexDirection: isMobile ? 'column' : 'row',
        gap: '12px',
        marginBottom: '24px',
      }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: '700', color: colors.text, margin: 0 }}>Analytics</h1>
          <p style={{ fontSize: '14px', color: colors.textMuted, marginTop: '4px' }}>Invoice metrics use issue dates and the selected currency. Customer counts include everyone added in the period.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select aria-label="Invoice currency" value={currency} onChange={e => setChosenCurrency(e.target.value)} style={selectStyle}>
            {(currencies.length ? currencies : ['USD']).map(code => <option key={code}>{code}</option>)}
          </select>
          <select aria-label="Reporting period" value={dateRange} onChange={(e) => setDateRange(e.target.value)} style={selectStyle}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </select>
          <button
            onClick={retry}
            title="Refresh data"
            style={{
              padding: '8px 10px',
              background: colors.bgInput,
              border: `1px solid ${colors.border}`,
              borderRadius: '6px',
              color: colors.textMuted,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ↻
          </button>
        </div>
      </div>

      <h2 style={sectionHeading}>Selected period · {selectedDates}</h2>
      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)',
        gap: '12px',
        marginBottom: '24px',
      }}>
        <StatCard
          title="Total Invoices"
          value={totalInvoices}
          change={calcChange(totalInvoices, prevTotalInvoices)}
          sparkData={invoiceSparkline}
          sparkColor={colors.green}
          icon="📊"
        />
        <StatCard
          title="Paid invoices"
          value={formatCurrency(totalSales)}
          change={calcChange(totalSales, prevTotalSales)}
          sparkData={salesSparkline}
          sparkColor={colors.green}
          icon="$"
        />
        <StatCard
          title="New customers"
          value={activeCustomers}
          change={calcChange(activeCustomers, prevActiveCustomers)}
          sparkData={customerSparkline}
          sparkColor={colors.green}
          icon="👥"
        />
        <StatCard
          title="Average invoice value"
          value={avgInvoiceValue === null ? null : formatCurrency(avgInvoiceValue)}
          change={calcChange(avgInvoiceValue, prevAvgValue)}
          subtitle={totalInvoices === 1 ? "1 invoice" : totalInvoices + " invoices"}
          sparkColor={colors.green}
          icon="📈"
        />
      </div>

      {/* ── Status Breakdown + Collection + Top Customers ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr',
        gap: '12px',
        marginBottom: '24px',
      }}>
        {/* Invoice Status Distribution */}
        <div style={{ ...cardStyle, padding: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', color: colors.text, margin: '0 0 16px' }}>Status Distribution</h3>
          {statusConfig.map(({ key, label, color }) => {
            const count = statusCounts[key] || 0;
            if (count === 0) return null;
            return (
              <ProgressBar
                key={key}
                label={label}
                value={count}
                total={totalInvoices || 1}
                color={color}
              />
            );
          })}
          {totalInvoices === 0 && (
            <div style={{ textAlign: 'center', padding: '20px 0', color: colors.textMuted, fontSize: '13px' }}>
              No invoices in this period
            </div>
          )}
        </div>

        {/* Collection & Revenue */}
        <div style={{ ...cardStyle, padding: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', color: colors.text, margin: '0 0 16px' }}>Collection Overview</h3>

          {/* Collection Rate */}
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: 6 }}>Collection rate</div>
            {collectionRate === null ? (
              <p style={{ fontSize: 14, color: colors.textMuted, margin: 0 }}>Nothing billed this period</p>
            ) : (
              <>
                <strong style={{ color: colors.text }}>{collectionRate.toFixed(0)}%</strong>
                <div style={{ height: 8, background: colors.bgInput, borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: collectionRate + '%', background: colors.accent }} />
                </div>
              </>
            )}
          </div>

          {/* Revenue Breakdown */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              { label: 'Total Billed', value: formatCurrency(totals.billed), color: colors.text },
              { label: 'Collected', value: formatCurrency(totalSales), color: colors.green },
              { label: 'Outstanding', value: formatCurrency(totals.outstanding), color: colors.yellow },
              { label: 'Of outstanding, overdue', value: formatCurrency(totals.overdue), color: colors.red },
            ].map((row, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: i < 3 ? `1px solid ${colors.border}` : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: row.color, flexShrink: 0 }} />
                  <span style={{ fontSize: '13px', color: colors.textMuted }}>{row.label}</span>
                </div>
                <span style={{ fontSize: '13px', fontWeight: '600', color: row.color }}>{row.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Customers */}
        <div style={{ ...cardStyle, padding: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', color: colors.text, margin: '0 0 16px' }}>Top customers by billed amount</h3>
          {topCustomers.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topCustomers.map((cust, i) => (
                <div key={i} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 12px', borderRadius: '6px', background: colors.bgInput,
                  border: `1px solid ${colors.border}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                    <div style={{
                      width: '28px', height: '28px', borderRadius: '50%',
                      background: `${colors.accent}20`, color: colors.accent,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '12px', fontWeight: '700', flexShrink: 0,
                    }}>
                      {cust.name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontSize: '13px', fontWeight: '500', color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cust.name}</div>
                      <div style={{ fontSize: '11px', color: colors.textMuted }}>{cust.count} invoice{cust.count !== 1 ? 's' : ''}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: '600', color: colors.green, flexShrink: 0, marginLeft: '8px' }}>{formatCurrency(cust.total)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0', color: colors.textMuted, fontSize: '13px' }}>
              No customer data in this period
            </div>
          )}
        </div>
      </div>

      {/* ── Revenue by Status ── */}
      {totalInvoices > 0 && <div style={{ ...cardStyle, padding: '20px', marginBottom: '24px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '600', color: colors.text, margin: '0 0 16px' }}>Invoice value by status</h3>
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
          gap: '12px',
        }}>
          {statusConfig.map(({ key, label, color }) => {
            const count = statusCounts[key] || 0;
            const amount = statusAmounts[key] || 0;
            return (
              <div key={key} style={{
                padding: '14px',
                borderRadius: '8px',
                background: colors.bgInput,
                border: `1px solid ${colors.border}`,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: color }} />
                  <span style={{ fontSize: '13px', fontWeight: '500', color: colors.text }}>{label}</span>
                </div>
                <div style={{ fontSize: '20px', fontWeight: '700', color: colors.text, marginBottom: '2px' }}>{formatCurrency(amount)}</div>
                <div style={{ fontSize: '12px', color: colors.textMuted }}>{count} invoice{count !== 1 ? 's' : ''}</div>
              </div>
            );
          })}
        </div>
      </div>}

      <h2 style={sectionHeading}>Six-month trends · {trendDates}</h2>
      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
        gap: '12px',
        marginBottom: '24px',
      }}>
        {/* Monthly Revenue */}
        <div style={{ ...cardStyle, padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: '600', color: colors.text, margin: 0 }}>Paid invoice value</h3>
              <p style={{ fontSize: '12px', color: colors.textMuted, marginTop: '2px' }}>Paid invoices issued each month</p>
            </div>
            <span style={{ fontSize: '18px', fontWeight: '700', color: colors.green }}>{formatCurrency(months.reduce((s, m) => s + m.paid, 0))}</span>
          </div>
          <BarChart
            data={months.map(m => m.paid)}
            labels={months.map(m => m.label)}
            colors={months.map(() => colors.green)}
            height={180}
          />
        </div>

        {/* Monthly Invoice Count */}
        <div style={{ ...cardStyle, padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: '600', color: colors.text, margin: 0 }}>Invoice Volume</h3>
              <p style={{ fontSize: '12px', color: colors.textMuted, marginTop: '2px' }}>All invoices issued each month</p>
            </div>
            <span style={{ fontSize: '18px', fontWeight: '700', color: colors.accent }}>{months.reduce((s, m) => s + m.count, 0)}</span>
          </div>
          <BarChart
            data={months.map(m => m.count)}
            labels={months.map(m => m.label)}
            colors={months.map(() => colors.accent)}
            height={180}
          />
        </div>
      </div>

    </div>
  );
}
