import { verifiedUser, json } from "../_shared/auth.ts";
import { ownedCustomer, stripe, siteOrigin } from "../_shared/billing.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  try {
    const user = await verifiedUser(req);
    if (!user) return json({ error: "Sign in to manage billing" }, 401);
    const customer = await ownedCustomer(user.id);
    if (!customer) return json({ error: "No billing account is linked to this user" }, 404);
    const session = await stripe.billingPortal.sessions.create({
      customer, return_url: `${siteOrigin}/dashboard/subscription`,
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("Billing portal failed", err);
    return json({ error: "Unable to open billing. Please contact support." }, 500);
  }
});
