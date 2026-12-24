// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ask, AskError, cleanAnswer } from "../../supabase/functions/halsa/ai.ts";
import { numbers, readApple } from "../../supabase/functions/halsa/apple.ts";
import {
  addDays, advise, cleanDraft, dayTotals, daysBetween, forecast, format, isDay, makePlan, scaleItem, weightTrend,
  type Entry, type Profile, type Totals,
} from "../../supabase/functions/halsa/model.ts";

const profile: Profile = { startWeight: 90, startDate: "2027-01-01", goalWeight: 84, goalDate: "2027-07-01", height: 180, birthYear: 1985, sex: "man", activity: 2 };
const today = "2027-01-01";

describe("dates", () => {
  it("keeps calendar days whole across summer time and leap years", () => {
    expect(addDays("2027-03-28", 1)).toBe("2027-03-29");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(daysBetween("2027-03-01", "2027-04-01")).toBe(31);
    expect(isDay("2027-02-29")).toBe(false);
  });
});

describe("daily target", () => {
  it("spreads the deficit evenly down to the goal", () => {
    // Resting: 10*90 + 6.25*180 - 5*42 + 5 = 1820. Times 1.45 = 2639. 6 kg over 181 days = 255 kcal a day.
    const plan = makePlan(profile, 90, today);
    expect(plan).toMatchObject({ burn: 2640, kcal: 2400, protein: 125, fluid: 2000, tooFast: false });
    expect(plan.perWeek).toBeCloseTo(-0.24, 1);
    expect(Math.abs(plan.protein * 4 + plan.carbs * 4 + plan.fat * 9 - plan.kcal)).toBeLessThan(40);
  });
  it("never plans faster than half a kilo a week or below the floor", () => {
    const rushed = makePlan({ ...profile, goalDate: "2027-02-01" }, 90, today);
    expect(rushed).toMatchObject({ kcal: 2150, tooFast: true });
    const small = makePlan({ ...profile, sex: "kvinna", height: 160, goalWeight: 55, activity: 1, goalDate: "2027-02-01" }, 62, today);
    expect(small.kcal).toBe(small.floor);
    expect(small.floor).toBeGreaterThanOrEqual(1200);
  });
  it("holds the weight once the goal is reached and respects own targets", () => {
    expect(makePlan(profile, 84, today).perWeek).toBeCloseTo(0, 1);
    expect(makePlan({ ...profile, kcal: 2000, protein: 150 }, 90, today)).toMatchObject({ kcal: 2000, protein: 150 });
  });
});

describe("weight over time", () => {
  const points = Array.from({ length: 29 }, (_, i) => ({ day: addDays(today, i), kg: 90 - i * 0.05 + (i % 2 ? 0.4 : -0.4) }));
  const now = addDays(today, 28);
  const totals = points.map(({ day }) => ({ ...dayTotals(day, []), kcal: 2300, logged: true }) as Totals);

  it("smooths daily swings and finds the pace", () => {
    const trend = weightTrend(points);
    const swing = Math.max(...trend.slice(5).map((point, i) => Math.abs(point.trend - trend[i + 4].trend)));
    expect(swing).toBeLessThan(0.2);
    const result = forecast(points, 84, now)!;
    expect(result.perWeek).toBeCloseTo(-0.35, 1);
    expect(daysBetween(now, result.date!)).toBeGreaterThan(80);
  });
  it("stays quiet until there is enough to go on", () => {
    expect(forecast(points.slice(0, 5), 84, now)).toBeNull();
    expect(advise(profile, makePlan(profile, 90, today), points.slice(0, 10), totals.slice(0, 10), addDays(today, 9))).toBeNull();
  });
  it("suggests less food when the weight stands still and more when it falls fast", () => {
    const plan = makePlan(profile, 90, today);
    const flat = points.map(point => ({ ...point, kg: 90 }));
    expect(advise(profile, plan, flat, totals, now)?.kcal).toBe(plan.kcal - 150);
    expect(advise({ ...profile, kcal: plan.floor }, makePlan({ ...profile, kcal: plan.floor }, 90, today), flat, totals, now)).toBeNull();
    const fast = points.map((point, i) => ({ ...point, kg: 90 - i * 0.2 }));
    expect(advise(profile, plan, fast, totals, now)?.kcal).toBe(plan.kcal + 200);
  });
});

