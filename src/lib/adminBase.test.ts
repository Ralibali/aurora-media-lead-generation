import { describe, expect, it } from "vitest";
import { buildTasks, groupPulls, isOwnLead, offerText, reportText, type BaseLead } from "./adminBase";
import { projectViews } from "./portfolioPresentation";
import type { PortfolioResponse } from "./portfolioDashboard";
import type { SupportListResponse } from "./supportHub";
import { summarize, type StripeCharge, type StripeSubscription } from "../../supabase/functions/admin-sales/summary";

const now = Date.parse("2026-12-30T12:00:00Z");
const lead = (id: string, patch: Partial<BaseLead> = {}): BaseLead => ({ id, source: "kontakt", name: "Kim Kund", company: null, email: `${id}@kund.se`, status: "ny", created_at: "2026-12-03T10:00:00Z", followup_at: null, ...patch });
const portfolio: PortfolioResponse = {
  projects: [{ id: "a", name: "Sajt A", url: "https://a.se", kind: "SaaS", stage: "live" }], generatedAt: "", connections: { ga4: false, gsc: true }, sourceStates: [],
  checks: [{ projectId: "a", checkedAt: "2026-12-30T11:58:00Z", status: "down", httpStatus: 500, durationMs: 1, issues: [] }],
  snapshots: [{ projectId: "a", source: "gsc", rangeDays: 28, periodStart: "2026-11-30", periodEnd: "2026-12-27", previousStart: "2026-11-02", previousEnd: "2026-11-29", fetchedAt: "2026-12-30T11:00:00Z", method: "api", metrics: { clicks: { current: 60, previous: 100 } }, series: [], topPages: [], topSources: [], topEvents: [], topQueries: [], notes: [] }],
};
const support = { counts: { new: 35, overdue: 0, in_progress: 0, waiting: 0 }, sources: [] } as unknown as SupportListResponse;

describe("owner base", () => {
  it("puts an outage first, then due follow-ups, customers, cases and search drops", () => {
    const tasks = buildTasks({ leads: [lead("ny"), lead("egen", { email: "info@auroramedia.se" }), lead("due", { status: "kontaktad", followup_at: "2026-12-29" }), lead("klar", { status: "kund" })], support, views: projectViews(portfolio, 28) }, now);
    expect(tasks.map(task => task.id)).toEqual(["down:a", "follow:due", "lead:ny", "support:new", "gsc:a"]);
    expect(tasks[2].detail).toBe("Har väntat i 27 dagar.");
  });
  it("counts mail on its own, not twice as cases", () => {
    const tasks = buildTasks({ leads: [], support, views: [], newMail: 5 }, now);
    expect(tasks.map(task => task.title)).toEqual(["Läs 5 nya mejl", "Läs 30 nya ärenden"]);
  });
  it("recognises own test submissions only", () => {
    expect(isOwnLead({ email: "Info@AuroraMedia.se " })).toBe(true);
    expect(isOwnLead({ email: "chef@inteauroramedia.se" })).toBe(false);
  });
  it("names missing sources in the report instead of writing zero", () => {
    const text = reportText({ leads: null, support: null, views: null, sales: null }, 7, now);
    expect(text).toContain("Siffror från Stripe saknas.");
    expect(text).toContain("Förfrågningarna kunde inte hämtas.");
    expect(text).not.toMatch(/Utan svar: 0|0 nya/);
  });
  it("writes the offer with price, VAT note and first name", () => {
    const text = offerText({ id: "x", name: "SEO-koll", price: 1490, monthly: true, from: false, scope: "Fem sidor." }, { name: "Kim Kund", price: 2000, note: "" });
    expect(text).toMatch(/^Hej Kim!/);
    expect(text).toMatch(/Pris: 2\s000 kr per månad exkl\. moms\./);
  });
  it("matches pull requests to the exact repository", () => {
    const repo = (name: string) => ({ name, html_url: "", pushed_at: "2026-12-30", archived: false });
    const rows = groupPulls([repo("updro"), repo("min-updro")], [{ id: 1, number: 1, title: "t", html_url: "", updated_at: "", repository_url: "https://api.github.com/repos/Ralibali/updro" }]);
    expect(rows.map(row => row.pulls.length)).toEqual([1, 0]);
  });
});

describe("Stripe summary", () => {
  const at = (iso: string) => Date.parse(iso) / 1000;
  const charge = (patch: Partial<StripeCharge>): StripeCharge => ({ created: at("2026-12-10T10:00:00Z"), amount: 1900, amount_refunded: 0, currency: "sek", paid: true, captured: true, description: null, application: null, ...patch });
  const subscription = (amount: number, interval: string, patch: Partial<StripeSubscription> = {}): StripeSubscription => ({ status: "active", cancel_at_period_end: false, currency: "sek", items: { data: [{ quantity: 1, price: { unit_amount: amount, product: "p", recurring: { interval, interval_count: 1 } } }] }, ...patch });
  it("uses Swedish months, subtracts refunds and leaves out failed and foreign payments", () => {
    const result = summarize([charge({ invoice: "in_1" }), charge({ amount: 201300, amount_refunded: 159500, application: "ca" }), charge({ paid: false }), charge({ currency: "eur" }), charge({ created: at("2026-11-30T23:30:00Z"), amount: 500 })], [], {}, new Date(now));
    expect(result.months).toHaveLength(12);
    expect(result.months[11]).toEqual({ month: "2026-12", net: 1900 + 41800 + 500, count: 3, groups: { Abonnemang: 1900, "Via ansluten app": 41800, "Övriga köp": 500 } });
    expect(result.months[0].month).toBe("2026-01");
    expect(result).toMatchObject({ failed30d: 1, otherCurrencies: 1 });
  });
  it("spreads yearly plans over twelve months and skips cancelled ones", () => {
    const result = summarize([], [subscription(1900, "month"), subscription(29900, "year", { cancel_at_period_end: true }), subscription(9900, "month", { status: "canceled" })], { p: "Plus" }, new Date(now));
    expect(result.subscriptions).toEqual({ active: 2, ending: 1, mrr: 4392, products: [{ name: "Plus", active: 2, mrr: 4392 }] });
  });
});
