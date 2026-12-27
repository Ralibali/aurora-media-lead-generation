// Makes a plan without the AI, and brings over what was written in the first version of the year plan.
import { addDays, daysBetween, isDay, record, text, type Entry, type Profile } from "../../supabase/functions/halsa/model.ts";
import { AREA_KEYS, cleanYear, shortId, STAGES, type Area, type Goal, type Measure, type Milestone, type Scores, type Task, type YearPlan } from "../../supabase/functions/halsa/year.ts";
import type { Told } from "../../supabase/functions/halsa/coach.ts";
import { capital, longDate } from "./time";

const step = (title: string, small: string, times: number, minutes: number, auto?: Task["auto"]): Omit<Task, "id"> => ({ title, small, times, minutes, ...(auto && { auto }) });
/** What to begin with in each area when nothing more is known. */
export const FIRST_STEPS: Record<Area, Omit<Task, "id">> = {
  health: step("Träna 30 min", "Gå ut i tio minuter", 2, 30, "workout"),
  mind: step("En stund utan skärm", "Fem minuter ute", 3, 20),
  family: step("En stund med hela din uppmärksamhet", "Ät ett mål utan mobilen", 3, 30),
  love: step("Gör något för er två", "Skriv något fint", 1, 60),
  friends: step("Hör av dig till en vän", "Skicka ett kort hej", 1, 10),
  work: step("Jobba på målet i 30 min", "Skriv ner nästa steg", 2, 30),
  money: step("Gå igenom veckans utgifter", "Titta på kontot", 1, 15),
  joy: step("En halvtimme för det du gillar", "Tio minuter med det du gillar", 2, 30),
};
const SPECIAL: [RegExp, Omit<Task, "id">][] = [
  [/spring|sprung|löp|milen|maraton|jogg/, step("Löpning 30 min", "Promenad 10 min", 2, 30, "workout")],
  [/styrk|gym|stark/, step("Styrketräning 45 min", "Tio minuter styrka hemma", 2, 45, "workout")],
  [/sov|sömn|sova/, step("Sov enligt ditt mål", "Lägg undan skärmen tidigt", 5, 0, "sleep")],
  [/böcker|läs/, step("Läs 20 min", "Läs en sida", 4, 20)],
  [/spara|buffert/, step("Sätt undan en slant", "Titta på kontot", 1, 5)],
];
const AREA_WORDS: [Area, RegExp][] = [
  ["health", /trän|spring|sprung|löp|milen|maraton|gym|styrk|stark|kondis|sov|sömn|cykl|simm|hälsa|steg om dagen/],
  ["money", /spar|pengar|lån|skuld|ekonomi|buffert|betal|budget|kronor| kr\b/],
  ["family", /barn|son\b|dott|familj|mamma|pappa|föräld|syskon|farmor|mormor|farfar|morfar/],
  ["love", /partner|sambo|fru\b|make|kärlek|dejt|flickvän|pojkvän|oss två/],
  ["friends", /vän|kompis|umgås|polar/],
  ["work", /jobb|arbet|kund|företag|bolag|projekt|lanser|app\b|karriär|sälj/],
  ["mind", /mått? b|mår b|må b|mående|stress|lugn|vila|ork|energi|egen tid|paus/],
];
export const areaOf = (wish: string): Area => AREA_WORDS.find(([, words]) => words.test(wish.toLowerCase()))?.[0] ?? "joy";

/** "tre gånger i veckan" is how often, not how far. */
const OFTEN = /(\d|en|ett|två|tre|fyra|fem|sex|sju)\s*(?:gång|gånger|ggr|dagar|dag|pass|kvällar)\s*(?:i|per)\s*veckan?/;
const WORDS: Record<string, number> = { en: 1, ett: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6, sju: 7 };
const oftenIn = (wish: string) => { const word = OFTEN.exec(wish.toLowerCase())?.[1]; return word ? Math.min(7, Math.max(1, WORDS[word] ?? Number(word))) : undefined; };

function measureOf(wish: string): Measure | undefined {
  const low = wish.toLowerCase();
  const hours = /sov\S*\D*(\d{1,2}(?:,5)?)\s*(?:h\b|tim)/.exec(low)?.[1], steps = /(\d[\d ]{2,6})\s*steg/.exec(low)?.[1];
  if (hours) return { kind: "sleep", to: Math.round(Number(hours.replace(",", ".")) * 60) };
  if (steps) return { kind: "steps", to: Number(steps.replace(/ /g, "")) };
  if (OFTEN.test(low)) return undefined;
  if (/milen/.test(low)) return { kind: "count", unit: "km", from: 0, to: 10, now: 0 };
  if (/halvmara/.test(low)) return { kind: "count", unit: "km", from: 0, to: 21, now: 0 };
  if (/maraton|maran/.test(low)) return { kind: "count", unit: "km", from: 0, to: 42, now: 0 };
  const found = /(\d[\d ]*(?:,\d)?) ?([a-zåäö]+)/.exec(low), to = found && Number(found[1].replace(/ /g, "").replace(",", "."));
  if (!found || !to || /kilo|kg/.test(found[2])) return undefined;
  if (/^(?:pass|träningspass)$/.test(found[2])) return { kind: "trained", to };
  if (/^(?:gånger|ggr|stunder|träffar|kvällar)$/.test(found[2])) return { kind: "ticked", unit: found[2] === "ggr" ? "gånger" : found[2], to };
  return { kind: "count", unit: found[2] === "kr" || found[2] === "kronor" ? "kr" : found[2], from: 0, to, now: 0 };
}

