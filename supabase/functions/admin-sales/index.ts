// admin-sales: read-only sales figures from Stripe for the owner. Never writes to Stripe or the database.
import { authorizeAdminToken } from "../_shared/adminAuthorization.ts";
import { summarize, type StripeCharge, type StripeSubscription } from "./summary.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });

async function read<T>(key: string, path: string, query: Record<string, string>, maxPages: number) {
  const rows: (T & { id: string })[] = [];
  let after = "";
  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`https://api.stripe.com/v1/${path}`);
    for (const [name, value] of Object.entries({ limit: "100", ...query, ...(after ? { starting_after: after } : {}) })) url.searchParams.set(name, value);
    // Pinned: later versions no longer say which charges belong to an invoice.
    const response = await fetch(url, { headers: { Authorization: `Bearer ${key}`, "Stripe-Version": "2024-06-20" }, signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`stripe_${response.status}`);
    const body = await response.json();
    rows.push(...body.data);
    if (!body.has_more || !body.data.length) return { rows, truncated: false };
    after = body.data[body.data.length - 1].id;
  }
  return { rows, truncated: true };
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = /^Bearer (.+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";
  if (!(await authorizeAdminToken(token))) return json({ error: "unauthorized" }, 401);
  // Prefer a restricted key that can only read. The existing key works until the owner adds one.
  const key = Deno.env.get("STRIPE_REPORT_KEY") || Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) return json({ error: "Stripe är inte anslutet. Lägg till STRIPE_REPORT_KEY." }, 503);
  if (!/^(sk|rk)_live_/.test(key)) return json({ error: "Stripe-nyckeln gäller testläget. Riktiga köp syns inte." }, 503);
  try {
    const now = new Date();
    const since = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1) / 1000) - 86400;
    const [charges, subscriptions] = await Promise.all([
      read<StripeCharge>(key, "charges", { "created[gte]": String(since) }, 15),
      read<StripeSubscription>(key, "subscriptions", { status: "all" }, 5),
    ]);
    const ids = [...new Set(subscriptions.rows.flatMap(row => row.items.data.map(item => item.price.product)))];
    const names: Record<string, string> = {};
    if (ids.length) {
      const query = Object.fromEntries(ids.slice(0, 100).map((id, index) => [`ids[${index}]`, id]));
      for (const product of (await read<{ name: string }>(key, "products", query, 1)).rows) names[product.id] = product.name;
    }
    return json(summarize(charges.rows, subscriptions.rows, names, now, charges.truncated || subscriptions.truncated));
  } catch (error) {
    console.error("[admin-sales]", error instanceof Error ? error.message : "unknown");
    return json({ error: "Stripe svarade inte som väntat. Försök igen." }, 502);
  }
});
