// @vitest-environment node
import { describe, expect, it } from "vitest";
import { rhythm } from "./rhythm";
import { workDay } from "./roster";
import { backup, dayPlan, first, idea, keys, last, monthPlan, months, newGoal, readYear, restoreYear, revise } from "./yearGuide";

const make = () => revise(null, [newGoal("people"), newGoal("movement"), newGoal("play")], "Min tid", 3);
const visit = (day: string) => ({ day, timing: rhythm(new Date(day + "T10:00:00"), undefined, []), shortSleep: false, mood: null });
const step = { area: "people", text: "Fika" } as const;

describe("Mitt 2027", () => {
  it("plans every month with the chosen areas and rotates priorities", () => {
    const plan = make();
    expect(months).toHaveLength(12);
    for (let i = 0; i < 12; i++) {
      const action = monthPlan(plan, i);
      const goal = plan.goals[i % 3];
      expect(action.area).toBe(goal.area);
      expect([goal.step, goal.small]).toContain(action.text);
    }
    plan.focus["2027-01"] = { area: "movement", text: "Gå en liten bit" };
    expect(dayPlan(plan, visit(first)).options[0]).toMatchObject({ area: "movement", step: "Gå en liten bit" });
    expect(monthPlan(plan, 1).text).toBe(newGoal("movement").step);
  });
  it("does not count the December warm-up in January even in the same week", () => {
    const plan = make();
    plan.days = { "2026-12-30": step, "2026-12-31": null, "2027-01-03": step };
    expect(dayPlan(plan, visit("2026-12-31"))).toMatchObject({ warmup: true, count: 1, entry: null, weekCount: 1 });
    expect(dayPlan(plan, visit(first))).toMatchObject({ warmup: false, count: 0, weekCount: 0 });
    expect(dayPlan(plan, visit("2027-01-04"))).toMatchObject({ count: 1, weekCount: 0 });
  });
  it("never adds missed days or gives preference to an area already done", () => {
    const plan = make();
    plan.pace = 1;
    plan.days["2027-01-05"] = step;
    expect(dayPlan(plan, visit("2027-01-06")).enough).toBe(true);
    const later = dayPlan(plan, visit("2027-01-25"));
    expect(later.enough).toBe(false);
    expect(later.weekCount).toBe(0);
    expect(later.options[0].area).not.toBe("people");
    expect(dayPlan(plan, visit(last)).ended).toBe(false);
    expect(dayPlan(plan, visit("2028-01-01")).ended).toBe(true);
  });
  it("waits across midnight and after a night shift until wake-up", () => {
    const plan = make(), day = "2027-01-13";
    const night = { day: "2027-01-12", from: "21:30", to: "06:00" };
    function test(time: string, awake = false, tentative = false) {
      const now = new Date(day + "T" + time);
      const work = workDay([tentative ? { ...night, tentative: true } : night], now);
      const timing = rhythm(now, work, [], awake ? { mode: "awake", at: +now } : null);
      return dayPlan(plan, { ...visit(day), timing });
    }
    expect(test("00:10").pause).toContain("Du jobbar natt.");
    expect(test("08:00").pause).toContain("efter natten");
    expect(test("14:30", true).pause).toBe("");
    expect(test("00:10", false, true).pause).toBe("");
    expect(plan.days).toEqual({});
  });
  it("offers a smaller step for low mood or a short sleep, and preserves a completed step", () => {
    const plan = make();
    expect(dayPlan(plan, visit(first)).gentle).toBe("");
    expect(dayPlan(plan, { ...visit(first), mood: 2 }).gentle).toBeTruthy();
    expect(dayPlan(plan, { ...visit(first), shortSleep: true }).gentle).toBeTruthy();
    plan.days[first] = step;
    plan.focus["2027-01"] = step;
    const updated = revise(plan, [newGoal("calm")], "", 5);
    expect(updated.focus).toEqual({});
    expect(dayPlan(updated, { ...visit(first), mood: 1 }).entry).toEqual(step);
    expect(dayPlan(updated, visit(first)).weekCount).toBe(1);
  });
  it("suggests the owner's own small step and never treats an empty area as a low score", () => {
    const plan = make();
    plan.goals[0].small = "Säg hej";
    expect(idea(plan, {})).toBeNull();
    expect(idea(plan, { calm: 5 })).toBeNull();
    expect(idea(plan, { movement: 2, people: 1 })).toEqual({ area: "people", text: "Säg hej" });
    expect(idea(plan, { meals: 2 })?.text).toBe(newGoal("meals").small);
  });
  it("reflects on last week only and keeps both choices in lighter months", () => {
    const plan = make();
    const small = { ...step, text: plan.goals[0].small };
    plan.days = { "2027-01-05": small, "2027-01-07": small, "2027-01-10": null };
    expect(dayPlan(plan, visit("2027-01-11")).review).toContain("mindre steget 2 dagar");
    expect(dayPlan(plan, visit("2027-01-18")).review).toBe("");
    const [option] = dayPlan(make(), visit("2027-03-01")).options;
    expect(option.light).toBe(true);
    expect(option.step).not.toBe(option.small);
  });
  it("round-trips own words, partial scores, rest and custom months without other log data", () => {
    const plan = make();
    plan.days = { [first]: step, "2027-02-01": null };
    plan.balance = { "2026-12": { calm: 5 }, "2027-01": { sleep: 1 } };
    plan.focus = { "2027-12": step };
    expect(restoreYear(backup(plan))).toEqual(plan);
    expect(readYear({ ...plan, other: "extra" })).toEqual(plan);
    expect(keys.map(area => newGoal(area).small).every(Boolean)).toBe(true);
  });
  it("rejects malformed copies, duplicates, bad dates, unknown areas and scores", () => {
    const plan = make();
    for (const patch of [
      { goals: [] }, { goals: [null] }, { goals: [newGoal("meals"), newGoal("meals")] },
      { goals: [{ ...newGoal("play"), area: "toString" }] }, { pace: 0 }, { reason: "a".repeat(161) },
      { days: { "2027-02-29": step } }, { days: { [last]: [] } }, { days: { constructor: step } },
      { balance: { "2027-05": { sleep: 0 } } }, { balance: { "2027-06": { calm: 3.5 } } },
      { focus: { "2027-01": { area: "project", text: "Test" } } }, { focus: { "2026-01": step } },
    ]) expect(readYear({ ...plan, ...patch })).toBeNull();
    expect(restoreYear("{")).toBeNull();
    expect(restoreYear(JSON.stringify(plan))).toBeNull();
  });
});
