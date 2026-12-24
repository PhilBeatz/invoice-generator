import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('billing sync commits the receipt and state together, including retries', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create table invoice_emails (resend_email_id text);
    insert into invoice_emails values (null), ('provider-id');
    create table subscriptions (
      user_id uuid not null unique, plan text not null, status text not null,
      stripe_customer_id text, stripe_subscription_id text, stripe_price_id text,
      billing_period text, current_period_end timestamptz, trial_end timestamptz, updated_at timestamptz
    );
  `);
  const migration = new URL('../supabase/migrations/20261224000100_delivery_and_billing.sql', import.meta.url);
  await db.exec(await readFile(migration, 'utf8'));
  const history = await db.query('select delivery_status from invoice_emails order by delivery_status');
  assert.deepEqual(history.rows.map(row => row.delivery_status), ['sent', 'unconfirmed']);

  const subscription = {
    user_id: '00000000-0000-4000-8000-000000000001',
    plan: 'pro', status: 'active', stripe_subscription_id: 'current',
  };
  function apply(eventId, eventTime, subscriptionCreated, changes = {}) {
    return db.query('select apply_stripe_event($1, $2, $3, $4)', [
      eventId, eventTime, subscriptionCreated, JSON.stringify({ ...subscription, ...changes }),
    ]);
  }

  await apply('purchase', 30, 20);
  await apply('purchase', 30, 20, { plan: 'solo' });
  await apply('delayed-update', 10, 20, { status: 'canceled' });
  await apply('old-cancellation', 40, 5, { status: 'canceled', stripe_subscription_id: 'previous' });
  const current = await db.query('select plan, status from subscriptions');
  assert.deepEqual(current.rows, [{ plan: 'pro', status: 'active' }]);

  await assert.rejects(apply('retry', 50, 20, { plan: null }));
  const failed = await db.query("select event_id from stripe_processed_events where event_id = 'retry'");
  assert.equal(failed.rows.length, 0);
  await apply('retry', 50, 20, { plan: 'solo' });
  assert.deepEqual((await db.query('select plan from subscriptions')).rows, [{ plan: 'solo' }]);

  await db.exec('set role authenticated');
  await assert.rejects(apply('client-write', 70, 20));
});
