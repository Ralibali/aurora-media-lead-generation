import { authorizeAdminToken } from "../_shared/adminAuthorization.ts";
import { validLeadId } from "../_shared/leadValidation.ts";
import { aiPackages } from "../_shared/aiPackages.ts";

type Lead = { id: string; email: string; paket: string | null };
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

export async function handleAiPackage(
  request: Request,
  lookupLead: (id: string) => Promise<Lead | null>,
  key: string | undefined,
): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return fail("method_not_allowed", 405);
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!(await authorizeAdminToken(token))) return fail("unauthorized", 401);
  // Dedicated test credential only. Never fall back to the PDF shop's Stripe key.
  if (!key || !/^sk_test_[A-Za-z0-9]+$/.test(key)) return fail("test_checkout_disabled", 503);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("invalid_request", 400);
  const { action, leadId, packageId, sessionId } = body;
  const verify = action === "verify";
  const fields = verify ? ["action", "leadId", "packageId", "sessionId"] : ["action", "leadId", "packageId"];
  if (
    (!verify && action !== "checkout") || !validLeadId(leadId) ||
    Object.keys(body).some((field) => !fields.includes(field)) ||
    (verify && !isTestSessionId(sessionId))
  ) return fail("invalid_request", 400);

  const item = aiPackages.find((entry) => entry.id === packageId);
  if (!item || item.monthly !== false || item.setup) return fail("invalid_package", 400);
  // Fixed Swedish B2B test scenario. 100 öre per SEK plus 25% VAT.
  const grossOre = item.price * 125;
  if (!Number.isSafeInteger(grossOre) || grossOre <= 0) return fail("invalid_price", 503);

  let lead: Lead | null;
  try {
    lead = await lookupLead(leadId);
  } catch {
    return fail("lead_unavailable", 503);
  }
  if (
    !lead || lead.id !== leadId || lead.paket !== `AI-paket / ${item.id}` ||
    typeof lead.email !== "string" || !/^[^\s@]+@example\.test$/i.test(lead.email)
  ) return fail("lead_mismatch", 409);

  const stripeHeaders = new Headers({ Authorization: `Bearer ${key}`, "Stripe-Version": "2026-12-16.endive" });
  const endpoint = "https://api.stripe.com/v1/checkout/sessions";
  let form: URLSearchParams | undefined;
  if (!verify) {
    const site = `https://auroramedia.se/ai-paket?paket=${encodeURIComponent(item.id)}`;
    stripeHeaders.set("Idempotency-Key", `ai-paket-test-v1-${lead.id}-${item.id}`);
    form = new URLSearchParams({
      mode: "payment",
      locale: "sv",
      integration_identifier: "aurora-ai-paket-qhmbnzke",
      customer_email: lead.email,
      client_reference_id: lead.id,
      "metadata[flow]": "ai-paket-test",
      "metadata[lead_id]": lead.id,
      "metadata[package_id]": item.id,
      "adaptive_pricing[enabled]": "false",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "sek",
      "line_items[0][price_data][unit_amount]": String(grossOre),
      "line_items[0][price_data][product_data][name]": `TEST – ${item.name} (inkl. 25 % moms)`,
      success_url: `${site}&retur=kontroll`,
      cancel_url: `${site}&retur=avbruten`,
    });
  }

  try {
    const response = await fetch(verify ? `${endpoint}/${sessionId}` : endpoint, {
      method: verify ? "GET" : "POST",
      headers: stripeHeaders,
      body: form,
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return fail("stripe_unavailable", 502);
    const session = await response.json();
    if (
      session?.object !== "checkout.session" || session.livemode !== false || session.mode !== "payment" ||
      !isTestSessionId(session.id) || (verify && session.id !== sessionId) ||
      session.client_reference_id !== lead.id || session.metadata?.flow !== "ai-paket-test" ||
      session.metadata.lead_id !== lead.id || session.metadata.package_id !== item.id ||
      session.amount_total !== grossOre || session.currency !== "sek" ||
      session.customer_email?.toLowerCase() !== lead.email.toLowerCase() ||
      (session.customer_details != null && session.customer_details.email?.toLowerCase() !== lead.email.toLowerCase())
    ) return fail("session_mismatch", 409);

    if (verify) {
      const paid = session.status === "complete" && session.payment_status === "paid" && !!session.customer_details?.email;
      return Response.json({ ok: true, paid }, { headers });
    }
    const url = new URL(session.url);
    if (
      url.origin !== "https://checkout.stripe.com" || url.username || url.password ||
      url.pathname !== `/c/pay/${session.id}` || session.status !== "open" || session.payment_status !== "unpaid"
    ) return fail("invalid_checkout", 502);
    return Response.json({ ok: true, url: url.href, sessionId: session.id }, { headers });
  } catch {
    // Stripe and database errors may contain private details. Never relay them to the UI.
    return fail("stripe_unavailable", 502);
  }
}

function isTestSessionId(id: unknown): id is string {
  return typeof id === "string" && /^cs_test_[A-Za-z0-9]{1,240}$/.test(id);
}
