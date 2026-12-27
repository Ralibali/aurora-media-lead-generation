// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cleanCoach, cleanTold, coach, coachQuestion, type Told } from "../../supabase/functions/halsa/coach.ts";
import { addDays, cleanEntry, dayTotals, makePlan, type Entry, type Profile, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { cleanProposal, cleanYear, firstMonday, mondayOf, mondaysOf, stageOf, type Goal, type Task, type YearPlan } from "../../supabase/functions/halsa/year.ts";
import type { Slot } from "./roster";
import { changesFor, closeWeeks, doneOn, factsOf, layWeek, lookOf, nextMilestone, placeInYear, progressOf, shareOf, weekScore, weekToReview, type Facts } from "./yearDay";
import { areaOf, fromFirstVersion, localPlan, makeYear, mergePlan, tickEntry, weightGoal, wishesIn } from "./yearLocal";

// Everything here is made up. Monday 11 January 2027 begins the second week of the plan.
const MONDAY = "2027-01-11";
const profile: Profile = { startWeight: 92, startDate: "2027-01-01", goalWeight: 86, goalDate: "2027-06-01", height: 183, birthYear: 1984, sex: "man", activity: 2, kcal: null, protein: null, fluid: null, steps: null, sleep: null };
const plan = makePlan(profile, 92, MONDAY);
const task = (id: string, title: string, times: number, more: Partial<Task> = {}): Task => ({ id, title, times, small: `Lite ${title.toLowerCase()}`, ...more });
const goal = (id: string, title: string, tasks: Task[], more: Partial<Goal> = {}): Goal => ({ id, area: "joy", title, milestones: [], tasks, ...more });
const run = task("run", "Löpning 30 min", 2, { minutes: 30, auto: "workout" }), read = task("read", "Läs 20 min", 4, { minutes: 20 }), call = task("call", "Ring en vän", 1, { minutes: 10 });
const year = (more: Partial<YearPlan> = {}): YearPlan => cleanYear({
  year: 2027, since: "2027-01-04", vision: "Jag orkar mer", stages: [], weeks: {}, wheel: { months: {}, want: {} },
  goals: [goal("milen", "Springa milen", [run], { area: "health", measure: { kind: "count", unit: "km", from: 0, to: 10, now: 3 } }), goal("books", "Läsa 12 böcker", [read]), goal("friends", "Hålla kontakten", [call], { area: "friends" })],
  ...more,
});
const entry = (day: string, kind: Entry["kind"], body: Entry["body"]): Entry => ({ id: crypto.randomUUID(), day, at: `${day}T18:00:00.000Z`, kind, source: "manual", body });
function facts(entries: Entry[], from = "2027-01-04", to = addDays(MONDAY, 6)): Facts {
  const totals: Totals[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) totals.push(dayTotals(day, entries.filter(row => row.day === day), null));
  return factsOf({ totals, ticks: entries.filter(row => row.kind === "task").map(({ day, body }) => ({ day, task: body.task!, ...(body.small && { small: true as const }) })) }, plan);
}
const tick = (id: string, day: string, small = false) => entry(day, "task", { task: id, title: id, ...(small && { small: true }) });
const titles = (week: ReturnType<typeof layWeek>) => Object.fromEntries(week.map(({ day, steps }) => [day.slice(8), steps.map(({ task: { id } }) => id).join(" ")]));

describe("the year as a calendar", () => {
  it("begins with the week that holds the fourth of January", () => {
    expect([2026, 2027, 2028].map(firstMonday)).toEqual(["2025-12-29", "2027-01-04", "2028-01-03"]);
    expect([2026, 2027].map(number => mondaysOf(number).length)).toEqual([53, 52]);
  });
  it("works for twelve weeks and looks back in the thirteenth", () => {
    expect(stageOf(2027, "2027-01-03")).toBeNull();
    expect(stageOf(2027, "2027-01-20")).toMatchObject({ stage: 0, week: 3, rest: false, number: 3 });
    expect(stageOf(2027, "2027-04-01")).toMatchObject({ stage: 0, week: 13, rest: true });
    expect(stageOf(2027, "2027-04-05")).toMatchObject({ stage: 1, week: 1 });
    expect(stageOf(2026, "2026-12-31")).toMatchObject({ stage: 3, week: 14, rest: true });
  });
  it("counts down before the first week", () => {
    expect(placeInYear(year(), "2026-12-27")).toEqual({ title: "Uppvärmning", detail: "Första veckan börjar om 8 dagar" });
    expect(placeInYear(year(), "2027-01-13")).toEqual({ title: "Etapp 1, vecka 2 av 12", detail: "Kom i gång" });
    expect(placeInYear(year(), "2028-02-01").title).toBe("2027 är klart");
  });
});

describe("what may be saved", () => {
  it("keeps only known fields and gives every step an id of its own", () => {
    const clean = year({ goals: [{ ...goal("a", " Springa ", [run, { ...run }]), area: "secret", extra: "<script>" } as unknown as Goal], letter: "x".repeat(5000), weeks: { "2027-01-05": { done: 1, of: 2 }, [MONDAY]: { done: 400, of: 3, good: "Bra" } } });
    expect(clean.goals[0]).toMatchObject({ area: "joy", title: "Springa" });
    expect(clean.goals[0]).not.toHaveProperty("extra");
    expect(new Set(clean.goals[0].tasks.map(({ id }) => id)).size).toBe(2);
    expect(clean.letter).toHaveLength(1200);
    expect(Object.keys(clean.weeks)).toEqual([MONDAY]);
  });
  it("lets a goal count its ticked steps only when there is a step to tick by hand", () => {
    const [own, watch] = [task("read1", "Läs 20 min", 3), task("run01", "Löpning 30 min", 2, { auto: "workout" })].map(step => cleanYear({ year: 2027, goals: [goal("a", "Mål", [step], { measure: { kind: "ticked", unit: "", to: 40 } })] }).goals[0].measure);
    expect(own).toEqual({ kind: "ticked", unit: "gånger", to: 40 });
    expect(watch).toBeUndefined();
  });
  it("refuses a plan without a year or a goal", () => {
    expect(() => cleanYear({ goals: [goal("a", "Springa", [run])] })).toThrow("saknar år");
    expect(() => cleanYear({ year: 2027, goals: [{ title: "" }] })).toThrow("minst ett mål");
  });
  it("accepts a ticked step in the log, and nothing that is not one", () => {
    const row = tickEntry(run, "milen", MONDAY, MONDAY, true);
    expect(cleanEntry(row).body).toEqual({ title: "Löpning 30 min", task: "run", goal: "milen", small: true });
    expect(tickEntry(run, "milen", MONDAY, MONDAY).id).toBe(row.id);
    expect(tickEntry(run, "milen", addDays(MONDAY, 1), MONDAY).id).not.toBe(row.id);
    expect(() => cleanEntry({ ...row, body: { task: "a'; drop" } })).toThrow("finns inte");
  });
});

describe("the interview", () => {
  const told: Told = cleanTold({ letter: "Sprungit milen, läst 12 böcker", now: { health: 4, joy: 6, money: 99 }, lift: ["health", "nonsense"], time: 1, hinders: ["Glömmer"], shift: true, replies: [{ question: "Hur ofta?", answer: "Två gånger" }, { question: "Tom", answer: "" }] });
  it("tells the AI what the owner has written, and never a measurement", () => {
    const words = coachQuestion({ step: "plan", today: "2026-12-27", year: 2027, told });
    expect(words).toContain("Sprungit milen");
    expect(words).toContain("Hälsa 4, Ekonomi 10, Fritid 6");
    expect(words).toContain("Högst 7 gånger per vecka");
    expect(words).toContain('"Hur ofta?" Svar: """Två gånger"""');
    expect(words).not.toMatch(/Tom|nonsense|kg|kcal|puls/);
  });
  it("holds a plan to the time there is, and leaves the weight to the app", () => {
    const answer = cleanProposal({ vision: "Jag orkar", stages: ["Ett"], goals: [
      { area: "health", title: "Gå ner i vikt", measure: { kind: "weight" }, milestones: [], tasks: [task("w", "Väg dig", 7)] },
      { area: "health", title: "Springa milen", due: "2026-01-01", milestones: [{ title: "3 km", due: "2026-12-01" }, { title: "5 km", due: "2027-03-31" }], tasks: [run, read, call].map(row => ({ ...row, times: 7 })) },
      { area: "joy", title: "Läsa", milestones: [], tasks: [task("b", "Läs", 7)] },
    ] }, 2027, "2026-12-27", 7)!;
    expect(answer.goals.map(({ title }) => title)).toEqual(["Springa milen", "Läsa"]);
    expect(answer.goals[0]).not.toHaveProperty("due");
    expect(answer.goals[0].milestones.map(({ due }) => due)).toEqual([undefined, "2027-03-31"]);
    expect(answer.goals.flatMap(({ tasks }) => tasks).reduce((sum, { times }) => sum + times, 0)).toBe(7);
    expect(answer.stages).toHaveLength(4);
  });
  it("keeps short questions with choices, and a message only when it tells where to get help", () => {
    const base = { today: "2026-12-27", year: 2027, told };
    expect(cleanCoach("questions", { message: "Kul!", questions: [{ question: "Hur långt?", options: ["5 km", "5 km", "Milen", 3] }, { question: "" }] }, base)).toEqual({ questions: [{ question: "Hur långt?", options: ["5 km", "Milen"] }] });
    expect(cleanCoach("questions", { message: "Ring 90101, dygnet runt.", questions: [] }, base)).toEqual({ message: "Ring 90101, dygnet runt.", questions: [] });
    expect(cleanCoach("plan", { goals: [] }, base)).toBeNull();
  });
  it("tries the second model and then says what to do", async () => {
    const models: string[] = [];
    const send = (async (_url: string, init: RequestInit) => { models.push(JSON.parse(String(init.body)).model); return Response.json({ choices: [{ message: { content: "nej" } }] }); }) as unknown as typeof fetch;
    await expect(coach({ step: "plan", today: "2026-12-27", year: 2027, told }, "key", send)).rejects.toThrow("fortsätt utan AI");
    expect(new Set(models).size).toBe(2);
    await expect(coach({ step: "plan", today: "2026-12-27", year: 2027, told: { ...told, letter: "" } }, "key", send)).rejects.toThrow("Skriv några ord");
  });
});

describe("a plan without the AI", () => {
  const told = cleanTold({ letter: "Jag har sprungit milen, läst 12 böcker och sparat 20 000 kr. Mer tid med barnen", now: { mind: 3 }, lift: ["mind"], time: 1 });
  it("follows the owner's words", () => {
    expect(wishesIn(told.letter)).toEqual(["sprungit milen", "läst 12 böcker", "sparat 20 000 kr", "Mer tid med barnen"]);
    expect(["sprungit milen", "läst 12 böcker", "sparat 20 000 kr", "Mer tid med barnen", "bygga klart båten"].map(areaOf)).toEqual(["health", "joy", "money", "family", "joy"]);
    const { goals } = localPlan(told, 2027, "2026-12-27");
    expect(goals.map(({ area, title }) => `${area}: ${title}`)).toEqual(["health: Sprungit milen", "joy: Läst 12 böcker", "money: Sparat 20 000 kr", "family: Mer tid med barnen", "mind: Må bättre i vardagen"]);
    expect(goals[1].measure).toEqual({ kind: "count", unit: "böcker", from: 0, to: 12, now: 0 });
    expect(goals[1].milestones.map(({ title }) => title)).toEqual(["3 böcker", "6 böcker", "9 böcker"]);
    expect(goals.flatMap(({ tasks }) => tasks).reduce((sum, { times }) => sum + times, 0)).toBeLessThanOrEqual(7);
    expect(goals.every(({ tasks }) => tasks[0].small)).toBe(true);
  });
  it("knows how often from how much", () => {
    const of = (letter: string) => localPlan(cleanTold({ letter, time: 3 }), 2027, "2026-12-27").goals[0];
    expect(of("träna tre gånger i veckan")).toMatchObject({ area: "health", tasks: [{ times: 3, auto: "workout" }] });
    expect(of("träna tre gånger i veckan").measure).toBeUndefined();
    expect(of("sova 7,5 timmar").measure).toEqual({ kind: "sleep", to: 450 });
    expect(of("gå 9 000 steg om dagen").measure).toEqual({ kind: "steps", to: 9000 });
  });
  it("puts the weight goal of the app first, unless it is reached", () => {
    expect(weightGoal(profile, 2027)).toMatchObject({ title: "Väg 86 kg", measure: { kind: "weight" }, due: "2027-06-01" });
    expect(weightGoal({ ...profile, startWeight: 86 }, 2027)).toBeNull();
    const made = makeYear(localPlan(told, 2027, "2026-12-27"), told, 2027, "2026-12-27");
    expect(made).toMatchObject({ since: "2026-12-27", letter: told.letter, wheel: { months: { "2026-12": { mind: 3 } }, want: { mind: 6 } } });
  });
});

describe("the first version of Mitt 2027", () => {
  const old = { reason: "Mer ork", pace: 3, focus: {}, balance: { "2026-12": { sleep: 2, calm: 4, movement: 3 } },
    goals: [{ area: "movement", wish: "Jag vill hitta rörelse jag tycker om", step: "Ta en kort promenad", small: "Gå ut" }, { area: "play", wish: "Läsa mer", step: "Läs en stund", small: "Läs en sida" }],
    days: { "2026-12-25": { area: "play", text: "Läs en sida" }, "2026-12-26": null } };
  it("comes along with its goals, its answers and the days that were ticked", () => {
    const { plan: moved, entries } = fromFirstVersion(old, "2026-12-27")!;
    expect(moved.goals.map(({ area, title, tasks }) => [area, title, tasks[0].title, tasks[0].small, tasks[0].times])).toEqual([
      ["health", "Hitta rörelse jag tycker om", "Ta en kort promenad", "Gå ut", 2], ["joy", "Läsa mer", "Läs en stund", "Läs en sida", 2]]);
    expect(moved).toMatchObject({ vision: "Mer ork", since: "2026-12-25", wheel: { months: { "2026-12": { mind: 6, health: 6 } } } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ day: "2026-12-25", kind: "task", body: { task: moved.goals[1].tasks[0].id, small: true } });
  });
  it("is left alone when it cannot be read", () => {
    for (const bad of [null, {}, { goals: [] }, { goals: [{ area: "movement" }] }]) expect(fromFirstVersion(bad, "2026-12-27")).toBeNull();
  });
});

describe("the week around the shifts", () => {
  const rows: Slot[] = [
    { day: MONDAY, from: "07:00", to: "15:30" }, { day: "2027-01-12", from: "21:30", to: "06:30" }, { day: "2027-01-13", from: "21:30", to: "06:30" }, { day: "2027-01-16", off: true },
  ];
  it("knows a night from the day after it", () => {
    expect(["11", "12", "13", "14", "15", "16"].map(day => lookOf(`2027-01-${day}`, rows).kind)).toEqual(["day", "night", "between", "after", "free", "free"]);
    expect(lookOf(MONDAY, [{ day: MONDAY, from: "21:00", to: "07:00", tentative: true }]).kind).toBe("free");
    expect(lookOf(MONDAY, []).kind).toBe("open");
  });
  it("lays every step once or more, and spares the days around a night", () => {
    const week = layWeek(year(), MONDAY, rows, facts([]));
    const count = (id: string) => week.filter(({ steps }) => steps.some(step => step.task.id === id)).length;
    expect([count("run"), count("read"), count("call")]).toEqual([2, 4, 1]);
    for (const { look, steps } of week) expect(steps.length).toBeLessThanOrEqual(look.room);
    const runs = week.filter(({ steps }) => steps.some(step => step.task.id === "run"));
    expect(runs.every(({ look }) => !look.light)).toBe(true);
    expect(week.find(({ look }) => look.kind === "between")!.steps.every(({ light }) => light)).toBe(true);
  });
  it("does not move the list while the owner ticks it off", () => {
    const before = titles(layWeek(year(), MONDAY, rows, facts([])));
    const first = before["11"].split(" ")[0];
    const after = layWeek(year(), MONDAY, rows, facts([tick(first, MONDAY)]));
    expect(titles(after)).toEqual(before);
    expect(after[0].steps.find(({ task: { id } }) => id === first)!.done).toBe("own");
  });
  it("moves a step that is put off to another day", () => {
    const [today] = layWeek(year(), MONDAY, rows, facts([])), id = today.steps[0].task.id;
    const week = layWeek(year(), MONDAY, rows, facts([]), { day: MONDAY, tasks: [id] });
    expect(week[0].steps).toHaveLength(today.steps.length - 1);
    expect(week[0].steps.some(({ task: other }) => other.id === id)).toBe(false);
    expect(week.slice(1).some(({ steps }) => steps.some(({ task: other }) => other.id === id))).toBe(true);
  });
  it("never saves up what was missed", () => {
    const week = layWeek(year(), addDays(MONDAY, 6), [], facts([]));
    expect(week.slice(0, 6).every(({ steps }) => !steps.length)).toBe(true);
    expect(week[6].steps.length).toBeLessThanOrEqual(3);
  });
});

describe("what the log already knows", () => {
  it("ticks a run by its name, and never two steps with one session", () => {
    const both = year({ goals: [goal("a", "Springa milen", [run]), goal("b", "Bli starkare", [task("any", "Träna 30 min", 2, { auto: "workout" })])] });
    const day = (rows: Entry[]) => Object.fromEntries(doneOn(both, MONDAY, facts(rows)));
    expect(day([entry(MONDAY, "workout", { title: "Löpning", minutes: 35 })])).toEqual({ run: "auto" });
    expect(day([entry(MONDAY, "workout", { title: "Styrketräning", minutes: 40 })])).toEqual({ any: "auto" });
    expect(day([entry(MONDAY, "workout", { title: "Löpning", minutes: 35 }), entry(MONDAY, "workout", { title: "Yoga", minutes: 40 })])).toEqual({ run: "auto", any: "auto" });
    expect(day([entry(MONDAY, "workout", { title: "Löpning", minutes: 5 })])).toEqual({});
  });
  it("ticks sleep, water and the scale from the day's sums", () => {
    const daily = year({ goals: [goal("a", "Må bra", [task("sleep", "Sov", 5, { auto: "sleep" }), task("water", "Drick", 5, { auto: "water" }), task("scale", "Väg dig", 2, { auto: "weigh" })])] });
    const known = facts([entry(MONDAY, "sleep", { minutes: 430 }), entry(MONDAY, "drink", { ml: 2100, kcal: 0 }), entry(MONDAY, "weight", { kg: 91 })]);
    expect([...doneOn(daily, MONDAY, known).keys()].sort()).toEqual(["scale", "sleep", "water"]);
    // They follow from the day, so they take no place in the list.
    expect(layWeek(daily, MONDAY, [], known).flatMap(({ steps }) => steps.map(({ task: { id } }) => id)).filter(id => id !== "scale")).toEqual([]);
  });
});

describe("how it goes", () => {
  const lastWeek = [tick("run", "2027-01-05"), tick("run", "2027-01-07"), tick("read", "2027-01-05"), tick("read", "2027-01-05", true), tick("call", "2027-01-08", true)];
  it("counts a step once a day and never more than was planned", () => {
    expect(weekScore(year(), "2027-01-04", facts(lastWeek))).toEqual({ done: 4, of: 7 });
    expect(shareOf({ done: 0, of: 0 })).toBe(0);
    // The plan was made on a Friday, so that week asks for three days at most.
    expect(weekScore(year({ since: "2027-01-08" }), "2027-01-04", facts([])).of).toBe(6);
    // What was done before there was a plan is not counted either.
    expect(weekScore(year({ since: "2027-01-08" }), "2027-01-04", facts(lastWeek))).toEqual({ done: 1, of: 6 });
  });
  it("writes down a finished week, except the one to look back at", () => {
    const now = (day: string, hour: number) => new Date(2027, 0, Number(day), hour);
    expect(weekToReview(year(), now("10", 14), "2027-01-10")).toBeNull();
    expect(weekToReview(year(), now("10", 16), "2027-01-10")).toBe("2027-01-04");
    expect(weekToReview(year(), now("12", 9), "2027-01-12")).toBe("2027-01-04");
    expect(weekToReview(year(), now("13", 9), "2027-01-13")).toBeNull();
    expect(closeWeeks(year(), facts(lastWeek), now("12", 9), "2027-01-12", "2026-12-08")).toBeNull();
    const closed = closeWeeks(year(), facts(lastWeek), now("13", 9), "2027-01-13", "2026-12-08")!;
    expect(closed.weeks).toEqual({ "2027-01-04": { done: 4, of: 7 } });
    // From here on, a new plan does not rewrite it.
    expect(weekScore({ ...closed, goals: [] }, "2027-01-04", facts([]))).toEqual({ done: 4, of: 7 });
    // A week that is only partly loaded is left out.
    expect(closeWeeks(year(), facts([]), now("20", 9), "2027-01-20", "2027-01-06")!.weeks).toEqual({ [MONDAY]: { done: 0, of: 7 } });
  });
  it("suggests less of what was not done, and more of what was", () => {
    const rows = [...lastWeek, tick("run", MONDAY), tick("run", "2027-01-13")];
    expect(changesFor(year(), MONDAY, facts(rows)).map(({ task: { id }, times }) => [id, times])).toEqual([["run", 3], ["read", 1]]);
    expect(changesFor(year({ since: MONDAY }), MONDAY, facts(rows))).toEqual([]);
  });
  it("follows each kind of goal", () => {
    const state = { totals: [dayTotals(MONDAY, [entry(MONDAY, "sleep", { minutes: 420 }), entry(MONDAY, "mood", { level: 4 })], { day: MONDAY, steps: 6000, active_kcal: null, exercise_min: null, resting_hr: 60, km: null })], weights: [{ day: "2027-01-01", kg: 92 }, { day: MONDAY, kg: 89 }], trained: 12, ticked: { g: 3 } } as Pick<State, "totals" | "weights" | "trained" | "ticked">;
    const of = (measure: Goal["measure"], more: Partial<Goal> = {}) => progressOf(goal("g", "Mål", [], { measure, ...more }), state, profile);
    expect(of({ kind: "count", unit: "km", from: 0, to: 10, now: 3 })).toEqual({ share: 0.3, text: "3 av 10 km", reached: false });
    expect(of({ kind: "trained", to: 100 })).toMatchObject({ share: 0.12, text: "12 av 100 dagar med träning" });
    expect(of({ kind: "ticked", unit: "stunder", to: 12 })).toEqual({ share: 0.25, text: "3 av 12 stunder", reached: false });
    expect(of({ kind: "sleep", to: 450 }).text).toBe("7 h i snitt, mål 7 h 30 min");
    expect(of({ kind: "steps", to: 5000 })).toMatchObject({ share: 1, reached: true });
    expect(of({ kind: "pulse", to: 55 }).reached).toBe(false);
    expect(of({ kind: "mood", to: 4 })).toMatchObject({ share: 1, text: "Bra i snitt, mål Bra" });
    expect(of({ kind: "weight" })).toMatchObject({ reached: false, text: expect.stringContaining("mål 86") });
    expect(of(undefined, { milestones: [{ id: "one", title: "Ett", done: MONDAY }, { id: "two", title: "Två" }] })).toEqual({ share: 0.5, text: "1 av 2 delmål", reached: false });
    expect(of(undefined, { done: MONDAY }).reached).toBe(true);
  });
  it("finds the milestone that comes next", () => {
    const plan = year({ goals: [goal("a", "Ett", [run], { milestones: [{ id: "aaa", title: "Klar", due: "2027-02-01", done: MONDAY }, { id: "bbb", title: "Sen", due: "2027-05-01" }] }), goal("b", "Två", [read], { milestones: [{ id: "ccc", title: "Snart", due: "2027-03-01" }] })] });
    expect(nextMilestone(plan)?.row.title).toBe("Snart");
  });
  it("changes a plan without losing what is done", () => {
    const old = year({ goals: [weightGoal(profile, 2027)!, goal("milen", "Springa milen", [run], { measure: { kind: "count", unit: "km", from: 0, to: 10, now: 6 }, milestones: [{ id: "five", title: "5 km", done: MONDAY }] })], letter: "Milen", weeks: { "2027-01-04": { done: 1, of: 2 } } });
    const next = mergePlan(old, { vision: "Ny", stages: old.stages, goals: [goal("milen", "Springa halvmaran", [run], { measure: { kind: "count", unit: "km", from: 0, to: 21, now: 0 }, milestones: [{ id: "five", title: "5 km" }, { id: "ten", title: "10 km" }] })] });
    expect(next.goals.map(({ title }) => title)).toEqual(["Väg 86 kg", "Springa halvmaran"]);
    expect(next.goals[1]).toMatchObject({ measure: { to: 21, now: 6 }, milestones: [{ title: "5 km", done: MONDAY }, { title: "10 km" }] });
    expect(next).toMatchObject({ letter: "Milen", since: old.since, weeks: old.weeks });
  });
  it("sends no date that has passed, keeps it all the same, and never trims a plan the owner has built", () => {
    const four = ["one01", "two02", "three", "four4"].map(id => task(id, `Gör ${id}`, 7));
    const old = year({ goals: [goal("milen", "Springa milen", four, { due: "2027-01-05", milestones: [{ id: "five", title: "5 km", due: "2027-01-06", done: "2027-01-06" }] })] });
    const base = { today: MONDAY, year: 2027, told: cleanTold({ letter: "Milen", time: 0 }) };
    const sent = cleanProposal(old, 2027, MONDAY)!;
    expect(coachQuestion({ ...base, step: "change", plan: sent, wish: "Mindre" })).not.toMatch(/"due"|Högst/);
    const { plan } = cleanCoach("change", sent, base)!;
    expect(plan!.goals[0].tasks.map(({ times }) => times)).toEqual([7, 7, 7, 7]);
    expect(mergePlan(old, plan!).goals).toEqual(old.goals);
  });
});
it("keeps Monday as the first day", () => { expect(mondayOf("2027-01-17")).toBe(MONDAY); });
