import { verifiedUser, json } from "../_shared/auth.ts";
import { ownedCustomer, stripe, siteOrigin } from "../_shared/billing.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  try {
    const user = await verifiedUser(req);
    if (!user?.email) return json({ error: "Sign in to manage billing" }, 401);
    const { plan, billing } = await req.json();
    if (!["pro", "solo"].includes(plan) || !["yearly", "monthly"].includes(billing)) {
      return json({ error: "Choose a valid plan and billing period" }, 400);
    }
    const price = Deno.env.get(`STRIPE_PRICE_${plan.toUpperCase()}_${billing.toUpperCase()}`);
    if (!price) throw new Error("Missing configured Stripe price");
    const customer = await ownedCustomer(user.id);
    const metadata = { supabase_user_id: user.id, plan, billing };
    const session = await stripe.checkout.sessions.create({
      ...(customer ? { customer } : { customer_email: user.email }),
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      payment_method_types: ["card"],
      metadata,
      subscription_data: { metadata },
      success_url: `${siteOrigin}/dashboard/subscription?checkout=success`,
      cancel_url: `${siteOrigin}/dashboard/pricing?checkout=canceled&plan=${plan}&billing=${billing}`,
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("Checkout session failed", err);
    return json({ error: "Unable to start checkout. Please try again or contact support." }, 500);
  }
});
