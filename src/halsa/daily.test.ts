// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ask } from "../../supabase/functions/halsa/ai.ts";
import { readApple } from "../../supabase/functions/halsa/apple.ts";
import { addDays, buildState, dayTotals, makePlan, type Entry } from "../../supabase/functions/halsa/model.ts";
import { contact, dayGuide, defaults, matchTopic, sleepMedian } from "./daily";
import { exportLink, EXPORTS, type ExportKind } from "./exportLinks";
import { byNumber, findFoods, foods, labels, parseMeal } from "./foodBank";

describe("Matbanken", () => {
  it("keeps every official row, unique identifiers and missing values", () => {
    const official = foods.filter(f => f.id > 0);
    expect(official).toHaveLength(2606);
    expect(byNumber.size).toBe(2608);
    expect(official.filter(f => f.values.length !== labels.length || f.values.slice(0, 4).some(v => v == null) ||
      f.values.some(v => v !== null && !Number.isFinite(v)))).toEqual([]);
    expect(findFoods("losgodis")[0].id).toBe(-2);
    expect(findFoods("havregryn")[0].id).toBe(702);
    expect(findFoods("").every(Boolean)).toBe(true);
    expect(byNumber.get(-1)!.values[5]).toBeNull();
  });
  it("makes two independent, editable estimates from one sentence", () => {
    for (const sentence of [
      "fyra godisbitar lösgodis och en portion laxlasagne", "Jag åt 4 bitar lösgodis, 1 laxlasagne.",
      "Lunch: fyra lösgodis + en portion lasagne med lax", "4 godisbitar och en laxlasagne",
    ]) {
      const rows = parseMeal(sentence);
      expect(rows, sentence).toMatchObject([
        { kind: "food", body: { title: "Lösgodis", items: [{ grams: 32 }], kcal: 120, certainty: "låg" } },
        { kind: "food", body: { title: "Laxlasagne", items: [{ grams: 310 }], kcal: 406, certainty: "låg" } },
      ]);
    }
  });
  it("keeps decimal commas, portions and explicit quantities separate", () => {
    expect(parseMeal("Två ägg, 2,5 dl vatten och 100 g kokt ris")).toMatchObject([
      { body: { items: [{ grams: 110 }] } }, { kind: "drink", body: { ml: 250 } }, { body: { items: [{ grams: 100 }] } },
    ]);
    expect(parseMeal("en halv portion laxlasagne")?.[0].body.items?.[0].grams).toBe(155);
    expect(parseMeal("en och en halv banan", { 553: 120 })?.[0].body.items?.[0].grams).toBe(180);
    expect(parseMeal("80g banan", { 553: 120 })?.[0].body.items?.[0].grams).toBe(80);
    expect(parseMeal("ett halvt kilo kvarg")?.[0].body.items?.[0].grams).toBe(500);
    expect(parseMeal("1 dl havregryn")?.[0].body.items?.[0].grams).toBe(35);
    expect(parseMeal("jag drack 33 cl öl")?.[0].body).toMatchObject({ ml: 330, alcohol: true });
    expect(parseMeal("2 glas vatten")?.[0].body).toMatchObject({ ml: 400, alcohol: false });
  });
  it.each(["ingen banan", "jag åt inte två ägg", "en banan och något nytt", "en banan med glass", "jag ska äta lax", "0 ägg", "6 l vatten", "3 dl lax", "1 glas kyckling", "100 g", ""])("never silently drops part of %s", value => {
    expect(parseMeal(value)).toBeNull();
  });
});

const day = "2027-01-08", now = (time: string) => new Date(`${day}T${time}:00`);
const plan = makePlan({ height: 172, startDate: day, startWeight: 70, goalWeight: 70, birthYear: 1985, goalDate: "2027-03-01", sex: "annat", activity: 2, sleep: 480, fluid: 2000 }, 70, day);
const entry = (kind: Entry["kind"], body: Entry["body"], time = "07:01"): Entry =>
  ({ id: kind, day, at: now(time).toISOString(), kind, source: kind === "sleep" ? "apple" : "manual", body });
