import React from 'react';

export default function DashboardLoadState({ state, retry, label }) {
  if (state === 'loading') return <p role="status" style={{ padding: 24 }}>Loading {label}…</p>;
  return <div role="alert" style={{ padding: 24 }}>
    <p>Couldn’t load {label}.</p>
    <button type="button" onClick={retry} style={{ marginTop: 12, padding: '8px 14px' }}>Try again</button>
  </div>;
}
