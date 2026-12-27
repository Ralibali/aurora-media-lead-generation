// Breaks the year into weeks and days. Lays the week's steps around the shifts, ticks what the log and the watch
// already know, and works out how far each goal has come. Pure functions, so every rule can be tested.
import { addDays, daysBetween, format, weightTrend, type Plan, type Profile, type State, type Tick, type Totals } from "../../supabase/functions/halsa/model.ts";
import { AREAS, firstMonday, mondayOf, stageOf, type Goal, type Task, type YearPlan } from "../../supabase/functions/halsa/year.ts";
import { namesActivity, sameActivity } from "./activities";
import { endDay, isNight, isWork, type Slot, type Work } from "./roster";
import { duration, kilos } from "./time";
import { MOODS } from "./moods";

/** Everything that says whether a step was done. */
export interface Facts { plan: Plan; totals: Map<string, Totals>; ticks: Map<string, Map<string, Tick>> }
export function factsOf(state: Pick<State, "totals" | "ticks">, plan: Plan): Facts {
  const ticks = new Map<string, Map<string, Tick>>();
  for (const tick of state.ticks ?? []) ticks.set(tick.day, (ticks.get(tick.day) ?? new Map()).set(tick.task, tick));
  return { plan, totals: new Map(state.totals.map(total => [total.day, total])), ticks };
}

export type Done = "own" | "small" | "auto";
/** These follow from the day as a whole. They count in the week but take no place in the list of things to do. */
const DAY_LONG = new Set(["food", "steps", "sleep", "water", "protein"]);
export const isDayLong = (task: Task) => !!task.auto && DAY_LONG.has(task.auto);

/** Which steps are done on a day. One workout never ticks two of them. */
export function doneOn(year: YearPlan, day: string, { plan, totals, ticks }: Facts): Map<string, Done> {
  const done = new Map<string, Done>(), total = totals.get(day), tasks = year.goals.flatMap(goal => goal.tasks);
  for (const { id } of tasks) { const tick = ticks.get(day)?.get(id); if (tick) done.set(id, tick.small ? "small" : "own"); }
  if (!total) return done;
  const reached: Partial<Record<NonNullable<Task["auto"]>, boolean>> = {
    weigh: total.weight !== null, food: total.logged, steps: total.steps >= plan.steps, water: total.fluid >= plan.fluid,
    sleep: total.sleep >= plan.sleep - 30, protein: total.protein >= plan.protein * 0.95,
  };
  for (const { id, auto } of tasks) if (auto && reached[auto] && !done.has(id)) done.set(id, "auto");
  // "Löpning 30 min" needs a run. "Träna 30 min" takes whatever is left.
  let left = [...(total.did ?? [])];
  const waiting = tasks.filter(task => task.auto === "workout" && !done.has(task.id)), named = waiting.filter(task => namesActivity(task.title));
  for (const { id, title } of [...named, ...waiting.filter(task => !named.includes(task))]) {
    const found = left.findIndex(session => !namesActivity(title) || sameActivity(title, session));
    if (found < 0) continue;
    left = left.filter((_, i) => i !== found);
    done.set(id, "auto");
  }
  return done;
}

// ---------- what the shifts leave room for ----------

export type DayKind = "free" | "open" | "day" | "evening" | "night" | "between" | "after";
export interface Look { kind: DayKind; /** One word for the week's row. */ label: string; /** How many steps fit. */ room: number; /** Only small ones. */ light: boolean }
const LOOKS: Record<DayKind, Look> = {
  free: { kind: "free", label: "Ledig", room: 3, light: false }, open: { kind: "open", label: "", room: 2, light: false },
  day: { kind: "day", label: "Dag", room: 2, light: false }, evening: { kind: "evening", label: "Kväll", room: 2, light: false },
  night: { kind: "night", label: "Natt", room: 1, light: false }, between: { kind: "between", label: "Natt", room: 1, light: true },
  after: { kind: "after", label: "Av natt", room: 1, light: true },
};
export function lookOf(day: string, rows: Slot[]): Look {
  // A provisional shift is a maybe, and never moves a step.
  const work = rows.filter((slot): slot is Work => isWork(slot) && !slot.tentative), starts = work.find(shift => shift.day === day);
  const cameHome = work.some(shift => shift.day !== day && isNight(shift) && endDay(shift) === day);
  if (starts) return LOOKS[isNight(starts) ? cameHome ? "between" : "night" : starts.from >= "12:00" ? "evening" : "day"];
  if (cameHome) return LOOKS.after;
  if (rows.some(slot => slot.off && slot.day === day)) return LOOKS.free;
  // In a week with shifts, a day without one is most likely free.
  return rows.some(slot => Math.abs(daysBetween(slot.day, day)) <= 3) ? { ...LOOKS.free, label: "" } : LOOKS.open;
}

