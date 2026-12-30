// Pure calculations for the owner's sales view. No names, e-mail addresses or card details leave this file.
export type StripeCharge = {
  created: number; amount: number; amount_refunded: number; currency: string; paid: boolean; captured?: boolean;
  description: string | null; application: string | null; invoice?: string | null; metadata?: Record<string, string>;
};
export type StripeSubscription = {
  status: string; cancel_at_period_end: boolean; currency: string;
  items: { data: { quantity?: number; price: { unit_amount: number | null; product: string; recurring: { interval: string; interval_count: number } | null } }[] };
};
export type SalesGroup = "Abonnemang" | "Via ansluten app" | "Övriga köp";
export type SalesSummary = {
  currency: "sek"; generatedAt: string;
  months: { month: string; net: number; count: number; groups: Partial<Record<SalesGroup, number>> }[];
  subscriptions: { active: number; ending: number; mrr: number; products: { name: string; active: number; mrr: number }[] };
  recent: { date: string; amount: number; group: SalesGroup }[];
  failed30d: number; otherCurrencies: number; truncated: boolean;
};

const monthOf = (seconds: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit" }).format(new Date(seconds * 1000)).slice(0, 7);
const dayOf = (seconds: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date(seconds * 1000));
export const chargeGroup = (charge: StripeCharge): SalesGroup => charge.invoice ? "Abonnemang" : charge.application ? "Via ansluten app" : "Övriga köp";
const PER_MONTH: Record<string, number> = { day: 365 / 12, week: 52 / 12, month: 1, year: 1 / 12 };

export function summarize(charges: StripeCharge[], subscriptions: StripeSubscription[], names: Record<string, string>, now: Date, truncated = false): SalesSummary {
  const [year, month] = monthOf(now.getTime() / 1000).split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (11 - index), 1));
    return { month: date.toISOString().slice(0, 7), net: 0, count: 0, groups: {} as Partial<Record<SalesGroup, number>> };
  });
  const byMonth = new Map(months.map(row => [row.month, row]));
  const sek = charges.filter(charge => charge.currency === "sek");
  const paid = sek.filter(charge => charge.paid && charge.captured !== false).sort((a, b) => b.created - a.created);
  for (const charge of paid) {
    const row = byMonth.get(monthOf(charge.created));
    if (!row) continue;
    const net = charge.amount - charge.amount_refunded;
    const group = chargeGroup(charge);
    row.net += net; row.count++; row.groups[group] = (row.groups[group] ?? 0) + net;
  }
  const products = new Map<string, { name: string; active: number; mrr: number }>();
  let active = 0, ending = 0, mrr = 0;
  for (const subscription of subscriptions) {
    if (!["active", "past_due"].includes(subscription.status) || subscription.currency !== "sek") continue;
    active++;
    if (subscription.cancel_at_period_end) ending++;
    for (const item of subscription.items.data) {
      const recurring = item.price.recurring;
      if (!recurring) continue;
      const amount = (item.price.unit_amount ?? 0) * (item.quantity ?? 1) * (PER_MONTH[recurring.interval] ?? 0) / recurring.interval_count;
      const row = products.get(item.price.product) ?? { name: names[item.price.product] ?? "Namn saknas i Stripe", active: 0, mrr: 0 };
      row.active++; row.mrr += amount; mrr += amount;
      products.set(item.price.product, row);
    }
  }
  const since = now.getTime() / 1000 - 30 * 86400;
  return {
    currency: "sek", generatedAt: now.toISOString(), months,
    subscriptions: { active, ending, mrr: Math.round(mrr), products: [...products.values()].map(row => ({ ...row, mrr: Math.round(row.mrr) })).sort((a, b) => b.mrr - a.mrr) },
    recent: paid.slice(0, 10).map(charge => ({ date: dayOf(charge.created), amount: charge.amount - charge.amount_refunded, group: chargeGroup(charge) })),
    failed30d: sek.filter(charge => !charge.paid && charge.created >= since).length,
    otherCurrencies: charges.length - sek.length, truncated,
  };
}
