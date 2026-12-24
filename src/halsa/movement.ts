// How much the day's movement adds to the daily target. The base already holds an ordinary day without training.
import { format, sessions, type DayRow, type Entry, type Plan, type Profile } from "../../supabase/functions/halsa/model.ts";
import { stepsPerMinute } from "./activities";
import { duration } from "./time";

/** Steps that an ordinary day holds, by the owner's choice under "Vardagen utan träning". */
const EVERYDAY_STEPS = { 1: 5000, 2: 7500, 3: 10000, 4: 12500 } as const;
/** Walking costs about half a kilocalorie per kilo and kilometre on top of standing still (ACSM), at 0.72 m a step. */
const PER_STEP_AND_KILO = 0.5 * 0.00072;

export interface MovementRow { label: string; detail: string; kcal: number }
export interface Movement {
  /** Whole tens added to the day's target. */
  extra: number;
  rows: MovementRow[];
  /** What the watch measured, when it says more than the log does. */
  watch: boolean;
  /** The owner has chosen a target without movement. */
  off: boolean;
}

/** Energy that a session adds on top of rest. Rows from before `met` was kept hold the energy at rest as well. */
export function sessionEnergy({ source, body }: Pick<Entry, "source" | "body">, weight: number): number {
  const kcal = body.kcal ?? 0;
  return source === "apple" || body.met ? kcal : Math.max(0, kcal - weight * (body.minutes ?? 0) / 60);
}

export function movement(profile: Profile, plan: Plan, weight: number, entries: Entry[], row: DayRow | null): Movement {
  const done = sessions(entries);
  const rows: MovementRow[] = done.map(entry => ({
    label: entry.body.title ?? "Aktivitet", detail: duration(entry.body.minutes ?? 0), kcal: Math.round(sessionEnergy(entry, weight)),
  })).filter(({ kcal }) => kcal > 0);

  // Steps taken during a logged session are in that session's energy already.
  const inside = done.reduce((sum, { body }) => sum + stepsPerMinute(body.title ?? "") * (body.minutes ?? 0), 0);
  const usual = EVERYDAY_STEPS[profile.activity], beyond = Math.round((row?.steps ?? 0) - inside - usual);
  const walked = Math.round(beyond * PER_STEP_AND_KILO * weight);
  if (walked >= 10) rows.push({ label: "Fler steg än en vanlig dag", detail: `${format(beyond)} fler än ${format(usual)}`, kcal: walked });
  const logged = rows.reduce((sum, { kcal }) => sum + kcal, 0);

  // The watch counts all movement, so the part that belongs to an ordinary day is taken away.
  const active = Math.round(Number(row?.active_kcal ?? 0)), measured = active - plan.everyday;
  const watch = measured > logged;
  const best = Math.floor(Math.max(0, watch ? measured : logged) / 10) * 10;
  const off = profile.moves === false;
  return {
    extra: off ? 0 : best, off, watch,
    rows: watch ? [{ label: "Klockans aktiva energi", detail: `${format(active)} kcal, varav ${format(plan.everyday)} hör till vardagen`, kcal: measured }] : rows,
  };
}

/** The plan for one day. What is added goes to carbohydrates, the fuel for movement. */
export function dayPlan(plan: Plan, extra: number): Plan {
  return extra ? { ...plan, kcal: plan.kcal + extra, carbs: plan.carbs + Math.round(extra / 4 / 5) * 5 } : plan;
}
