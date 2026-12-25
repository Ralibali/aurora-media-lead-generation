// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { aiPackages } from "../../supabase/functions/_shared/aiPackages";
import { handleAiPackage } from "../../supabase/functions/admin-ai-paket/checkout";

const leadId = "00000000-0000-4000-8000-000000000001";
const packageId = "produkter-25";
const lead = { id: leadId, email: "offert@example.test", paket: "AI-paket / produkter-25" };
const checkout = { action: "checkout", leadId, packageId };
const testKey = ["sk", "test", "fixture"].join("_");

function fixture(key = testKey) {
  vi.stubGlobal("Deno", { env: { get: (name: string) => name === "ADMIN_SECRET" ? "fixture" : undefined } });
  const stripe = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", stripe);
  const lookup = vi.fn(async (_id: string) => lead as typeof lead | null);
  const send = (body: unknown, token = "fixture") => handleAiPackage(
    new Request("https://example.test", {
      method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    }),
    lookup,
    key,
  );
  return { send, stripe, lookup };
}

afterEach(() => vi.unstubAllGlobals());

describe("AI-paket – administratörens testkassa", () => {
  it("stoppar live-nyckel före databas och Stripe", async () => {
    const { send, stripe, lookup } = fixture(["sk", "live", "fixture"].join("_"));
    expect((await send(checkout)).status).toBe(503);
    expect(lookup).not.toHaveBeenCalled();
    expect(stripe).not.toHaveBeenCalled();
  });

  const sessionId = "cs_test_checkoutA";
  const url = `https://checkout.stripe.com/c/pay/${sessionId}#example`;
  const verify = { ...checkout, action: "verify", sessionId };
  const open = {
    object: "checkout.session", livemode: false, mode: "payment", id: sessionId, url,
    metadata: { flow: "ai-paket-test", lead_id: lead.id, package_id: packageId },
    client_reference_id: leadId, customer_email: lead.email, customer_details: null,
    amount_total: 186250, currency: "sek", status: "open", payment_status: "unpaid",
  };
  const complete = { ...open, url: null, status: "complete", payment_status: "paid", customer_details: { email: lead.email } };

  it("kräver admin och separat testnyckel för båda åtgärderna", async () => {
    const { send, stripe, lookup } = fixture("");
    for (const action of [checkout, verify]) {
      expect((await send(action, "wrong")).status).toBe(401);
      expect((await send(action)).status).toBe(503);
    }
    expect(lookup).not.toHaveBeenCalled();
    expect(stripe).not.toHaveBeenCalled();
  });

  it.each([
    null, {}, { ...checkout, action: "send" }, { ...checkout, leadId: "unknown" },
    { ...checkout, packageId: "konkurrenter" }, { ...checkout, packageId: "automation" },
    { ...checkout, packageId: "unknown" }, { ...checkout, price: 1 }, { ...checkout, email: "other@example.test" },
    { ...verify, sessionId: undefined }, { ...verify, sessionId: "cs_live_abc" }, { ...verify, sessionId: "cs_test_x?y=z" },
  ])("avvisar ogiltiga värden utan externa anrop, fall %#", async (body) => {
    const { send, stripe, lookup } = fixture();
    expect((await send(body)).status).toBe(400);
    expect(lookup).not.toHaveBeenCalled();
    expect(stripe).not.toHaveBeenCalled();
  });

  it.each([null, { ...lead, id: "other" }, { ...lead, paket: "AI-paket / seo" }, { ...lead, email: "" }, { ...lead, email: "namn@example.org" }])(
    "kräver sparad förfrågan med exakt rätt paket, fall %#", async (row) => {
      const { send, stripe, lookup } = fixture();
      lookup.mockResolvedValue(row);
      expect((await send(checkout)).status).toBe(409);
      expect((await send(verify)).status).toBe(409);
      expect(stripe).not.toHaveBeenCalled();
    },
  );

  it("använder sparad adress, 25 % moms, fasta returadresser och samma nyckel vid omförsök", async () => {
    const { send, stripe, lookup } = fixture();
    stripe.mockImplementation(async () => Response.json(open));
    for (let i = 0; i < 2; i++) {
      const response = await send(checkout);
      expect(await response.json()).toEqual({ ok: true, sessionId, url });
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(lookup).toHaveBeenCalledWith(leadId);
    expect(stripe).toHaveBeenCalledTimes(2);
    const [endpoint, init] = stripe.mock.calls[0];
    expect(endpoint).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(init).toMatchObject({ method: "POST", redirect: "error" });
    const data = Object.fromEntries(new URLSearchParams(String(init?.body)));
    expect(data).toMatchObject({
      mode: "payment", customer_email: lead.email,
      "metadata[lead_id]": lead.id, "metadata[package_id]": packageId, "metadata[flow]": "ai-paket-test",
      "line_items[0][price_data][unit_amount]": "186250", "line_items[0][price_data][currency]": "sek",
      success_url: "https://auroramedia.se/ai-paket?paket=produkter-25&retur=kontroll",
      cancel_url: "https://auroramedia.se/ai-paket?paket=produkter-25&retur=avbruten",
    });
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe(`Bearer ${testKey}`);
    const key = headers.get("idempotency-key");
    expect(key).toBeTruthy();
    expect(new Headers(stripe.mock.calls[1][1]?.headers).get("idempotency-key")).toBe(key);
  });

  it.each(aiPackages.filter((item) => !item.monthly))("räknar engångspris för $id i öre", async (item) => {
    const { send, stripe, lookup } = fixture();
    lookup.mockResolvedValue({ ...lead, paket: `AI-paket / ${item.id}` });
    const amount = Math.round(item.price * 1.25 * 100);
    stripe.mockResolvedValue(Response.json({
      ...open, metadata: { ...open.metadata, package_id: item.id }, amount_total: amount,
    }));
    expect((await send({ ...checkout, packageId: item.id })).status).toBe(200);
    const form = new URLSearchParams(String(stripe.mock.calls[0][1]?.body));
    expect(form.get("line_items[0][price_data][unit_amount]")).toEqual(String(amount));
  });

  it.each([
    { livemode: true }, { livemode: undefined }, { id: "cs_live_other" }, { id: "cs_test_other" },
    { metadata: { ...open.metadata, package_id: "seo" } }, { metadata: { ...open.metadata, lead_id: "other" } },
    { metadata: { ...open.metadata, flow: "pdf" } }, { amount_total: 149000 }, { currency: "eur" },
    { customer_email: "other@example.test" }, { customer_details: { email: "other@example.test" } },
    { client_reference_id: "other" }, { mode: "subscription" },
  ])("nekar bekräftelse vid avvikande Stripe-session, fall %#", async (fields) => {
    const { send, stripe } = fixture();
    stripe.mockResolvedValue(Response.json({ ...complete, ...fields }));
    const response = await send(verify);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "session_mismatch" });
  });

  it("bekräftar bara slutförd och betald testsession med matchande e-post", async () => {
    const { send, stripe } = fixture();
    for (const record of [open, { ...complete, payment_status: "unpaid" }, complete]) {
      stripe.mockResolvedValueOnce(Response.json(record));
      const response = await send(verify);
      expect(await response.json()).toEqual({ ok: true, paid: record === complete });
      expect(stripe).toHaveBeenLastCalledWith(
        `https://api.stripe.com/v1/checkout/sessions/${sessionId}`,
        expect.objectContaining({ method: "GET", body: undefined }),
      );
    }
    expect(stripe).toHaveBeenCalledTimes(3);
  });

  it("returnerar inga otrygga länkar eller interna felmeddelanden", async () => {
    const { send, stripe, lookup } = fixture();
    stripe.mockResolvedValueOnce(Response.json({ ...open, url: "https://checkout.stripe.com.example.test/" }));
    stripe.mockResolvedValueOnce(Response.json({ ...open, url: "https://checkout.stripe.com/c/pay/cs_test_other" }));
    stripe.mockResolvedValueOnce(Response.json({ error: lead.email }, { status: 500 }));
    for (let i = 0; i < 3; i++) {
      const response = await send(checkout);
      expect(response.status).toBe(502);
      expect(await response.text()).not.toContain(lead.email);
    }
    lookup.mockRejectedValueOnce(new Error(lead.email));
    const failed = await send(checkout);
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain(lead.email);
    expect(stripe).toHaveBeenCalledTimes(3);
  });
});