describe("numbers", () => {
  it("writes them the Swedish way", () => {
    expect([format(12345), format(87.4, 1), format(-0.6, 1), format(-0.01, 1)]).toEqual(["12\u00a0345", "87,4", "−0,6", "0,0"]);
  });
  it("reads them however the phone writes them", () => {
    expect([numbers("8 123"), numbers("87,4 kg"), numbers("1\u00a0234,5"), numbers(7), numbers("inget"), numbers(["1", 2])]).toEqual([[8123], [87.4], [1234.5], [7], [], [1, 2]]);
  });
  it("rescales one part of a meal", () => {
    expect(scaleItem({ name: "Ris", grams: 200, kcal: 260, protein: 5.4, carbs: 56, fat: 0.6, fiber: 0.8 }, 100)).toMatchObject({ grams: 100, kcal: 130, carbs: 28 });
  });
});

it("counts a night once when watch and phone overlap, and adds a real nap", () => {
  const seg = (value: string, start: string, end: string) => ({ value, startDate: `${start} +0100`, endDate: `${end} +0100`, qty: 1 });
  const { entries } = readApple({ data: { metrics: [{ name: "sleep_analysis", units: "hr", data: [
    seg("In Bed", "2026-12-21 22:50:00", "2026-12-22 06:40:00"), seg("Core", "2026-12-21 23:00:00", "2026-12-22 02:00:00"),
    seg("Asleep", "2026-12-21 23:00:00", "2026-12-22 06:00:00"), seg("Deep", "2026-12-22 02:00:00", "2026-12-22 03:00:00"),
    seg("Awake", "2026-12-22 06:00:00", "2026-12-22 06:10:00"), seg("REM", "2026-12-22 06:10:00", "2026-12-22 06:30:00"),
  ] }] } }, new Date("2026-12-22T09:00:00Z"));
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({ ref: "sleep:2026-12-22", day: "2026-12-22", body: { minutes: 440, core: 180, deep: 60, rem: 20, awake: 10, from: "23:00", to: "06:30" } });
  const sleep = (source: Entry["source"], minutes: number) => ({ id: "", day: "2026-12-22", at: "", kind: "sleep", source, body: { minutes } }) as Entry;
  expect(dayTotals("2026-12-22", [sleep("apple", 440), sleep("manual", 420)]).sleep).toBe(440);
  const nap = { ...sleep("manual", 25), body: { minutes: 25, nap: true } } as Entry;
  expect(dayTotals("2026-12-22", [sleep("apple", 440), sleep("manual", 420), nap]).sleep).toBe(465);
});

it("counts a session once when it is both typed in and sent by the watch", () => {
  const session = (source: Entry["source"], title: string, minutes: number, time: string) =>
    ({ id: `${source}${title}${minutes}`, day: "2026-12-22", at: `2026-12-22T${time}:00.000Z`, kind: "workout", source, body: { title, minutes } }) as Entry;
  const watch = [session("apple", "Löpning", 32, "16:00"), session("apple", "Racketsport", 61, "18:00")];
  const minutes = (...typed: Entry[]) => dayTotals("2026-12-22", [...watch, ...typed]).workout;
  expect(minutes(session("manual", "Löpning", 30, "20:00"))).toBe(93);
  expect(minutes(session("manual", "Padel", 60, "19:30"))).toBe(93);
  // Another activity, or the same one again, is something else.
  expect(minutes(session("manual", "Yoga", 20, "20:00"))).toBe(113);
  expect(minutes(session("manual", "Löpning", 30, "20:00"), session("manual", "Löpning", 30, "21:00"))).toBe(123);
});

