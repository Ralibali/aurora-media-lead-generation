// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addDays, buildState, dayTotals, makePlan } from "../../supabase/functions/halsa/model.ts";
import { encouragement, needsHelp, todaysChoice } from "./companion";
import { dayGuide, defaults, matchTopic } from "./daily";
import { cleanRoster, endDay, exportText, labelOf, mergeRoster, parseRoster, repeatSlot, times, workDay, type Slot, type Work } from "./roster";
import { dayOf, timeOf } from "./time";

const day = "2026-12-31", tomorrow = addDays(day, 1);
const night = { day, from: "21:30", to: "06:45" };
const morning = { day: tomorrow, from: "06:45", to: "15:00" };
const off: Slot = { day: tomorrow, off: true };
const at = (time: string, date = day) => new Date(`${date}T${time}:00`);
describe("Arbetstider", () => {
  it("uses the phone's clock across the year boundary and ends exactly at the given minute", () => {
    const slots = [morning, night];
    expect(endDay(night)).toBe(tomorrow);
    expect(times(night)).toBe("21:30–06:45 (+1)");
    expect(workDay(slots, at("21:29")).active).toBeUndefined();
    expect(workDay(slots, at("21:30")).active).toEqual(night);
    expect(workDay(slots, at("01:00", tomorrow))).toMatchObject({ active: night, next: morning });
    expect(workDay(slots, at("06:45", tomorrow)).active).toEqual(morning);
    expect(workDay([night], at("07:01", tomorrow)).justEnded).toEqual(night);
    expect(workDay([night], at("09:45", tomorrow)).justEnded).toBeNull();
  });
  it("does not turn a missing day into a day off", () => {
    expect(workDay([], at("08:00")).off).toBe(false);
    expect(workDay([off], at("08:00", tomorrow)).main).toBe("Ledig idag");
    expect(workDay([night, off], at("04:00", tomorrow)).active).toEqual(night);
    expect(workDay([night, off], at("10:00", tomorrow)).main).toBe("Ledig idag");
    expect(workDay([morning], at("21:00")).main).toContain("Imorgon");
  });
  it("allows back-to-back work and rejects overnight overlap, duplicates and incompatible days off", () => {
    expect(mergeRoster([night], [morning]).accepted).toEqual([morning]);
    expect(mergeRoster([night], [night]).duplicates).toEqual([night]);
    expect(mergeRoster([night], [{ ...morning, from: "06:30" }]).conflicts).toHaveLength(1);
    expect(mergeRoster([morning], [{ ...night, to: "08:00" }]).conflicts).toHaveLength(1);
    expect(mergeRoster([off], [morning]).conflicts).toHaveLength(1);
    expect(mergeRoster([night], [off]).accepted).toEqual([off]);
    expect(mergeRoster([], [night, { ...night, from: "23:00" }]).conflicts).toHaveLength(1);
  });
  it("repeats at the local wall clock across a change of season", () => {
    const rows = repeatSlot({ ...morning, day: "2027-03-21" }, 3, 7);
    expect(rows.map(s => s.day)).toEqual(["2027-03-21", "2027-03-28", "2027-04-04"]);
    expect(rows.map(times)).toEqual(Array(3).fill("06:45–15:00"));
    expect(repeatSlot(morning, 53, 7)).toEqual([]);
    expect(repeatSlot(off, 4, 0)).toEqual([]);
  });
  it("supports Swedish times and a lossless backup with no event text", () => {
    const input = "torsdag 31/12 kl. 21.30–06:45\n1/1/2027 ledig\n02/01/2027 7-16\n2027-01-03 815-1630";
    const parsed = parseRoster(input, 2026);
    expect(parsed).toMatchObject({ skipped: 0, calendar: false, slots: [night, off,
      { day: "2027-01-02", from: "07:00", to: "16:00" }, { day: "2027-01-03", from: "08:15", to: "16:30" }] });
    expect(parseRoster(exportText(parsed.slots), 2030).slots).toEqual(parsed.slots);
    const extra = { ...night, title: "hidden", location: "hidden" };
    expect(cleanRoster([extra, { ...night, to: "25:11" }])).toEqual([night]);
    expect(cleanRoster(null)).toEqual([]);
  });
  it("skips implausible dates, incomplete rows, zero-length shifts and extra text", () => {
    expect(parseRoster("30/02 9-14\n16/13 09-12\n23/02 05-05\n23/02 07-28\n24/02\n25/02 9-17 extra", 2028).skipped).toBe(6);
    expect(() => parseRoster("7/5 07-16\n".repeat(601), 2026)).toThrow(/600/);
    expect(() => parseRoster(" ".repeat(1_000_001), 2026)).toThrow(/1 MB/);
  });
  it("imports only explicit single calendar times, with no titles or locations", () => {
    const part = (opts = "", zone = "") => `BEGIN:VEVENT\r\nSUMMARY:private\r\nLOCATION:private\r\nDTSTART${zone}:20261231T213000\r\nDTEND${zone}:20270101T064500\r\n${opts}\r\nEND:VEVENT\r\n`;
    const raw = "BEGIN:VCALENDAR\r\n" + part() + part("RRULE:FREQ=WEEKLY") + part("STATUS:CANCELLED") +
      part("RECURRENCE-ID:20261231T213000") + part("", ";TZID=Invalid/Zone") +
      part().replace("20270101", "20270102") + part().replace("T213000", "") + "END:VCALENDAR";
    expect(parseRoster(raw, 2026)).toEqual({ slots: [night], calendar: true, skipped: 6 });
  });
  it("converts a UTC event using the same clock as the rest of the diary", () => {
    const d = new Date("2027-02-25T10:00:00Z");
    const result = parseRoster("BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20270225T100000Z\nDTEND:20270225T180000Z\nEND:VEVENT\nEND:VCALENDAR", 2030);
    expect(result.slots[0]).toMatchObject({ day: dayOf(d), from: timeOf(d), to: timeOf(new Date(+d + 8 * 3600000)) });
  });
  it("uses different labels for morning, early and evening work", () => {
    expect(["06:00","10:00","14:30"].map(from => labelOf({ day, from, to: "18:00" }))).toEqual(["Tidigt pass","Dagpass","Kvällspass"]);
  });
});

