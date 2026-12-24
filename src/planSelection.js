export function selectedPlan(search) {
  const params = new URLSearchParams(search);
  const plan = params.get('plan');
  const billing = params.get('billing');
  if (!['solo', 'pro'].includes(plan) || !['monthly', 'yearly'].includes(billing)) return null;
  return { plan, billing, query: `?plan=${plan}&billing=${billing}`,
    label: `${plan === 'pro' ? 'Pro' : 'Solo'} · ${billing} billing` };
}

export function signupDestination(choice) {
  return choice ? '/dashboard/pricing' + choice.query : '/dashboard';
}