describe("the AI's answer", () => {
  it("corrects an energy sum that does not match its parts", () => {
    const draft = cleanDraft({ kind: "food", title: "Smörgås", items: [{ name: "Ostsmörgås", grams: 60, kcal: 900, protein: 8, carbs: 24, fat: 8, fiber: 2 }] });
    expect(draft!.body.kcal).toBe(204);
  });
  it("drops rows it cannot use instead of guessing", () => {
    const answer = cleanAnswer({ entries: [{ kind: "weight", title: "Vikt" }, { kind: "spaceship", title: "x" }, { kind: "food", title: "Luft", items: [] },
      { kind: "sleep", title: "Sömn", minutes: 420, days_ago: 1, time: "25:99" }, { kind: "sleep", title: "Sömn", from: "23:10", to: "6:25", time: "6:30" }], message: "  Klart, allt är loggat! " });
    expect(answer).toEqual({ message: "", drafts: [
      { kind: "sleep", body: { title: "Sömn", minutes: 420 }, daysAgo: 1 },
      { kind: "sleep", body: { title: "Sömn", minutes: 435, from: "23:10", to: "06:25" }, time: "06:30" }] });
    expect(cleanAnswer("nonsense")).toEqual({ drafts: [], message: "" });
    expect(cleanAnswer({ entries: [], message: " Vad åt du? " }).message).toBe("Vad åt du?");
    // Where to get help is never held back.
    expect(cleanAnswer({ entries: [{ kind: "mood", title: "Mående", level: 1 }], message: "Ring 90101 om du behöver prata." })).toMatchObject({ drafts: [{ kind: "mood" }], message: "Ring 90101 om du behöver prata." });
  });
  it("does not pass a drink without a figure off as free of energy", () => {
    expect(cleanDraft({ kind: "drink", title: "Latte", ml: 300, certainty: "hög" })?.body).toMatchObject({ certainty: "låg", note: expect.stringContaining("Energin saknas") });
    expect(cleanDraft({ kind: "drink", title: "Vatten", ml: 300, certainty: "hög" })?.body).toMatchObject({ kcal: 0, certainty: "hög" });
    expect(cleanDraft({ kind: "drink", title: "Latte", ml: 300, kcal: 150, protein: 8, carbs: 12, fat: 8, certainty: "medel" })?.body).toMatchObject({ kcal: 150, certainty: "medel" });
  });

  const input = { text: "två ägg", image: "data:image/jpeg;base64,AAAA", day: "2026-12-23", time: "08:00", weight: 89 };
  const reply = (args: unknown, status = 200) => new Response(JSON.stringify({ choices: [{ message: { tool_calls: [{ function: { arguments: JSON.stringify(args) } }] } }] }), { status });
  it("sends text and photo, and tries the next model when one is gone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const send = vi.fn().mockResolvedValueOnce(new Response("gone", { status: 404 }))
      .mockResolvedValueOnce(reply({ entries: [{ kind: "food", title: "Två ägg", items: [{ name: "Ägg", grams: 110, kcal: 157, protein: 13.8, carbs: 0.8, fat: 10.9 }] }], message: "" }));
    const result = await ask(input, "key", send as unknown as typeof fetch);
    expect(result.drafts[0].body).toMatchObject({ title: "Två ägg", kcal: 157, protein: 13.8 });
    const bodies = send.mock.calls.map(([, init]) => JSON.parse(init.body));
    expect(bodies[0].model).not.toBe(bodies[1].model);
    expect(bodies[1].messages[1].content[1].image_url.url).toBe(input.image);
    // The weight turns effort into energy on the server and is never part of the question.
    for (const body of bodies) expect(JSON.stringify(body)).not.toMatch(/\b89\b/);
  });
  it("works out the energy of an activity from its effort and the owner's weight", () => {
    const run = { kind: "workout", title: "Löpning", minutes: 30, met: 10, kcal: 0 };
    // (10 - 1) x 80 kg x half an hour. What the body uses at rest is left out.
    expect(cleanDraft(run, 80)?.body).toEqual({ title: "Löpning", minutes: 30, met: 10, kcal: 360 });
    expect(cleanDraft({ ...run, met: undefined, kcal: 400 }, 80)?.body).toMatchObject({ met: 10, kcal: 360 });
    expect(cleanDraft(run)?.body.note).toContain("75 kg");
    expect(cleanDraft({ kind: "workout", title: "Meditation", minutes: 20, met: 1, kcal: 0 }, 80)?.body.kcal).toBe(0);
  });
  it("says what is wrong when it cannot answer", async () => {
    const answer = (response: Response) => ask(input, "key", (async () => response.clone()) as typeof fetch).catch((error: AskError) => error);
    expect(await answer(new Response("", { status: 402 }))).toMatchObject({ status: 402, message: expect.stringContaining("krediterna") });
    expect(await answer(new Response("", { status: 429 }))).toMatchObject({ status: 429 });
    expect(await answer(new Response("{}", { status: 200 }))).toMatchObject({ status: 502 });
    await expect(ask(input, undefined)).rejects.toThrow(/inte ansluten/);
  });
});