/** A quarter of the way at a time, for goals that can be counted. */
function quarters(measure: Measure | undefined, year: number, today: string): Milestone[] {
  if (measure?.kind !== "count" && measure?.kind !== "trained" && measure?.kind !== "ticked") return [];
  const from = measure.kind === "count" ? measure.from : 0, unit = "unit" in measure ? measure.unit : "dagar med träning";
  return ["03-31", "06-30", "09-30"].map((day, i) => ({ id: shortId(), due: `${year}-${day}`, title: `${new Intl.NumberFormat("sv-SE").format(Math.round(from + (measure.to - from) * (i + 1) / 4))} ${unit}`.trim() })).filter(row => row.due > today);
}

const OPENING = /^(?:och |att |jag (?:har |är |vill |ska )?|har |är |vill |ska )+/i;
export const wishesIn = (letter: string) => letter.split(/(?:[;\n!]|[.,](?!\d))+|\soch\s/).map(part => part.trim().replace(OPENING, "").trim()).filter(part => part.length > 2).slice(0, 4);

/** The app's own weight goal as a goal in the plan. Its figures stay in the profile. */
export function weightGoal(profile: Profile, year: number): Goal | null {
  if (profile.startWeight <= profile.goalWeight) return null;
  return {
    id: shortId(), area: "health", title: `Väg ${String(profile.goalWeight).replace(".", ",")} kg`, measure: { kind: "weight" }, milestones: [],
    ...(profile.goalDate <= `${year}-12-31` && { due: profile.goalDate }),
    tasks: [{ id: shortId(), title: "Väg dig", times: 2, auto: "weigh" }, { id: shortId(), title: "Logga maten", times: 6, auto: "food" }],
  };
}

const BUDGET = [4, 7, 10, 12];
/** Follows the owner's own words. One step for each wish, and a small one for each area to lift. */
export function localPlan(told: Told, year: number, today: string): Pick<YearPlan, "vision" | "stages" | "goals"> {
  const wishes = wishesIn(told.letter).map(wish => ({ wish, area: areaOf(wish) }));
  const more = told.lift.filter(area => !wishes.some(other => other.area === area)).map(area => ({ wish: "", area: area as Area })).slice(0, Math.max(0, 5 - wishes.length));
  const goals = [...wishes, ...more].map(({ wish, area }): Goal => {
    const measure = measureOf(wish), first = SPECIAL.find(([words]) => words.test(wish.toLowerCase()))?.[1] ?? FIRST_STEPS[area];
    return { id: shortId(), area, title: capital(wish || LIFT[area]).slice(0, 60), ...(measure && { measure }), milestones: quarters(measure, year, today), tasks: [{ id: shortId(), ...first, times: oftenIn(wish) ?? first.times }] };
  });
  const tasks = goals.flatMap(goal => goal.tasks);
  while (tasks.reduce((sum, task) => sum + task.times, 0) > BUDGET[told.time]) {
    const most = tasks.reduce((a, b) => b.times > a.times ? b : a);
    if (most.times <= 1) break;
    most.times--;
  }
  return { vision: "", stages: [...STAGES], goals };
}
export const LIFT: Record<Area, string> = {
  health: "Ta hand om kroppen", mind: "Må bättre i vardagen", family: "Mer tid med familjen", love: "Mer tid för oss två",
  friends: "Träffa vänner oftare", work: "Få plats med ett eget mål", money: "Bättre koll på ekonomin", joy: "Mer tid för det roliga",
};

/** A new plan from its parts. */
export const makeYear = (parts: Pick<YearPlan, "vision" | "stages" | "goals">, told: Pick<Told, "letter" | "now" | "lift"> | null, year: number, today: string): YearPlan => cleanYear({
  ...parts, year, since: today, letter: told?.letter, weeks: {},
  wheel: { months: told && Object.keys(told.now).length ? { [today.slice(0, 7)]: told.now } : {}, want: told ? wantedFrom(told.now, told.lift) : {} },
});
/** A changed plan from the AI, with everything that the owner has already done in the old one. */
export function mergePlan(year: YearPlan, next: Pick<YearPlan, "vision" | "stages" | "goals">): YearPlan {
  const goals = next.goals.map(goal => {
    const old = year.goals.find(({ id }) => id === goal.id);
    if (!old) return goal;
    const { measure } = goal, before = old.measure;
    return {
      // Dates that have passed were never sent, so they are put back.
      ...goal, ...(old.due && { due: goal.due ?? old.due }), ...(old.done && { done: old.done }), ...(!measure && before && { measure: before }),
      ...(measure?.kind === "count" && before?.kind === "count" && { measure: { ...measure, from: before.from, now: before.now } }),
      milestones: goal.milestones.map(row => { const { due, done } = old.milestones.find(({ id }) => id === row.id) ?? {}; return { ...row, ...(due && { due: row.due ?? due }), ...(done && { done }) }; }),
    };
  });
  // The weight goal is the app's own and was never sent, so it keeps its place at the top.
  return cleanYear({ ...year, ...next, goals: [...year.goals.filter(goal => goal.measure?.kind === "weight"), ...goals] });
}

