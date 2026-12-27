// Hälsa: the year plan. Shared by the server, the phone app and the tests, like model.ts.
// A plan holds a few goals. Each goal has something to measure, a few milestones and small steps for the week.
import { addDays, amount, InputError, isDay, isTaskId, record, text } from "./model.ts";

export const AREAS = {
  health: "Hälsa", mind: "Mående", family: "Familj", love: "Kärlek",
  friends: "Vänner", work: "Jobb", money: "Ekonomi", joy: "Fritid",
} as const;
export type Area = keyof typeof AREAS;
export const AREA_KEYS = Object.keys(AREAS) as Area[];
/** From 1 to 10. An area without an answer is left out. */
export type Scores = Partial<Record<Area, number>>;

/** Steps that the log or the watch can tick by themselves. */
export const AUTOS = ["workout", "weigh", "food", "steps", "sleep", "water", "protein"] as const;
export type Auto = typeof AUTOS[number];

/** `trained` is days with a session, over the whole year. The others are an average of the latest days. */
const RANGES = { sleep: [240, 660, 0], steps: [1000, 50000, 0], trained: [2, 366, 0], mood: [1, 5, 1], pulse: [35, 100, 0] } as const;
export type Measured = keyof typeof RANGES;
export type Measure =
  /** The weight goal lives in the profile, so there is only one of it. */
  | { kind: "weight" }
  | { kind: Measured; to: number }
  /** Counts itself: how many times the goal's own steps were ticked this year. */
  | { kind: "ticked"; unit: string; to: number }
  | { kind: "count"; unit: string; from: number; to: number; now: number };

export interface Milestone { id: string; title: string; due?: string; done?: string }
export interface Task { id: string; title: string; /** For a day with little strength. */ small?: string; /** Days in a week. */ times: number; minutes?: number; auto?: Auto }
export interface Goal { id: string; area: Area; title: string; measure?: Measure; due?: string; milestones: Milestone[]; tasks: Task[]; done?: string }
/** How a week went, kept so that a later change of the plan does not rewrite it. */
export interface WeekNote { done: number; of: number; good?: string; hard?: string }
export interface YearPlan {
  year: number;
  /** The day the plan was made. */
  since: string;
  /** One sentence in the owner's own voice. */
  vision: string;
  /** What the owner wrote about the last day of the year. */
  letter?: string;
  /** One short theme for each quarter. */
  stages: string[];
  goals: Goal[];
  wheel: { months: Record<string, Scores>; want: Scores };
  weeks: Record<string, WeekNote>;
}

export const STAGES = ["Kom i gång", "Bygg på", "Håll i", "Gå i mål"];
const MOST = { goals: 6, tasks: 4, milestones: 6 };

export function yearOf(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 2026 || (value as number) > 2100) throw new InputError("Planen saknar år.");
  return value as number;
}

/** Ten letters and digits, enough to never meet the same one twice in one plan. */
export const shortId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), byte => byte.toString(16).padStart(2, "0")).join("");

// ---------- the calendar of the year ----------

const weekdayOf = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
export const mondayOf = (day: string) => addDays(day, -weekdayOf(day));
/** The week with the fourth of January is the first of the year (ISO 8601). */
export const firstMonday = (year: number) => mondayOf(`${year}-01-04`);
/** Every Monday of the year, 52 or 53 of them. */
export function mondaysOf(year: number): string[] {
  const end = firstMonday(year + 1), all: string[] = [];
  for (let day = firstMonday(year); day < end; day = addDays(day, 7)) all.push(day);
  return all;
}
/** Twelve weeks to work in and one to look back, four times a year. Null before the first week. */
export function stageOf(year: number, day: string): { stage: number; week: number; of: 12; rest: boolean; number: number } | null {
  const index = mondaysOf(year).indexOf(mondayOf(day));
  if (index < 0) return null;
  const stage = Math.min(3, Math.floor(index / 13)), week = index - stage * 13 + 1;
  return { stage, week, of: 12, rest: week > 12, number: index + 1 };
}

// ---------- only what belongs ----------

const list = (value: unknown, most: number) => (Array.isArray(value) ? value : []).slice(0, most).map(record);
const optional = <T extends object>(part: T) => Object.fromEntries(Object.entries(part).filter(([, value]) => value !== undefined && value !== "")) as Partial<T>;

function cleanMeasure(value: unknown): Measure | undefined {
  const raw = record(value);
  if (raw.kind === "weight") return { kind: "weight" };
  if (typeof raw.kind === "string" && Object.prototype.hasOwnProperty.call(RANGES, raw.kind)) {
    const kind = raw.kind as Measured, [min, max, decimals] = RANGES[kind], to = amount(raw.to, min, max, decimals);
    return to === undefined ? undefined : { kind, to };
  }
  if (raw.kind === "ticked") {
    const to = amount(raw.to, 2, 2600);
    return to === undefined ? undefined : { kind: "ticked", unit: text(raw.unit, 20) || "gånger", to };
  }
  if (raw.kind !== "count") return undefined;
  const from = amount(raw.from, 0, 1e8, 1) ?? 0, to = amount(raw.to, 0, 1e8, 1);
  return to === undefined || to === from ? undefined : { kind: "count", unit: text(raw.unit, 20), from, to, now: amount(raw.now, 0, 1e8, 1) ?? from };
}

