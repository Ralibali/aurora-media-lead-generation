// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addDays } from "../../supabase/functions/halsa/model.ts";
import type { Slot } from "./roster";
import { adviceFor, headline, nextShortGap, nightsInRow, sleepPlans, type Slept } from "./sleepPlan";
import { timeOf } from "./time";

const start = "2027-01-11", times = { D: ["07:00", "15:30"], E: ["14:00", "22:00"], N: ["21:30", "06:30"] } as const;
/** "D E - N" is a day shift, an evening shift, a day off and a night, from Monday on. */
const week = (text: string): Slot[] => text.split(" ").map((sign, i) => {
  const day = addDays(start, i);
  return sign === "-" ? { day, off: true } : { day, from: times[sign as "D"][0], to: times[sign as "D"][1] };
});
const at = (day: number, time: string) => new Date(`${addDays(start, day)}T${time}:00`);
const needs = { sleep: 450, lead: 75, wind: 75 };
const first = (now: Date, rows: Slot[], slept: Slept[] = []) => {
  const [plan] = sleepPlans(now, rows, needs, slept);
  return plan ? { title: adviceFor(plan).title, rest: headline(plan, now), tight: plan.tight, coffee: timeOf(new Date(plan.coffee)) } : null;
};

describe("sleep around shifts", () => {
  it("counts back from the start of a day shift", () => {
    expect(first(at(-1, "18:00"), week("D D"))).toEqual({ title: "Inför dagpasset", rest: "Sov 22:15–05:45", tight: false, coffee: "16:15" });
    // Past bedtime, what is left is shown as it is.
    expect(first(at(0, "00:20"), week("D"))).toMatchObject({ rest: "Sov nu, till 05:45", tight: true });
  });
  it("shows how little fits between an evening and a day shift", () => {
    const rows = week("E D");
    expect(first(at(0, "19:00"), rows)).toMatchObject({ title: "Inför dagpasset", rest: "Sov 23:15–05:45" });
    expect(first(at(0, "19:00"), [rows[0], { day: addDays(start, 1), from: "06:00", to: "14:30" }])).toMatchObject({ rest: "Sov 23:15–04:45", tight: true });
    expect(nextShortGap(rows, at(0, "09:00"))).toMatchObject({ minutes: 540 });
    expect(nextShortGap(week("D D"), at(0, "09:00"))).toBeNull();
  });
  it("needs no alarm before an evening shift", () => {
    expect(first(at(0, "20:00"), week("- E"))).toMatchObject({ title: "Inför kvällspasset", rest: "Sov 23:00–06:30" });
  });
  it("prepares for the first night with a long morning and a rest in the afternoon", () => {
    const rows = week("D N N -");
    expect(first(at(0, "20:00"), rows)).toMatchObject({ title: "Inför nattpasset", rest: "Sov 23:00–07:30" });
    expect(first(at(1, "12:00"), rows)).toMatchObject({ rest: "Vila 15:00–16:30", coffee: "01:45" });
    // The afternoon went by, but there is still time for a rest.
    expect(first(at(1, "17:30"), rows)).toMatchObject({ title: "Inför nattpasset", rest: "Vila nu, till 19:00" });
    expect(first(at(1, "17:30"), rows, [{ to: +at(1, "16:30"), minutes: 80 }])).toMatchObject({ title: "Mellan nattpassen" });
  });
  it("puts sleep first between nights and adds a rest when it was short", () => {
    const rows = week("- N N -"), slept = (minutes: number, to: string) => [{ to: +at(2, to), minutes }];
    expect(first(at(2, "02:00"), rows)).toMatchObject({ title: "Mellan nattpassen", rest: "Sov 07:45–15:15" });
    expect(first(at(2, "09:00"), rows)).toMatchObject({ rest: "Sov nu, till 15:15" });
    expect(first(at(2, "13:00"), rows, slept(240, "12:00"))).toMatchObject({ rest: "Vila 18:00–19:30" });
    expect(first(at(2, "16:00"), rows, slept(430, "15:15"))).toMatchObject({ title: "Efter sista nattpasset" });
  });
  it("turns the day around after the last night", () => {
    const plan = first(at(2, "07:00"), week("- N - D"));
    expect(plan).toMatchObject({ title: "Efter sista nattpasset", rest: "Sov 07:45–10:45" });
    expect(first(at(2, "13:00"), week("- N - D"), [{ to: +at(2, "11:00"), minutes: 180 }])).toMatchObject({ rest: "Sov 22:15–05:45" });
    // An evening shift the same day leaves no room to turn anything around.
    expect(first(at(2, "07:00"), week("- N E"))).toMatchObject({ title: "Mellan passen", rest: "Sov 07:45–12:45", tight: true });
  });
  it("says nothing without shifts, far ahead of them or about provisional ones", () => {
    expect(first(at(0, "12:00"), [])).toBeNull();
    expect(first(at(0, "12:00"), week("- - - - D"))).toBeNull();
    expect(first(at(-1, "18:00"), [{ day: start, from: "07:00", to: "15:30", tentative: true }])).toBeNull();
    // Two shifts back to back leave no time to sleep, and none is made up.
    expect(first(at(1, "23:00"), week("- N D"))).toBeNull();
  });
  it("follows the owner's own journey and counts nights in a row", () => {
    const [plan] = sleepPlans(at(-1, "18:00"), week("D"), { sleep: 480, lead: 120, wind: 45 });
    expect(headline(plan, at(-1, "18:00"))).toBe("Sov 21:00–05:00");
    expect(nightsInRow(week("- N N N N -"), at(1, "12:00"))).toBe(4);
    expect(nightsInRow(week("- N N - N"), at(1, "12:00"))).toBe(2);
  });
});