// ---------- the week ----------

export interface Step { goal: Goal; task: Task; done: Done | null; /** The smaller version is enough today. */ light: boolean }
export interface WeekDay { day: string; look: Look; steps: Step[] }
export interface Skips { day: string; tasks: string[] }

const HEAVY = 40;
const comfort: Record<DayKind, number> = { free: 3, open: 2.5, evening: 1.6, day: 1.4, night: 0.4, between: -1, after: 0 };

/** Monday to Sunday: what was done, and where the rest fits. What does not fit is left out, never saved up. */
export function layWeek(year: YearPlan, today: string, rows: Slot[], facts: Facts, skips?: Skips | null): WeekDay[] {
  const monday = mondayOf(today), days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const looks = new Map(days.map(day => [day, lookOf(day, rows)])), done = new Map(days.map(day => [day, doneOn(year, day, facts)]));
  const items = year.goals.filter(goal => !goal.done).flatMap(goal => goal.tasks.filter(task => !isDayLong(task)).map(task => ({ goal, task })));
  const placed = new Map<string, { goal: Goal; task: Task }[]>(days.map(day => [day, []]));
  // Today's own ticks are left out of the count, so that the list never moves while the owner ticks it off.
  const ahead = days.filter(day => day >= today), before = days.filter(day => day < today && day >= year.since);
  const waiting = items.map((item, order) => {
    const used = before.filter(day => done.get(day)!.has(item.task.id));
    return { ...item, order, used, need: Math.min(ahead.length, item.task.times - used.length) };
  }).filter(({ need }) => need > 0)
    .sort((a, b) => b.need - a.need || (b.task.minutes ?? 0) - (a.task.minutes ?? 0) || a.order - b.order);
  /** Puts a step on the best of the open days, and says whether there was one. */
  const place = (goal: Goal, task: Task, used: string[], open: string[]) => {
    const heavy = (task.minutes ?? 0) >= HEAVY, apart = task.times <= 3 ? 2 : 1;
    let best: { day: string; score: number } | null = null;
    for (const day of open) {
      const look = looks.get(day)!, taken = placed.get(day)!;
      // A step for almost every day may stand beside the others. All else keeps to the room there is.
      if (used.includes(day) || taken.length >= look.room + (task.times >= 6 ? 1 : 0)) continue;
      const gap = used.length ? Math.min(...used.map(other => Math.abs(daysBetween(other, day)))) : 7;
      if (gap < apart) continue;
      const score = comfort[look.kind] * (heavy ? 1.6 : 0.6) + Math.min(gap, 7 / task.times) * 0.8 - taken.length * 1.3 - daysBetween(today, day) * 0.12 - (heavy && look.light ? 3 : 0);
      if (!best || score > best.score + 1e-9) best = { day, score };
    }
    if (!best) return false;
    used.push(best.day);
    placed.get(best.day)!.push({ goal, task });
    return true;
  };
  for (const { goal, task, used, need } of waiting) for (let n = 0; n < need && place(goal, task, used, ahead); n++);
  // What is put off moves to a later day with room. The rest of today's list stays as it was.
  for (const id of skips?.day === today ? skips.tasks : []) {
    const list = placed.get(today) ?? [], at = list.findIndex(({ task }) => task.id === id);
    if (at < 0) continue;
    const [{ goal, task }] = list.splice(at, 1);
    place(goal, task, days.filter(day => day !== today && (done.get(day)!.has(id) || placed.get(day)!.some(other => other.task.id === id))), ahead.slice(1));
  }
  return days.map(day => {
    const look = looks.get(day)!, ticked = done.get(day)!;
    const planned = day >= today ? placed.get(day)! : [], extra = items.filter(item => ticked.has(item.task.id) && !planned.some(other => other.task === item.task));
    const order = new Map(items.map(({ task }, i) => [task, i]));
    return { day, look, steps: [...planned, ...extra].sort((a, b) => order.get(a.task)! - order.get(b.task)!).map(item => ({ ...item, done: ticked.get(item.task.id) ?? null, light: look.light })) };
  });
}