export function cleanScores(value: unknown): Scores {
  const raw = record(value), scores: Scores = {};
  for (const area of AREA_KEYS) { const score = amount(raw[area], 1, 10); if (raw[area] !== undefined && score) scores[area] = score; }
  return scores;
}

function cleanGoal(raw: Record<string, unknown>, year: number, idOf: (value: unknown) => string): Goal | null {
  const title = text(raw.title, 80), day = (value: unknown) => isDay(value) && value >= `${year - 1}-12-01` && value <= `${year}-12-31` ? value : undefined;
  if (!title) return null;
  const id = idOf(raw.id), tasks = list(raw.tasks, MOST.tasks).map(row => ({
    id: idOf(row.id), title: text(row.title, 70), times: amount(row.times, 1, 7) ?? 1,
    ...optional({ small: text(row.small, 70), minutes: row.minutes ? amount(row.minutes, 1, 600) : undefined, auto: AUTOS.includes(row.auto as Auto) ? row.auto as Auto : undefined }),
  })).filter(row => row.title);
  const measure = cleanMeasure(raw.measure);
  return {
    id, area: AREA_KEYS.includes(raw.area as Area) ? raw.area as Area : "joy", title,
    // Steps that tick themselves leave no row to count.
    ...optional({ measure: measure?.kind === "ticked" && tasks.every(({ auto }) => auto) ? undefined : measure, due: day(raw.due), done: day(raw.done) }),
    milestones: list(raw.milestones, MOST.milestones).map(row => ({ id: idOf(row.id), title: text(row.title, 80), ...optional({ due: day(row.due), done: day(row.done) }) }))
      .filter(row => row.title).sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9")),
    tasks,
  };
}

/** Each step keeps its id for as long as it exists, because the log points at it. */
function ids() {
  const taken = new Set<string>();
  return (value: unknown) => {
    const id = isTaskId(value) && !taken.has(value) ? value : shortId();
    taken.add(id);
    return id;
  };
}

export function cleanYear(value: unknown): YearPlan {
  const raw = record(value), year = yearOf(raw.year);
  const idOf = ids(), goals = list(raw.goals, MOST.goals).map(goal => cleanGoal(goal, year, idOf)).filter((goal): goal is Goal => !!goal);
  if (!goals.length) throw new InputError("Planen behöver minst ett mål.");
  const stages = Array.isArray(raw.stages) ? raw.stages.map(stage => text(stage, 40)) : [], wheel = record(raw.wheel);
  const letter = text(raw.letter, 1200);
  return {
    year, since: isDay(raw.since) ? raw.since : `${year}-01-01`, vision: text(raw.vision, 200), ...(letter && { letter }),
    stages: STAGES.map((usual, i) => stages[i] || usual), goals,
    wheel: {
      want: cleanScores(wheel.want),
      months: Object.fromEntries(Object.entries(record(wheel.months)).filter(([month]) => isDay(`${month}-01`)).slice(-24).map(([month, scores]) => [month, cleanScores(scores)])),
    },
    weeks: Object.fromEntries(Object.entries(record(raw.weeks)).filter(([day]) => isDay(day) && mondayOf(day) === day).slice(-60).map(([day, note]) => {
      const { done, of, good, hard } = record(note);
      return [day, { done: amount(done, 0, 99) ?? 0, of: amount(of, 0, 99) ?? 0, ...optional({ good: text(good, 240), hard: text(hard, 240) }) }];
    })),
  };
}

export type Proposal = Pick<YearPlan, "vision" | "stages" | "goals">;
/** An answer from the AI, held to what the app can show. With a budget, also to what a person can carry in a week. */
export function cleanProposal(value: unknown, year: number, today: string, budget?: number): Proposal | null {
  const raw = record(value);
  let plan: YearPlan;
  try { plan = cleanYear({ ...raw, year, since: today }); } catch { return null; }
  // The weight goal is the app's own. Dates that have passed help nobody.
  const ahead = (day: string | undefined) => day && day > today ? day : undefined;
  const goals = plan.goals.filter(goal => goal.measure?.kind !== "weight").slice(0, MOST.goals - 1).map(({ due, ...goal }) => ({
    ...goal, ...(ahead(due) && { due }), milestones: goal.milestones.map(({ due: day, ...row }) => ({ ...row, ...(ahead(day) && { due: day }) })), tasks: goal.tasks.slice(0, budget ? 2 : MOST.tasks),
  }));
  if (!goals.length) return null;
  if (!budget) return { vision: plan.vision, stages: plan.stages, goals };
  // Too much is the usual reason why a plan ends in January. The most frequent step gives way first.
  const tasks = goals.flatMap(goal => goal.tasks);
  while (tasks.reduce((sum, task) => sum + task.times, 0) > budget) {
    const most = tasks.reduce((a, b) => b.times > a.times ? b : a);
    if (most.times <= 1) break;
    most.times--;
  }
  return { vision: plan.vision, stages: plan.stages, goals };
}
