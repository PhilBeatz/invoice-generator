import { admin as supabase, verifiedUser, json } from "../_shared/auth.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const APP_URL = new URL(Deno.env.get("APP_URL") || Deno.env.get("SITE_URL") || "https://dayonetools.app").origin;
const FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") || "Day One <onboarding@resend.dev>";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  try {
    const user = await verifiedUser(req);
    if (!user) return json({ error: "Sign in to send an invoice" }, 401);
    if (!user.email || !user.email_confirmed_at) {
      return json({ error: "Verify your account email before sending invoices so customers can reply to you." }, 403);
    }
    const { invoiceId, emailId, to, cc, message } = await req.json();
    if (!invoiceId || !emailId || !to) return json({ error: "Missing invoice, attempt or recipient" }, 400);

    // ── Fetch invoice ──
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();

    if (invoiceError || !invoice) {
      return json({ error: "Invoice unavailable" }, 404);
    }

    // Older clients have already inserted this attempt. New clients supply a stable UUID.
    const { error: insertError } = await supabase.from("invoice_emails").upsert({
      id: emailId, invoice_id: invoiceId, user_id: user.id, recipient_email: to,
      email_type: "Invoice Sent", custom_message: message || null, sent_by: "You",
      delivery_status: "pending", sent_at: new Date().toISOString(),
    }, { onConflict: "id", ignoreDuplicates: true });
    if (insertError) throw insertError;
    const { data: attempt, error: readError } = await supabase.from("invoice_emails")
      .select("*").eq("id", emailId).eq("invoice_id", invoiceId).eq("user_id", user.id).single();
    if (readError || !attempt || attempt.recipient_email !== to || (attempt.custom_message || "") !== (message || "")) {
      return json({ error: "Email attempt does not match this invoice" }, 409);
    }
    if (attempt.resend_email_id) return json({ resendId: attempt.resend_email_id, record: attempt });
    // The provider retains idempotency keys for 24 hours.
    if (!attempt.sent_at || Date.now() - Date.parse(attempt.sent_at) >= 23 * 3600000) {
      return json({ error: "This attempt has expired. Check its delivery status before starting a new email." }, 409);
    }

    // ── Get or create a share link for the "View Invoice" button ──
    let shareToken: string | null = null;

    const { data: existingShares, error: lookupError } = await supabase
      .from("invoice_shares")
      .select("token")
      .eq("invoice_id", invoiceId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1);

    if (lookupError) throw lookupError;
    if (existingShares && existingShares.length > 0) {
      shareToken = existingShares[0].token;
    } else {
      // Auto-create a public share for email access
      const token = crypto.randomUUID().replace(/-/g, "").substring(0, 20);
      const { data: newShare, error: shareError } = await supabase
        .from("invoice_shares")
        .insert({
          invoice_id: invoiceId,
          user_id: invoice.user_id,
          token,
          created_by: "Email System",
          status: "active",
        })
        .select("token")
        .single();

      if (shareError || !newShare) throw new Error("Could not create the invoice link");
      shareToken = newShare.token;
    }
    const viewInvoiceUrl = `${APP_URL}/share/invoice/${encodeURIComponent(shareToken!)}`;

    // ── Format data ──
    const totalAmount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: invoice.currency || "USD",
    }).format(invoice.total || 0);

    const businessName = invoice.business_name || "Day One";
    const customerName = invoice.customer_name || "Customer";
    const invoiceNumber = invoice.invoice_number || "";

    const dueDateHtml = invoice.due_date
      ? `<tr>
           <td style="font-size:13px;color:#6b7280;padding:4px 0;">Due Date:</td>
           <td style="font-size:13px;font-weight:600;color:#1f2937;text-align:right;padding:4px 0;">
             ${new Date(invoice.due_date).toLocaleDateString("en-US", {
               year: "numeric",
               month: "long",
               day: "numeric",
             })}
           </td>
         </tr>`
      : "";

    const customMessageHtml = message
      ? `<tr>
           <td style="padding:0 40px 20px;">
             <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0fdf4;border-radius:8px;border:1px solid #bbf7d0;">
               <tr>
                 <td style="padding:14px 20px;">
                   <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#166534;">Message from ${escapeHtml(businessName)}:</p>
                   <p style="margin:0;font-size:14px;color:#15803d;">${escapeHtml(message)}</p>
                 </td>
               </tr>
             </table>
           </td>
         </tr>`
      : "";

    // ── Build HTML email ──
    const emailHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5f7;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">

          <!-- Header -->
          <tr>
            <td style="padding:32px 40px 20px;text-align:center;">
              <div style="font-size:28px;font-weight:700;color:#1f2937;">${escapeHtml(businessName)}</div>
            </td>
          </tr>

          <!-- Title -->
          <tr>
            <td style="padding:0 40px 8px;text-align:center;">
              <h1 style="margin:0;font-size:20px;font-weight:600;color:#374151;">New Invoice from ${escapeHtml(businessName)}</h1>
            </td>
          </tr>

          <!-- Greeting -->
          <tr>
            <td style="padding:8px 40px 20px;text-align:center;">
              <p style="margin:0;font-size:15px;color:#6b7280;">Hello <strong>${escapeHtml(customerName)}</strong>,</p>
              <p style="margin:8px 0 0;font-size:15px;color:#6b7280;">${escapeHtml(businessName)} has sent you an invoice. Please find the details below:</p>
            </td>
          </tr>

          <!-- Invoice Details -->
          <tr>
            <td style="padding:0 40px 20px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border-radius:8px;border:1px solid #e5e7eb;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:13px;color:#6b7280;padding:4px 0;">Invoice Number:</td>
                        <td style="font-size:13px;font-weight:600;color:#1f2937;text-align:right;padding:4px 0;">${escapeHtml(invoiceNumber)}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#6b7280;padding:4px 0;">Amount:</td>
                        <td style="font-size:13px;font-weight:600;color:#1f2937;text-align:right;padding:4px 0;">${totalAmount}</td>
                      </tr>
                      ${dueDateHtml}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${customMessageHtml}

          <!-- View Invoice Button -->
          <tr>
            <td style="padding:0 40px 16px;text-align:center;">
              <a href="${viewInvoiceUrl}" style="display:inline-block;padding:14px 40px;background-color:#3b82f6;color:#ffffff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:600;">View Invoice</a>
            </td>
          </tr>

          <!-- Fallback link -->
          <tr>
            <td style="padding:0 40px 8px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9ca3af;">Or copy and paste this link into your browser:</p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 40px 28px;text-align:center;">
              <a href="${viewInvoiceUrl}" style="font-size:11px;color:#3b82f6;word-break:break-all;">${viewInvoiceUrl}</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 40px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9ca3af;">The invoice PDF is available when you view the invoice online.</p>
              <p style="margin:8px 0 0;font-size:11px;color:#d1d5db;">Powered by Day One</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    // ── Send via Resend ──
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": `invoice-email/${emailId}`,
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        reply_to: user.email,
        to: [to],
        ...(cc ? { cc: [cc] } : {}),
        subject: `Invoice ${invoiceNumber} from ${businessName} — ${totalAmount}`,
        html: emailHtml,
      }),
    });

    const resendData = await resendResponse.json();

    if (!resendResponse.ok || !resendData.id) {
      const definitiveFailure = [400, 401, 403, 422].includes(resendResponse.status);
      if (definitiveFailure) {
        const { error } = await supabase.from("invoice_emails").update({ delivery_status: "failed" })
          .eq("id", emailId).is("resend_email_id", null);
        if (error) throw error;
      }
      console.error("Invoice email provider declined or unconfirmed", emailId, resendResponse.status);
      return json({ error: definitiveFailure ? "The email provider declined this message. Check the recipient or contact support." :
        "Delivery is unconfirmed. Retry the same attempt." }, 502);
    }
    const { data: record, error } = await supabase.from("invoice_emails")
      .update({ delivery_status: "sent", resend_email_id: resendData.id })
      .eq("id", emailId).select("*").single();
    if (error) throw error;
    return json({ success: true, resendId: resendData.id, record });
  } catch (err) {
    console.error("Invoice email processing failed", err);
    return json({ error: "Delivery is unconfirmed. Retry the same attempt." }, 503);
  }
});
