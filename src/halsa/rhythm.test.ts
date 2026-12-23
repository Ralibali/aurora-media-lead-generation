// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addDays, buildState, dayTotals, makePlan, type Entry } from "../../supabase/functions/halsa/model.ts";
import { dayGuide, defaults } from "./daily";
import { encouragement } from "./companion";
import { rhythm, type Override } from "./rhythm";
import { cleanRoster, exportText, mergeRoster, parseRoster, workDay, type Slot, type Work } from "./roster";
import { shortestBreak, sleepReview } from "./shiftReview";
import { monday } from "./time";

const day = "2027-01-12";
const at = (t: string, d = day) => new Date(`${d}T${t}:00`);
const prior = addDays(day, -1), tomorrow = addDays(day, 1);
const night = { day: prior, from: "21:30", to: "06:00" };
const another = { ...night, day };
const morning = { day, from: "05:30", to: "13:45" };
const evening = { day, from: "15:00", to: "23:00" };
const plan = makePlan({ height: 170, startDate: day, startWeight: 70, goalWeight: 70, birthYear: 1986,
  goalDate: "2027-03-01", sex: "annat", activity: 2, sleep: 470, fluid: 2100 }, 70, day);
function sleep(to: string, source: Entry["source"] = "apple"): Entry {
  return { id: to, day, at: at(to).toISOString(), kind: "sleep", source, body: { to, minutes: 420 } };
}
function view(time: string, rows: Slot[] = [], entries: Entry[] = [], override?: Override) {
  const now = at(time), work = workDay(rows, now);
  const state = buildState({ profile: null, entries, days: [], weights: [], apple: { connected: true, last: null }, hasPassword: true }, day, prior, day);
  const today = dayTotals(day, entries);
  const guide = dayGuide(state, today, plan, now, defaults, work, override);
  const care = encouragement({ now, work, timing: guide.timing, morning: guide.morning, today, history: [], median: null });
  return { ...guide, care };
}
describe("Treskift", () => {
  it("does not invent a 07:00 wake-up, even if the night ended several hours ago", () => {
    expect(view("08:12")).toMatchObject({ greeting: "Hej igen", behind: false, timing: { awake: null } });
    expect(view("15:10")).toMatchObject({ behind: false, morning: false });
    expect(view("13:00", [night], [sleep("05:55")])).toMatchObject({ behind: false, greeting: "Efter nattpasset" });
    expect(view("16:05", [night, another])).toMatchObject({ morning: false, behind: false, greeting: "Efter nattpasset" });
  });
  it("supports choosing a usual wake-up only as a fallback", () => {
    expect(rhythm(at("10:10"), workDay([], at("10:10")), [], null, "09:00").morning).toBe(true);
    expect(rhythm(at("10:10"), workDay([night], at("10:10")), [], null, "09:00").morning).toBe(false);
  });
  it("welcomes a daytime wake-up after a night shift and can prepare for the following night", () => {
    const guide = view("16:30", [night, another], [sleep("16:05")]);
    expect(guide).toMatchObject({ greeting: "God morgon", morning: true, timing: { label: "Vaknade 16:05" }, behind: false });
    expect(guide.care.words).not.toContain("mellan två nattpass");
    expect(view("20:30", [night, another], [sleep("16:05")]).greeting).toBe("Inför nattpasset");
  });
  it("uses the last completed wake-up, respects hand-entered sleep and ignores future times", () => {
    const guide = view("15:40", [night], [sleep("05:30"), sleep("16:30"), sleep("15:20", "manual")]);
    expect(guide.timing).toMatchObject({ morning: true, awake: 20, label: "Vaknade 15:20" });
    expect(guide.timing.explanation).toContain("din logg");
    expect(view("12:30", [night], [sleep("16:00")]).greeting).toBe("Efter nattpasset");
  });
  it("does not insist on bedtime at an early or late shift", () => {
    expect(view("05:40", [morning])).toMatchObject({ greeting: "Hej på jobbet", primary: { title: "En tidig start" } });
    expect(view("22:30", [evening], [sleep("07:00")])).toMatchObject({ greeting: "Hej på jobbet", primary: { title: "På kvällspasset" }, behind: false });
    expect(view("23:10", [evening]).primary.title).toBe("Tid att varva ner");
    expect(view("00:10", [{ ...evening, day: prior, to: "00:30" }]).timing.lateShift).toBe(true);
  });
  it("makes the meal suggestion and the encouragement match the shift", () => {
    const during = view("04:30", [night]);
    expect(during.timing.onNight).toBe(true);
    expect(during.cards.meal.title).toBe("Mat på nattpasset");
    expect(during.care.suggestions).toContain("break");
    expect(view("08:20", [night, another]).care.suggestions).toContain("help");
    expect(view("08:20", [night]).care.suggestions).toContain("home");
  });
  it("lets a current choice take precedence over a stale schedule", () => {
    const override = { mode: "rest", at: +at("05:40") } as const;
    expect(view("05:50", [night], [], override)).toMatchObject({ greeting: "Dags att landa", behind: false });
    expect(view("05:50", [night], [], override).care.suggestions).toContain("screen");
    expect(view("13:30", [night], [sleep("13:20")], override)).toMatchObject({ greeting: "God morgon", timing: { mode: null } });
    expect(view("16:00", [evening], [], { mode: "free", at: +at("15:45") }).greeting).toBe("Ledig stund");
  });
  it("works when an unexpected shift spans midnight and releases a stale choice", () => {
    const mode = { mode: "night", at: +at("21:15", prior) } as const;
    expect(view("04:00", [], [], mode).greeting).toBe("Hej i natten");
    expect(view("10:00", [], [], mode).timing.mode).toBeNull();
    expect(view("06:30", [morning], [], mode).timing.mode).toBeNull();
    expect(view("18:00", [], [], { mode: "awake", at: +at("19:30") }).timing.mode).toBeNull();
    expect(view("02:00", [], [], { mode: "awake", at: +at("23:00", prior) })).toMatchObject({ morning: true, behind: false });
  });
  it("continues to prioritise today's mood when working", () => {
    const mood: Entry = { ...sleep("02:00"), kind: "mood", body: { level: 1 }, source: "manual" };
    expect(view("02:15", [night], [mood])).toMatchObject({ primary: { topic: "mood" }, care: { low: true } });
  });
});
describe("Osäkra tider och veckoråd", () => {
  it("round-trips provisional times and never treats them as confirmed work", () => {
    const rows: Work[] = [{ ...night, tentative: true }];
    expect(parseRoster(exportText(rows), 2027).slots).toEqual(rows);
    expect(cleanRoster(rows)).toEqual(rows);
    expect(mergeRoster(rows, [night]).duplicates).toHaveLength(1);
    expect(workDay(rows, at("04:00")).main).toContain("Prel.");
    expect(view("04:00", rows).timing).toMatchObject({ working: false, pending: true, onNight: false });
    expect(view("08:00", rows).timing.afterNight).toBe(false);
    expect(view("08:00", [{ ...another, tentative: true }]).timing.beforeNight).toBe(false);
  });
  it("respects tentative events in a local calendar file", () => {
    const data = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nSTATUS:TENTATIVE\nDTSTART:20270111T213000\nDTEND:20270112T060000\nEND:VEVENT\nEND:VCALENDAR";
    expect(parseRoster(data, 2027).slots).toEqual([{ ...night, tentative: true }]);
  });
  it("counts time between shifts, including the boundary into a new week, without counting tentative times", () => {
    const sun = { ...evening, day: "2027-01-10" }, mon = { ...morning, day: "2027-01-11" };
    expect(shortestBreak([mon, sun], at("23:30", sun.day), mon.day)?.minutes).toBe(390);
    expect(shortestBreak([sun, { ...mon, tentative: true }], at("14:00", sun.day), mon.day)).toBeNull();
    expect(shortestBreak([mon, sun], at("06:00", mon.day), mon.day)).toBeNull();
    expect(shortestBreak([night, another], at("08:00"), monday(day))?.tip).toContain("Två nattpass");
  });
  it("uses elapsed time over a daylight-saving transition", () => {
    const a = { ...evening, day: "2027-03-27" }, b = { ...morning, day: "2027-03-28" };
    const expected = (+at(b.from, b.day) - +at(a.to, a.day)) / 60000;
    expect(shortestBreak([a, b], at("12:00", a.day), monday(b.day))?.minutes).toBe(expected);
    if (Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/Stockholm") expect(expected).toBe(330);
  });
  it("compares medians only with enough completed, separate days on each side", () => {
    const rows = [1, 2, 3].map(d => ({ ...night, day: addDays(day, -d - 1) }))
      .concat([5, 6, 7].map(d => ({ ...morning, day: addDays(day, -d) })));
    const totals = [300, 360, 500, 60, 410, 500, 450].map((sleep, i) => ({ day: addDays(day, -1 - i), sleep }));
    expect(sleepReview(rows, at("16:00"), [...totals, { day: tomorrow, sleep: 300 }]))
      .toMatchObject({ night: 360, regular: 450, nights: 3, others: 3 });
    expect(sleepReview(rows, at("16:00"), totals.slice(1))).toBeNull();
    expect(sleepReview([...rows, { ...evening, day: prior, tentative: true }], at("16:00"), totals)).toBeNull();
    expect(sleepReview([...rows, { ...evening, day: prior }], at("16:00"), totals)).toBeNull();
  });
});