/** The areas to lift end three steps up. The others are fine where they are. */
export function wantedFrom(now: Scores, lift: string[]): Scores {
  return Object.fromEntries(AREA_KEYS.filter(area => now[area] || lift.includes(area)).map(area => [area, lift.includes(area) ? Math.min(10, (now[area] ?? 5) + 3) : now[area]!]));
}

// ---------- the first version, which lived in the browser ----------

const OLD_AREAS: Record<string, Area> = { sleep: "mind", movement: "health", meals: "health", people: "friends", calm: "mind", play: "joy", project: "work", home: "family" };
/** What the owner wrote on Christmas Day, in the new form. The days already ticked come along as rows for the log. */
export function fromFirstVersion(value: unknown, today: string): { plan: YearPlan; entries: Entry[] } | null {
  const raw = record(value), old = Array.isArray(raw.goals) ? raw.goals.map(record) : [];
  if (!old.length) return null;
  const times = Math.max(1, Math.round((Number(raw.pace) || 3) / old.length));
  const goals = old.map(goal => ({
    from: String(goal.area), id: shortId(), area: OLD_AREAS[String(goal.area)] ?? "joy" as Area, title: capital(text(goal.wish, 100).replace(/^jag vill /i, "")), milestones: [],
    tasks: [{ id: shortId(), title: text(goal.step, 70), small: text(goal.small, 70), times }],
  })).filter(goal => goal.title && goal.tasks[0].title);
  if (!goals.length) return null;
  const days = Object.entries(record(raw.days)).filter(([day, action]) => isDay(day) && action), since = days.map(([day]) => day).sort()[0] ?? today;
  const months = Object.fromEntries(Object.entries(record(raw.balance)).map(([month, scores]) => {
    const found: Partial<Record<Area, number[]>> = {};
    for (const [area, score] of Object.entries(record(scores))) if (OLD_AREAS[area] && typeof score === "number") (found[OLD_AREAS[area]] ??= []).push(score * 2);
    return [month, Object.fromEntries(Object.entries(found).map(([area, values]) => [area, values.reduce((sum, score) => sum + score, 0) / values.length]))];
  }));
  let plan: YearPlan;
  try { plan = cleanYear({ year: 2027, since: since < today ? since : today, vision: raw.reason, stages: STAGES, goals, weeks: {}, wheel: { months, want: {} } }); } catch { return null; }
  const entries = days.flatMap(([day, action]): Entry[] => {
    const goal = goals.find(({ from }) => from === record(action).area);
    if (!goal || Math.abs(daysBetween(day, today)) > 60) return [];
    return [tickEntry({ id: goal.tasks[0].id, title: text(record(action).text, 90) || goal.tasks[0].title }, goal.id, day, today, record(action).text === goal.tasks[0].small)];
  });
  return { plan, entries };
}

// ---------- ticking a step ----------

/** The same step on the same day always gets the same id, so two devices can never tick it twice. */
function tickId(task: string, day: string) {
  let a = 0x811c9dc5, b = 0x1b873593, c = 0xcc9e2d51, d = 0x9e3779b9;
  for (const letter of `${task}|${day}|${task}`) {
    const code = letter.charCodeAt(0);
    a = Math.imul(a ^ code, 0x01000193); b = Math.imul(b + code, 0x85ebca6b) ^ (b >>> 13); c = Math.imul(c ^ (code << 3), 0xc2b2ae35) ^ (c >>> 11); d = Math.imul(d + (code << 7), 0x27d4eb2f) ^ (d >>> 15);
  }
  const hex = [a, b, c, d].map(part => (part >>> 0).toString(16).padStart(8, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
}
export function tickEntry(task: Pick<Task, "id" | "title">, goal: string, day: string, today: string, small = false): Entry {
  return { id: tickId(task.id, day), day, at: new Date(day === today ? Date.now() : `${day}T12:00:00`).toISOString(), kind: "task", source: "manual", body: { title: task.title, task: task.id, goal, ...(small && { small: true }) }, thumb: null };
}

/** "I dag", "i morgon" or "30 april". */
export const dueText = (due: string | undefined, today: string) => !due ? "" : due === today ? "i dag" : due === addDays(today, 1) ? "i morgon" : longDate(due);
