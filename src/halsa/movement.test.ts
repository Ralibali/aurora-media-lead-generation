// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addDays, buildState, dayTotals, makePlan, type DayRow, type Entry, type Profile, type State } from "../../supabase/functions/halsa/model.ts";
import { dayPlan, movement } from "./movement";
import { signals } from "./signals";
import type { Slot } from "./roster";
import { bodyToday, usual } from "./vitals";

const day = "2027-01-14", profile: Profile = { startWeight: 80, startDate: "2027-01-01", goalWeight: 76, goalDate: "2027-07-01", height: 180, birthYear: 1985, sex: "man", activity: 2 };
const plan = makePlan(profile, 80, day);
const entry = (body: Entry["body"], source: Entry["source"] = "manual", kind: Entry["kind"] = "workout"): Entry => ({ id: crypto.randomUUID(), day, at: `${day}T16:00:00.000Z`, kind, source, body });
const moved = (entries: Entry[], row: Partial<DayRow> = {}, own: Partial<Profile> = {}) => movement({ ...profile, ...own }, plan, 80, entries, { day, ...row });

describe("movement in the daily target", () => {
  it("adds what a session costs on top of rest", () => {
    expect(moved([entry({ title: "Löpning", minutes: 30, met: 10, kcal: 360 })])).toMatchObject({ extra: 360, watch: false });
    // An older row holds the energy at rest as well: 400 - 80 x 1 h.
    expect(moved([entry({ title: "Styrketräning", minutes: 60, kcal: 400 })]).extra).toBe(320);
    // The watch leaves rest out by itself.
    expect(moved([entry({ title: "Löpning", minutes: 30, kcal: 305 }, "apple")]).extra).toBe(300);
    expect(moved([]).extra).toBe(0);
  });
  it("leaves an ordinary day alone and counts only the steps beyond it", () => {
    expect(moved([], { steps: 7000 }).extra).toBe(0);
    // 5 000 steps more, at half a kilocalorie per kilo and kilometre.
    expect(moved([], { steps: 12_500 })).toMatchObject({ extra: 140, rows: [{ label: "Fler steg än en vanlig dag" }] });
    // The steps of a logged run are in the run already.
    expect(moved([entry({ title: "Löpning", minutes: 30, met: 10, kcal: 360 })], { steps: 12_000 }).extra).toBe(360);
  });
  it("trusts the watch when it has seen more, but never counts the ordinary day twice", () => {
    expect(plan.everyday).toBeGreaterThan(400);
    expect(moved([], { active_kcal: plan.everyday }).extra).toBe(0);
    expect(moved([], { active_kcal: plan.everyday + 255 })).toMatchObject({ extra: 250, watch: true });
    const run = entry({ title: "Löpning", minutes: 30, met: 10, kcal: 360 });
    expect(moved([run], { active_kcal: 42 })).toMatchObject({ extra: 360, watch: false });
    expect(moved([run], { active_kcal: plan.everyday + 500 }).extra).toBe(500);
  });
  it("can be switched off, and keeps the sums together", () => {
    expect(moved([entry({ title: "Löpning", minutes: 30, met: 10, kcal: 360 })], {}, { moves: false })).toMatchObject({ extra: 0, off: true });
    const today = dayPlan(plan, 360);
    expect(today.kcal).toBe(plan.kcal + 360);
    expect(Math.abs(today.protein * 4 + today.carbs * 4 + today.fat * 9 - today.kcal)).toBeLessThan(40);
    expect(dayPlan(plan, 0)).toBe(plan);
  });
});

const ordinary: DayRow = { day, resting_hr: 55, more: { hrv: 50, breaths: 14, wrist: 35.4, oxygen: 97 } };
function build(today: Partial<DayRow> = {}, options: { days?: number; yesterday?: Partial<DayRow>; sleep?: number[]; mood?: number[] } = {}): State {
  const { days = 20, sleep = [], mood = [] } = options;
  const rows = Array.from({ length: days }, (_, i) => ({ ...ordinary, ...(i === 0 && options.yesterday), day: addDays(day, -1 - i) }));
  const logged = (kind: "sleep" | "mood", values: number[]) => values.map((value, i) => ({ ...entry(kind === "sleep" ? { minutes: value } : { level: value }, "manual", kind), day: addDays(day, -i) }));
  return buildState({ profile, entries: [...logged("sleep", sleep), ...logged("mood", mood)], days: [{ ...ordinary, ...today, day }, ...rows], weights: [], apple: { connected: true, last: null }, hasPassword: true }, day, addDays(day, -34), day);
}
const found = (state: State, rows: Slot[] = [], time = "09:00") => signals({ state, total: dayTotals(day, state.entries, state.dayRow), plan, rows, now: new Date(`${day}T${time}:00`) });
const strained = { resting_hr: 64, more: { hrv: 30, breaths: 14, wrist: 35.4, oxygen: 97 } };