function state(entries: Entry[] = []) {
  const prior = [480, 470, 0, 490, 0, 120, 0, 90].map((minutes, i) => ({ ...entry("sleep", { minutes }), day: addDays(day, -1 - i) }));
  return buildState({ profile: null, entries: [...prior, ...entries], days: [], weights: [], apple: { connected: true, last: now("07:00").toISOString() }, hasPassword: true }, day, addDays(day, -8), day);
}
function guide(time: string, entries: Entry[] = [], prefs = defaults) {
  return dayGuide(state(entries), dayTotals(day, entries), plan, now(time), prefs);
}
describe("Min dag", () => {
  it("distinguishes an active connection from a missing night", () => {
    expect(contact(state(), now("08:00"))).toContain("07:00");
    const start = guide("08:00");
    expect(start.primary.topic).toBe("sleep");
    expect(start.primary.why).toContain("inte kommit in");
    expect(start.primary.why).not.toContain("0 min");
    expect(start.median).toBe(475);
    expect(sleepMedian(state().totals.slice(-3), day).median).toBeNull();
  });
  it("uses the time of waking, even in the middle of the afternoon", () => {
    const shift = guide("16:10", [entry("sleep", { minutes: 395, to: "15:30" })]);
    expect(shift.greeting).toBe("God morgon");
    expect(shift.primary.title).toContain("1 h 20 min mindre");
    expect(shift.primary.why).toContain("4 dagar med sömn");
    expect(guide("17:00", [], { ...defaults, wake: "16:00" }).morning).toBe(true);
  });
  it("avoids a catch-up target, respects a recent drink and supports switching tips off", () => {
    expect(guide("14:00").behind).toBe(true);
    expect(guide("14:00", [entry("drink", { title: "Te", ml: 100 }, "13:45")]).behind).toBe(false);
    expect(guide("22:30").cards.water.tip).toContain("inte dricka ikapp");
    expect(guide("12:00", [entry("drink", { title: "Vatten", ml: 2100 })]).cards.water.tip).toContain("inte dricka extra");
    expect(guide("14:00", [], { ...defaults, drinkTips: false }).primary.topic).not.toBe("water");
  });
  it("distinguishes sugar, alcohol, decaf and activity", () => {
    const cola = entry("drink", { title: "Cola", ml: 330, kcal: 130 });
    expect(guide("15:00", [cola]).cards.water.source).toBe("sweet");
    expect(guide("15:00", [entry("drink", { ...cola.body, title: "Cola Zero" })]).cards.water.source).not.toBe("sweet");
    expect(guide("21:00", [entry("drink", { title: "Kaffe", ml: 150 })]).cards.water.source).toBe("caffeine");
    expect(guide("21:00", [entry("drink", { title: "Koffeinfritt kaffe", ml: 150 })]).cards.water.source).not.toBe("caffeine");
    expect(guide("19:00", [entry("drink", { title: "Öl", ml: 330, alcohol: true })]).cards.water.why).toContain("Ingen alkoholfri");
    expect(guide("15:00", [entry("workout", { minutes: 45 })]).cards.water.title).toBe("Efter rörelse");
    expect(guide("08:00", [entry("mood", { level: 2 })]).primary.topic).toBe("mood");
  });
  it("routes ordinary questions locally and declines assessments", () => {
    expect(matchTopic("Hur mycket har jag druckit i dag?")).toBe("water");
    expect(matchTopic("Vad visar klockan?")).toBe("watch");
    expect(matchTopic("Hur sov jag?")).toBe("sleep");
    expect(matchTopic("Är min puls farlig?")).toBeNull();
    expect(matchTopic("Kan du gissa?")).toBeNull();
  });
});