/** Days a step was done in a week, never more than were planned. */
export function countIn(year: YearPlan, monday: string, facts: Facts, last = addDays(monday, 6)): Map<string, number> {
  const count = new Map<string, number>();
  for (let day = monday > year.since ? monday : year.since; day <= last; day = addDays(day, 1)) for (const id of doneOn(year, day, facts).keys()) count.set(id, (count.get(id) ?? 0) + 1);
  return count;
}
export interface Score { done: number; of: number }
/** The share of the week's plan. A week that began before the plan asks for less. */
export function weekScore(year: YearPlan, monday: string, facts: Facts): Score {
  const kept = year.weeks[monday];
  if (kept) return { done: kept.done, of: kept.of };
  const room = Math.min(7, 7 - daysBetween(monday, year.since)), count = countIn(year, monday, facts);
  if (room <= 0) return { done: 0, of: 0 };
  return year.goals.flatMap(goal => goal.tasks.map(task => ({ goal, task }))).reduce((sum, { goal, task }) => {
    const most = Math.min(task.times, room), did = Math.min(most, count.get(task.id) ?? 0);
    return { done: sum.done + did, of: sum.of + (goal.done ? did : most) };
  }, { done: 0, of: 0 });
}
export const shareOf = ({ done, of }: Score) => of ? Math.min(1, done / of) : 0;

// ---------- the goals ----------

export interface Progress { share: number | null; /** "5 av 12 böcker" */ text: string; reached: boolean }
const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
/** The latest days that hold a value, at most `most` of them. */
const latest = (totals: Totals[], read: (total: Totals) => number | null | undefined, most: number) =>
  totals.map(read).filter((value): value is number => typeof value === "number" && value > 0).slice(-most);
const share = (value: number) => Math.max(0, Math.min(1, value));

export function progressOf(goal: Goal, state: Pick<State, "totals" | "weights" | "trained" | "ticked">, profile: Profile): Progress {
  const { measure } = goal, done = !!goal.done;
  const steps = goal.milestones.length, taken = goal.milestones.filter(row => row.done).length;
  if (!measure) return { share: done ? 1 : steps ? taken / steps : null, text: steps ? `${taken} av ${steps} delmål` : "", reached: done };
  if (measure.kind === "weight") {
    const now = weightTrend(state.weights).at(-1)?.trend ?? profile.startWeight, whole = profile.startWeight - profile.goalWeight;
    return { share: whole ? share((profile.startWeight - now) / whole) : 1, text: `${kilos(now)} kg nu, mål ${kilos(profile.goalWeight)}`, reached: done || (whole > 0 ? now <= profile.goalWeight : now >= profile.goalWeight) };
  }
  if (measure.kind === "count") {
    const { from, to, now, unit } = measure, value = Math.min(1, Math.max(0, (now - from) / (to - from)));
    return { share: done ? 1 : value, text: `${number(now)} av ${number(to)}${unit ? ` ${unit}` : ""}`, reached: done || value >= 1 };
  }
  const { to } = measure;
  if (measure.kind === "trained" || measure.kind === "ticked") {
    const count = measure.kind === "trained" ? state.trained ?? 0 : state.ticked?.[goal.id] ?? 0;
    return { share: done ? 1 : share(count / to), text: `${count} av ${to} ${measure.kind === "ticked" ? measure.unit : "dagar med träning"}`, reached: done || count >= to };
  }
  const now = measure.kind === "sleep" ? average(latest(state.totals, day => day.sleep, 7)) : measure.kind === "steps" ? average(latest(state.totals, day => day.steps, 7))
    : measure.kind === "mood" ? average(latest(state.totals, day => day.mood, 14)) : average(latest(state.totals, day => day.resting, 7));
  if (now === null) return { share: done ? 1 : 0, text: "Inga värden än", reached: done };
  const write = (value: number) => measure.kind === "sleep" ? duration(value) : measure.kind === "steps" ? `${format(value)} steg` : measure.kind === "mood" ? MOODS[Math.round(value) - 1].label : `${format(value)} slag/min`;
  // A resting pulse is better when it is lower.
  const reached = measure.kind === "pulse" ? now <= to : now >= to;
  return { share: done || reached ? 1 : share(measure.kind === "pulse" ? to / now : measure.kind === "mood" ? (now - 1) / Math.max(0.1, to - 1) : now / to), text: `${write(now)} i snitt, mål ${write(to)}`, reached: done || reached };
}
const number = (value: number) => format(value, value % 1 ? 1 : 0);