describe("signals", () => {
  it("stays quiet on an ordinary day and before there is a week to compare with", () => {
    expect(found(build())).toEqual([]);
    expect(found(build(strained, { days: 5 }))).toEqual([]);
    expect(usual(build(strained, { days: 5 }).totals, day, total => total.resting)).toBeNull();
  });
  it("speaks up when several values move at once, or one stays away for two days", () => {
    const [signal] = found(build(strained));
    expect(signal).toMatchObject({ id: "strain", level: 2, seen: ["Vilopulsen är 64. Vanligt för dig är 55.", "HRV är 30 ms. Vanligt för dig är 50."] });
    expect(signal.care).toContain("112");
    expect(found(build({ resting_hr: 64 }))).toEqual([]);
    expect(found(build({ resting_hr: 64 }, { yesterday: { resting_hr: 63 } }))).toMatchObject([{ id: "strain", level: 1 }]);
  });
  it("puts the watch's own warning first and never explains it away", () => {
    const [signal] = found(build({ ...strained, more: { ...strained.more, irregular: 2 } }));
    expect(signal).toMatchObject({ id: "alert", level: 3, seen: ["Oregelbunden rytm, 2 gånger sedan i går."] });
    expect(signal.why).toBeUndefined();
  });
  it("tells a short night from a short week, and ignores days without sleep", () => {
    expect(found(build({}, { sleep: [180] }))).toMatchObject([{ id: "short-sleep", title: "Bara 3 h sömn" }]);
    expect(found(build({}, { sleep: [340, 330, 450, 300] }))).toMatchObject([{ id: "sleep", seen: [expect.stringContaining("3 av 4 dagar")] }]);
    expect(found(build({}, { sleep: [450, 440] }))).toEqual([]);
  });
  it("notices several heavy days and says where help is", () => {
    const [signal] = found(build({}, { mood: [2, 4, 1, 2] }));
    expect(signal).toMatchObject({ id: "mood", level: 2 });
    expect(signal.care).toMatch(/112.*90101/);
    expect(found(build({}, { mood: [2, 1] }))).toEqual([]);
  });
  it("says when the watch has been silent for two days, though the phone still counts steps", () => {
    const worn = (last: number, connected = true): State => buildState({ profile, entries: [], weights: [], apple: { connected, last: null }, hasPassword: true,
      days: Array.from({ length: 12 }, (_, i) => i >= last ? { ...ordinary, steps: 6000, day: addDays(day, -i) } : { day: addDays(day, -i), steps: 6000 }) }, day, addDays(day, -34), day);
    expect(found(worn(0))).toEqual([]);
    expect(found(worn(1))).toEqual([]);
    expect(found(worn(2))).toMatchObject([{ id: "watch", level: 1, title: "Klockan har varit tyst i två dagar" }]);
    expect(found(worn(8))).toEqual([]);
    expect(found(worn(2, false))).toEqual([]);
  });
  it("sees a short rest between shifts and too many nights in a row", () => {
    const shift = (offset: number, from: string, to: string) => ({ day: addDays(day, offset), from, to });
    expect(found(build(), [shift(0, "14:00", "22:00"), shift(1, "07:00", "15:30")])).toMatchObject([{ level: 1, title: "9 h mellan två pass" }]);
    expect(found(build(), [shift(0, "14:00", "22:00"), { ...shift(1, "07:00", "15:30"), tentative: true }])).toEqual([]);
    expect(found(build(), [0, 1, 2, 3].map(i => shift(i, "21:30", "06:30")))).toMatchObject([{ id: "nights", title: "4 nattpass i följd" }]);
  });
  it("shows each value beside what is usual", () => {
    const state = build({ resting_hr: 64 }), values = bodyToday(state, dayTotals(day, state.entries, state.dayRow));
    expect(values.map(({ key, apart }) => [key, apart])).toEqual([["resting", 1], ["hrv", 0], ["breaths", 0], ["wrist", 0], ["oxygen", 0]]);
    expect(values[0].compare).toBe("9 över det vanliga");
    expect(values[1].compare).toBe("Som vanligt");
  });
});
