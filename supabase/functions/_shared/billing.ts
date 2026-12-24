import Stripe from "https://esm.sh/stripe@17.7.0?target=deno";
import { admin } from "./auth.ts";

export const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
export const siteOrigin = new URL(Deno.env.get("SITE_URL") || "https://dayonetools.app").origin;

export async function ownedCustomer(userId: string) {
  const { data, error } = await admin.from("subscriptions")
    .select("stripe_customer_id,stripe_subscription_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!data?.stripe_customer_id) return null;
  const customer = await stripe.customers.retrieve(data.stripe_customer_id);
  if (!customer.deleted) {
    const owner = customer.metadata.supabase_user_id;
    if (owner === userId) return customer.id;
    // Older customers can have ownership metadata on the subscription only.
    if (!owner && data.stripe_subscription_id) {
      const sub = await stripe.subscriptions.retrieve(data.stripe_subscription_id);
      if (sub.customer === customer.id && sub.metadata.supabase_user_id === userId) return customer.id;
    }
  }
  throw new Error("Billing customer ownership needs reconciliation");
}