/** The milestone that comes next, over all goals. */
export function nextMilestone(year: YearPlan) {
  return year.goals.filter(goal => !goal.done).flatMap(goal => goal.milestones.filter(row => !row.done).slice(0, 1).map(row => ({ goal, row })))
    .sort((a, b) => (a.row.due ?? "9").localeCompare(b.row.due ?? "9"))[0] ?? null;
}

// ---------- looking back ----------

export interface Change { task: Task; goal: Goal; times: number; text: string }
/** What two weeks in a row say about a step: ask for less where little was done, offer more where all of it was. */
export function changesFor(year: YearPlan, monday: string, facts: Facts): Change[] {
  const before = addDays(monday, -7);
  if (year.since > before) return [];
  const [now, then] = [monday, before].map(start => countIn(year, start, facts));
  return year.goals.filter(goal => !goal.done).flatMap(goal => goal.tasks.flatMap(task => {
    const a = now.get(task.id) ?? 0, b = then.get(task.id) ?? 0, most = Math.max(a, b);
    if (task.times > 1 && most <= task.times / 2) { const times = Math.max(1, most); return [{ goal, task, times, text: `${task.title} blev ${b} och ${a} av ${task.times}. Sänk till ${times} så att det går att hålla.` }]; }
    if (task.times < 5 && a >= task.times && b >= task.times && !isDayLong(task) && task.auto !== "weigh") return [{ goal, task, times: task.times + 1, text: `${task.title} har gått bra två veckor i rad. Vill du göra det ${task.times + 1} dagar?` }];
    return [];
  })).slice(0, 3);
}
/** The week to look back at: this one from Sunday afternoon, otherwise the one before until Tuesday. */
export function weekToReview(year: YearPlan, now: Date, today: string): string | null {
  const monday = mondayOf(today), weekday = daysBetween(monday, today);
  const week = weekday === 6 && now.getHours() >= 15 ? monday : weekday <= 1 ? addDays(monday, -7) : null;
  return week && !year.weeks[week] && addDays(week, 6) > year.since ? week : null;
}

/** Finished weeks get their result written down, so that a later change of the plan does not rewrite them.
 * The week to look back at waits for the owner. Null when there is nothing to write. */
export function closeWeeks(year: YearPlan, facts: Facts, now: Date, today: string, from: string): YearPlan | null {
  const waiting = weekToReview(year, now, today), weeks = { ...year.weeks };
  for (let monday = mondayOf(year.since > from ? year.since : from); monday < mondayOf(today); monday = addDays(monday, 7)) {
    // A week that is only partly in the loaded range would get too low a result.
    if (monday === waiting || weeks[monday] || (monday < from && year.since < from)) continue;
    weeks[monday] = weekScore(year, monday, facts);
  }
  return Object.keys(weeks).length > Object.keys(year.weeks).length ? { ...year, weeks } : null;
}

/** "Etapp 1, vecka 3 av 12", or how long it is until the year begins. */
export function placeInYear(year: YearPlan, today: string): { title: string; detail: string } {
  const at = stageOf(year.year, today);
  if (at) return at.rest ? { title: `Etapp ${at.stage + 1}`, detail: "Veckan för att se tillbaka" } : { title: `Etapp ${at.stage + 1}, vecka ${at.week} av 12`, detail: year.stages[at.stage] };
  const left = daysBetween(today, firstMonday(year.year));
  return left > 0 ? { title: "Uppvärmning", detail: left === 1 ? "Första veckan börjar i morgon" : `Första veckan börjar om ${left} dagar` } : { title: `${year.year} är klart`, detail: "Se tillbaka på ditt år" };
}
export const areaName = (goal: Pick<Goal, "area">) => AREAS[goal.area];
