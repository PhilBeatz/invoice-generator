import { supabase } from './supabaseClient';

export async function openBilling(name, body = {}) {
  try {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error || !data?.url) {
      const details = await error?.context?.json?.().catch(() => null);
      throw new Error(details?.error || 'Billing is unavailable. Please try again.');
    }
    window.location.assign(data.url);
  } catch (error) {
    window.alert(error.message);
  }
}
