// supabase/functions/stripe-webhook/index.ts
// Handles Stripe webhook events to sync subscription status with Supabase
//
// Required env vars:
//   STRIPE_SECRET_KEY       - Stripe secret key
//   STRIPE_WEBHOOK_SECRET   - Webhook signing secret (whsec_...)
//
// In Stripe Dashboard > Webhooks, create an endpoint pointed at:
//   https://<project-ref>.supabase.co/functions/v1/stripe-webhook
// Subscribe to these events:
//   - checkout.session.completed
//   - customer.subscription.created
//   - customer.subscription.updated
//   - customer.subscription.deleted
//   - invoice.payment_succeeded
//   - invoice.payment_failed

import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);

const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET")!;

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

// Map Stripe status to our internal status
function mapStatus(stripeStatus: string): string {
  const statusMap: Record<string, string> = {
    active: "active",
    trialing: "trialing",
    past_due: "past_due",
    canceled: "canceled",
    unpaid: "past_due",
    incomplete: "past_due",
    incomplete_expired: "canceled",
    paused: "canceled",
  };
  return statusMap[stripeStatus] || "canceled";
}

// Extract plan from price ID by checking against env vars
function getPlanFromPriceId(priceId: string): string {
  if (
    priceId === Deno.env.get("STRIPE_PRICE_SOLO_MONTHLY") ||
    priceId === Deno.env.get("STRIPE_PRICE_SOLO_YEARLY")
  ) {
    return "solo";
  }
  if (
    priceId === Deno.env.get("STRIPE_PRICE_PRO_MONTHLY") ||
    priceId === Deno.env.get("STRIPE_PRICE_PRO_YEARLY")
  ) {
    return "pro";
  }
  throw new Error("Unrecognized Stripe price");
}

function getBillingFromPriceId(priceId: string): string {
  if (
    priceId === Deno.env.get("STRIPE_PRICE_SOLO_YEARLY") ||
    priceId === Deno.env.get("STRIPE_PRICE_PRO_YEARLY")
  ) {
    return "yearly";
  }
  return "monthly";
}

function subscriptionId(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "invoice.payment_failed":
    case "invoice.payment_succeeded": {
      const sub = event.data.object.subscription;
      return typeof sub === "string" ? sub : sub?.id;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return event.data.object.id;
    default:
      return null;
  }
}

async function syncEvent(event: Stripe.Event, id: string) {
  // Retrieve current Stripe state even when a notification arrives late.
  const sub = await stripe.subscriptions.retrieve(id);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = sub.metadata.supabase_user_id;
  if (!userId && event.type === "checkout.session.completed") {
    userId = event.data.object.metadata?.supabase_user_id || "";
  }
  if (!userId) {
    const { data, error } = await supabaseAdmin.from("subscriptions")
      .select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
    if (error) throw error;
    userId = data?.user_id;
    if (!userId) {
      const customer = await stripe.customers.retrieve(customerId);
      if (!customer.deleted) userId = customer.metadata.supabase_user_id;
    }
  }
  if (!userId) throw new Error("Missing customer ownership mapping");
  const priceId = sub.items.data[0]?.price.id;
  const { error } = await supabaseAdmin.rpc("apply_stripe_event", {
    p_event_id: event.id,
    p_event_created: event.created,
    p_subscription_created: sub.created,
    p_data: {
      user_id: userId, plan: getPlanFromPriceId(priceId), status: mapStatus(sub.status),
      stripe_customer_id: customerId, stripe_subscription_id: sub.id,
      stripe_price_id: priceId, billing_period: getBillingFromPriceId(priceId),
      current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
      trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
    },
  });
  if (error) throw error;
}

Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), signature, webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    const id = subscriptionId(event);
    if (id) {
      const { data, error } = await supabaseAdmin.from("stripe_processed_events")
        .select("event_id").eq("event_id", event.id).maybeSingle();
      if (error) throw error;
      if (!data) await syncEvent(event, id);
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error("stripe_sync_failed", { eventId: event.id, eventType: event.type, error: String(error) });
    return new Response("Subscription sync pending retry", { status: 503 });
  }
});