const pep = (now: Date, rows: Slot[] = [], mood: number | null = null, sleep = 0, prior: number[] = []) =>
  encouragement({ now, work: workDay(rows, now), today: { mood, sleep }, median: 455,
    morning: now.getHours() < 11, history: prior.map((mood, i) => ({ day: addDays(dayOf(now), -1 - i), mood })) });
describe("Dagligt stöd", () => {
  it("varies by day and time without pretending to know current mood from past days", () => {
    const start = pep(at("08:00"));
    expect(pep(at("09:00"), [], null, 0, [1, 1, 1])).toEqual(start);
    expect(start.words).not.toEqual(pep(at("08:00", tomorrow)).words);
    expect(start.words).not.toEqual(pep(at("22:30")).words);
    expect(pep(at("08:00"), [], 5).suggestions).toContain("share");
    expect(pep(at("08:00"), [], null, 380).words).toContain("sömn");
    expect(start.words).not.toContain("sömn");
  });
  it("makes room for a hard day and never infers a condition", () => {
    expect(pep(at("08:00"), [], 1, 210)).toMatchObject({ low: true, repeated: false });
    expect(pep(at("08:00"), [], 1, 210, [2, 1]).repeated).toBe(true);
    expect(pep(at("08:00"), [], 3, 210, [2, 1]).repeated).toBe(false);
    expect(pep(at("08:00"), [], 1, 210, [5, 5, 5, 5, 5, 5, 1, 2]).repeated).toBe(false);
    expect(pep(at("23:00"), [night], 1).suggestions).toContain("talk");
  });
  it("shows where to call for words about not wanting to live, and leaves ordinary wishes alone", () => {
    for (const words of ["Jag vill inte leva", "orkar inte leva längre", "vill bara dö", "Jag vill dö.", "tankar på självmord", "ta mitt liv", "tänker ta livet av mig", "jag skadar mig själv", "vore bättre om jag vore död"]) expect(needsHelp(words), words).toBe(true);
    for (const words of ["Jag vill inte leva så här stressad", "ta mitt liv på allvar", "ta tillbaka mitt liv", "ta mitt liv i egna händer", "vill döpa båten", "Orkar inte leva på snabbmat", "skadade mig på gymmet", "dödstrött efter natten"]) expect(needsHelp(words), words).toBe(false);
  });
  it("relates suggestions to what is next and makes space for rest after work", () => {
    expect(pep(at("18:00"), [morning]).suggestions).toContain("pack");
    expect(pep(at("16:00"), [night]).suggestions).toContain("snack");
    expect(pep(at("23:00"), [night]).suggestions).toContain("break");
    expect(pep(at("07:00", tomorrow), [night]).suggestions).toContain("rest");
    expect(pep(at("15:15", tomorrow), [morning]).suggestions).toContain("home");
    expect(pep(at("12:30", tomorrow), [off]).words).toMatch(/ledig/i);
  });
  it("keeps a chosen step only for the selected date and only from the fixed list", () => {
    const choice = { day, step: "pack", done: true } as const;
    expect(todaysChoice(choice, day)).toEqual(choice);
    expect(todaysChoice(choice, tomorrow)).toBeNull();
    expect(todaysChoice({ ...choice, step: "unknown" as never }, day)).toBeNull();
  });
  it("does not greet a night worker with morning goals or recommend daylight before sleep", () => {
    const plan = makePlan({ height: 172, startDate: day, startWeight: 70, goalWeight: 70, birthYear: 1985,
      goalDate: "2027-03-01", sex: "annat", activity: 2, sleep: 480, fluid: 2000 }, 70, day);
    const state = buildState({ profile: null, entries: [], days: [], weights: [], apple: { connected: false, last: null }, hasPassword: true }, tomorrow, day, tomorrow);
    const guide = (time: string, s: Work = night) => dayGuide(state, dayTotals(tomorrow, []), plan, at(time, tomorrow), defaults, workDay([s], at(time, tomorrow)));
    expect(guide("06:30")).toMatchObject({ greeting: "Hej i natten", morning: false, behind: false });
    expect(guide("07:05")).toMatchObject({ greeting: "Efter nattpasset", morning: false, primary: { source: "shift" } });
    expect(guide("07:05").primary.tip).not.toContain("dagsljus");
    expect(guide("09:55").morning).toBe(false);
    expect(guide("13:00")).toMatchObject({ greeting: "Efter nattpasset", behind: false });
  });
  it("recognises requests for encouragement and schedule while leaving symptom questions alone", () => {
    expect(matchTopic("När jobbar jag?")).toBe("schedule");
    expect(matchTopic("Jag behöver lite pepp")).toBe("support");
    expect(matchTopic("Är hjärtklappning under nattpass farlig?")).toBeNull();
  });
});
