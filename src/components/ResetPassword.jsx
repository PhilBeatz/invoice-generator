import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';

export default function ResetPassword({ user, loading, darkMode }) {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (password !== confirmation) return setError('The passwords must match.');
    setSaving(true);
    setError('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      sessionStorage.removeItem('dayone_recovery_user');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setError(error.message || 'Unable to update the password. Try requesting a new link.');
    } finally {
      setSaving(false);
    }
  }

  const recovering = user && sessionStorage.getItem('dayone_recovery_user') === user.id;
  return <main style={{ maxWidth: 440, margin: '60px auto', padding: 24, fontFamily: 'system-ui',
    color: darkMode ? '#f3f4f6' : '#1f2937' }}>
    <h1>Choose a new password</h1>
    {loading ? <p>Checking your reset link…</p> : !recovering ? <p>This link is unavailable or has expired.{' '}
      <Link style={{ color: darkMode ? '#93c5fd' : '#1d4ed8' }} to="/forgot-password">Request a new link</Link></p> :
      <form onSubmit={submit} style={{ display: 'grid', gap: 12, marginTop: 20 }}>
        <label htmlFor="new-password">New password (at least 8 characters)</label>
        <input id="new-password" type="password" autoComplete="new-password" required minLength={8}
          value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 10 }} />
        <label htmlFor="confirm-password">Confirm new password</label>
        <input id="confirm-password" type="password" autoComplete="new-password" required minLength={8}
          value={confirmation} onChange={e => setConfirmation(e.target.value)} style={{ padding: 10 }} />
        {error && <p role="alert">{error}</p>}
        <button disabled={saving} style={{ padding: 12 }}>{saving ? 'Saving…' : 'Save password'}</button>
      </form>}
  </main>;
}
