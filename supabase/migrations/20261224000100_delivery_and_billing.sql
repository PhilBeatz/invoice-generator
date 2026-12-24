-- Apply to the existing Day One schema before deploying the functions.
begin;

alter table public.invoice_emails add column delivery_status text
  check (delivery_status in ('pending', 'sent', 'failed', 'unconfirmed'));
update public.invoice_emails set delivery_status =
  case when resend_email_id is null then 'unconfirmed' else 'sent' end;
alter table public.invoice_emails alter column delivery_status set default 'pending',
  alter column delivery_status set not null;

-- Only the verified Stripe handler and the existing signup trigger write billing state.
revoke insert, update, delete, truncate on public.subscriptions from public, anon, authenticated;

alter table public.subscriptions add column stripe_subscription_created bigint,
  add column stripe_event_created bigint;
create table public.stripe_processed_events (
  event_id text primary key,
  processed_at timestamptz not null default now()
);
alter table public.stripe_processed_events enable row level security;
revoke all on public.stripe_processed_events from public, anon, authenticated;

create function public.apply_stripe_event(
  p_event_id text, p_event_created bigint, p_subscription_created bigint, p_data jsonb
) returns void language plpgsql set search_path = '' as $$
declare
  incoming public.subscriptions;
begin
  incoming := jsonb_populate_record(null::public.subscriptions, p_data);
  insert into public.stripe_processed_events(event_id) values (p_event_id)
    on conflict do nothing;
  if not found then return; end if;

  insert into public.subscriptions as s
    (user_id, plan, status, stripe_customer_id, stripe_subscription_id, stripe_price_id,
     billing_period, current_period_end, trial_end, stripe_event_created, stripe_subscription_created, updated_at)
  values
    (incoming.user_id, incoming.plan, incoming.status, incoming.stripe_customer_id,
     incoming.stripe_subscription_id, incoming.stripe_price_id, incoming.billing_period,
     incoming.current_period_end, incoming.trial_end, p_event_created, p_subscription_created, now())
  on conflict (user_id) do update set
    plan = excluded.plan, status = excluded.status, stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id, stripe_price_id = excluded.stripe_price_id,
    billing_period = excluded.billing_period, current_period_end = excluded.current_period_end,
    trial_end = excluded.trial_end, stripe_event_created = excluded.stripe_event_created,
    stripe_subscription_created = excluded.stripe_subscription_created, updated_at = now()
  where s.stripe_subscription_id is null
     or (s.stripe_subscription_id = excluded.stripe_subscription_id
         and (s.stripe_event_created is null or s.stripe_event_created <= p_event_created))
     or (s.stripe_subscription_id <> excluded.stripe_subscription_id and
         (p_subscription_created > s.stripe_subscription_created or
          (s.stripe_subscription_created is null and excluded.status <> 'canceled')));
end;
$$;
revoke all on function public.apply_stripe_event(text, bigint, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.apply_stripe_event(text, bigint, bigint, jsonb) to service_role;
grant select, insert on public.stripe_processed_events to service_role;
commit;
