// Everything the phone has delivered for one day, in words, and what is new since the owner last looked.
import { GROUPS, MEASURES } from "../../supabase/functions/halsa/measures.ts";
import { format, type State } from "../../supabase/functions/halsa/model.ts";
import { recall, remember } from "./storage";
import { duration, litres } from "./time";
import { MOODS } from "./ui";

type Group = keyof typeof GROUPS | "other";
export const GROUP_NAMES: Record<Group, string> = { ...GROUPS, other: "Fler mått" };
export interface Reading { key: string; label: string; value: string; group: Group }

const minutes = (unit: string, value: number) => unit === "min" && value >= 60 ? duration(value) : `${format(value)} ${unit}`;
const plain = (name: string) => { const words = name.replace(/_/g, " "); return words.charAt(0).toUpperCase() + words.slice(1); };

export function readings(state: State): Reading[] {
  const { dayRow: row, entries } = state, apple = entries.filter(entry => entry.source === "apple"), found: Reading[] = [];
  const add = (group: Group, key: string, label: string, value: string | false | null | undefined) => { if (value) found.push({ group, key, label, value }); };
  const of = (kind: string) => apple.filter(entry => entry.kind === kind);

  const sleep = of("sleep")[0]?.body, weight = of("weight").at(-1)?.body.kg, water = of("drink")[0]?.body.ml, mood = of("mood").at(-1)?.body.level, runs = of("workout");
  add("night", "sleep", "Sömn", sleep?.minutes && duration(sleep.minutes));
  add("night", "core", "Bassömn", sleep?.core && duration(sleep.core));
  add("night", "deep", "Djupsömn", sleep?.deep && duration(sleep.deep));
  add("night", "rem", "REM-sömn", sleep?.rem && duration(sleep.rem));
  add("night", "awake", "Vaken i sängen", sleep?.awake && duration(sleep.awake));
  add("heart", "resting", "Vilopuls", row?.resting_hr != null && `${format(row.resting_hr)} slag/min`);
  add("move", "steps", "Steg", row?.steps != null && format(row.steps));
  add("move", "km", "Gång och löpning", row?.km != null && `${format(row.km, 1)} km`);
  add("move", "active", "Aktiv energi", row?.active_kcal != null && `${format(row.active_kcal)} kcal`);
  add("move", "exercise", "Träningstid", row?.exercise_min != null && minutes("min", row.exercise_min));
  add("move", "workouts", "Träningspass", runs.length > 0 && runs.map(({ body }) => `${body.title} ${format(body.minutes ?? 0)} min`).join(", "));
  add("life", "water", "Vatten", water && `${litres(water)} l`);
  add("life", "mood", "Sinnestillstånd", mood && MOODS.find(({ level }) => level === mood)?.label);
  add("body", "weight", "Vikt", weight && `${format(weight, 1)} kg`);

  const more = { ...row?.more };
  for (const { key, label, unit, decimals, group } of MEASURES) {
    const value = more[key];
    delete more[key];
    if (value != null) add(group, key, label, unit === "min" ? minutes(unit, value) : [format(value, decimals), unit].filter(Boolean).join(" "));
  }
  for (const [name, value] of Object.entries(more)) add("other", name, plain(name), format(value, Number.isInteger(value) ? 0 : 1));
  return found;
}

/** The ones that the advice leans on. The rest are only shown when they arrive. */
const WANTED = [["sleep", "Sömn"], ["resting", "Vilopuls"], ["hrv", "HRV"], ["steps", "Steg"], ["active", "Aktiv energi"]] as const;
export const missing = (known: Reading[]) => WANTED.filter(([key]) => !known.some(reading => reading.key === key)).map(([, label]) => label);

export interface News extends Reading { before?: string }
interface Seen { day: string; values: Record<string, string> }
const SEEN = "apple-seen";
export const seenBefore = (state: State): Seen => {
  const seen = recall<Seen>(SEEN);
  return seen?.day === state.day && seen.values ? seen : { day: state.day, values: {} };
};
/** The values that the advice leans on come first. */
export function newsSince(seen: Seen, state: State): News[] {
  const rank = ({ key }: Reading) => { const place = WANTED.findIndex(([wanted]) => wanted === key); return place < 0 ? WANTED.length : place; };
  return readings(state).filter(({ key, value }) => seen.values[key] !== value).map(reading => ({ ...reading, before: seen.values[reading.key] })).sort((a, b) => rank(a) - rank(b));
}
export const markSeen = (state: State) => remember(SEEN, { day: state.day, values: Object.fromEntries(readings(state).map(({ key, value }) => [key, value])) } satisfies Seen);
