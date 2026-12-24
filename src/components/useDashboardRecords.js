import { useEffect, useState } from 'react';
import { fetchCustomers, fetchInvoices } from '../supabaseService';

export function loadDashboardSummary() {
  return Promise.all([fetchInvoices(), fetchCustomers()]);
}

export function useDashboardRecords(load, accountId) {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState('loading');
    load().then(result => {
      if (active) {
        setData(result);
        setState('ready');
      }
    }).catch(() => {
      if (active) setState('error');
    });
    return () => { active = false; };
  }, [load, attempt, accountId]);
  return { data, setData, state, retry: () => setAttempt(value => value + 1) };
}