describe("iPhone", () => {
  it("sets up finished automations for all measurements, with the key and without routes", () => {
    const url = "https://example.test/halsa", key = `hk_${"5a".repeat(32)}`;
    const links = Object.fromEntries((Object.keys(EXPORTS) as ExportKind[]).map(kind => [kind, new URL(exportLink(url, kind, key)!).searchParams]));
    // The export app sends every measurement when none is named.
    expect(links.metrics.has("metrics")).toBe(false);
    expect(links.metrics.get("aggregatesleep")).toBe("true");
    expect(links.sleep.get("metrics")).toBe("Sleep Analysis");
    expect(links.sleep.get("interval")).toBe("days");
    expect(links.sleep.get("aggregatesleep")).toBe("true");
    expect(links.sleep.get("aggregatedata")).toBe("true");
    expect(links.sleep.get("period")).toBe("none");
    expect(links.sleep.get("syncinterval")).toBe("minutes");
    expect(links.sleep.get("syncquantity")).toBe("30");
    expect(links.workouts.get("includeroutes")).toBe("false");
    expect(Object.values(links).map(params => params.get("datatype"))).toEqual(["healthMetrics", "healthMetrics", "workouts", "stateOfMind", "heartRateNotification"]);
    expect(new Set(Object.values(links).map(params => params.get("name"))).size).toBe(5);
    for (const params of Object.values(links)) {
      expect(params.get("url")).toEqual(url);
      expect(params.get("enabled")).toEqual("true");
      expect(params.get("headers")).toEqual(`Authorization,Bearer ${key}`);
    }
    // A space must be written as %20: the export app does not read + as one.
    expect(exportLink(url, "metrics", key)).toContain("headers=Authorization,Bearer%20hk_");
    for (const wrong of ["", "hk_short", `${key},X-Other,1`, `Bearer ${key}`]) expect(exportLink(url, "metrics", wrong)).toBeUndefined();
    for (const invalid of ["http://example.test", "https://secret@example.test", url + "?x=1", url + "#secret", "/bad"]) expect(exportLink(invalid, "metrics", key)).toBeUndefined();
  });
  it("deduplicates samples and handles alternative units, sleep and invalid rows", () => {
    const date = `${day} 08:00:00 +0100`;
    const steps = { date, qty: 123 };
    const data = { metrics: [
      { name: "Step Count", data: [steps, steps, { date: "2027-02-31 08:00:00 +0100", qty: 987 }] },
      { name: "Resting Heart Rate", data: [{ date, Avg: 58 }, { date, qty: 0 }] },
      { name: "Walking + Running Distance", units: "m", data: [{ date, qty: 2500 }] },
      { name: "Apple Exercise Time", units: "s", data: [{ date, qty: 1800 }] },
      { name: "Weight & Body Mass", data: [{ date, qty: 0 }] },
      { name: "Sleep Analysis", data: [{ date, totalSleep: 0, core: 4, deep: 1, rem: 2, sleepEnd: date }] },
    ] };
    const read = readApple({ data }, now("10:00"));
    expect(read.days).toMatchObject([{ day, steps: 123, resting_hr: 58, exercise_min: 30, km: 2.5 }]);
    expect(read.entries).toMatchObject([{ kind: "sleep", day, body: { minutes: 420, to: "08:00" } }]);
    expect(readApple({ data }, now("10:00"))).toEqual(read);
  });
});

it("retries an empty AI result and accepts only valid rows", async () => {
  const reply = (entries: object[]) => Response.json({ choices: [{ message: { content: JSON.stringify({ entries }) } }] });
  const send = vi.fn().mockResolvedValueOnce(reply([])).mockResolvedValueOnce(reply([{ kind: "unknown" }, { kind: "drink", title: "Te", ml: 200, kcal: 0 }]));
  const result = await ask({ text: "Te", time: "09:00", weight: null, day }, "test", send as unknown as typeof fetch);
  expect(send).toHaveBeenCalledTimes(2);
  expect(result.drafts).toMatchObject([{ kind: "drink", body: { title: "Te", ml: 200 } }]);
});
