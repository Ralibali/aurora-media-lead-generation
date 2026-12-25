// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readApple } from "../../supabase/functions/halsa/apple.ts";
import { buildState, dayTotals, type Entry } from "../../supabase/functions/halsa/model.ts";
import { rhythm } from "./rhythm";
import { workDay } from "./roster";

const day = "2026-12-20";
const when = (time: string, date = day) => `${date} ${time}:00 +0100`;
const now = new Date("2026-12-20T16:30:00+01:00");
const segment = (value: string, start: string, end: string) => ({ value, startDate: when(start), endDate: when(end) });
const metric = (...data: object[]) => ({ name: "sleep_analysis", units: "hr", data });
const receive = (...metrics: object[]) => readApple({ data: { metrics } }, now).entries;
const nap = segment("Core", "08:30", "11:00");
const end = segment("REM", "14:30", "16:00");

describe("Sömn från iPhone", () => {
  it("saves a daytime sleep on its wake date without splitting it at 15", () => {
    const result = receive(metric(end, nap, segment("Deep", "11:00", "14:30")));
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ day, ref: `sleep:${day}`, body: { from: "08:30", to: "16:00", minutes: 450, deep: 210, rem: 90 } });
  });

  it("keeps all stages together across midnight and uses the next local wake date", () => {
    const a = { value: "Core", start: when("22:30", "2026-12-19"), end: when("23:55", "2026-12-19") };
    const b = { value: "REM", date: when("00:05"), end: when("01:00") };
    const result = receive(metric(a, b, segment("Deep", "01:00", "06:00")));
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ day, body: { from: "22:30", to: "06:00", minutes: 440, core: 85, rem: 55 } });
  });

  it("combines split metric lists once, without counting in-bed time or repeats", () => {
    const result = receive(metric(nap, nap, segment("In Bed", "07:00", "14:00")),
      metric(segment("Awake", "11:00", "11:30"), segment("Deep", "11:30", "13:45")));
    expect(result).toHaveLength(1);
    expect(result[0].body).toMatchObject({ minutes: 285, deep: 135, awake: 30, core: 150 });
  });

  it("keeps separate days separate and adds time asleep in two periods on one day", () => {
    const result = receive(metric(nap, end, { value: "Deep", start: when("09:00", "2026-12-19"), end: when("10:00", "2026-12-19") }));
    expect(result.map(r => [r.day, r.body.minutes])).toEqual([["2026-12-19", 60], [day, 240]]);
  });

  it("does not turn a bed, a wake-up, a missing sample or an unknown stage into sleep", () => {
    expect(receive(metric(segment("Awake", "11:00", "13:00"), segment("In Bed", "09:00", "13:00"),
      segment("Not Asleep", "09:00", "13:00"), { date: when("00:00"), inBed: 8, qty: 8 }, { totalSleep: 7 }, segment("REM", "13:00", "10:00")))).toEqual([]);
  });

  it("counts elapsed sleep on a clock change, with no double counting when watch and phone overlap", () => {
    const interval = { value: "Asleep", startDate: "2026-10-25 01:00:00 +0200", endDate: "2026-10-25 04:00:00 +0100" };
    const [row] = receive(metric(interval, { ...interval, value: "Core" }));
    expect(row).toMatchObject({ day: "2026-10-25", body: { minutes: 240, core: 240 } });
  });

  it("uses the actual wake time from a summary for the shift, the diary and the greeting", () => {
    const result = receive(metric({ date: when("00:00", "2026-12-19"), sleepStart: when("08:30"), sleepEnd: when("16:00"),
      totalSleep: 7, core: 4, rem: 1.5, deep: 1.5, awake: .5 }));
    const rows: Entry[] = result.map(e => ({ ...e, source: "apple", id: e.ref }));
    const state = buildState({ profile: null, days: [], entries: rows, weights: [], apple: { connected: true, last: now.toISOString() }, hasPassword: true }, day, day, day);
    expect(dayTotals(day, state.entries).sleep).toBe(420);
    const localNow = new Date(`${day}T16:30:00`);
    expect(rhythm(localNow, workDay([{ day: "2026-12-19", from: "21:00", to: "07:00" }], localNow), state.entries))
      .toMatchObject({ morning: true, awake: 30, label: "Vaknade 16:00" });
  });
});
