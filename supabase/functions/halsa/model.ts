// Hälsa: the data model shared by the server, the phone app and the tests.
// It imports only measures.ts, so Deno, Vite and Node run the same file.
import { vitalsOf, type Vitals } from "./measures.ts";
import type { YearPlan } from "./year.ts";

export type Kind = "food" | "drink" | "workout" | "weight" | "sleep" | "mood" | "task";
export type Source = "manual" | "ai" | "apple";
export type Certainty = "hög" | "medel" | "låg";

export interface Nutrition { kcal: number; protein: number; carbs: number; fat: number; fiber: number }
export interface FoodItem extends Nutrition { name: string; grams: number }

/** One flat body for every kind. cleanBody keeps only the fields that belong to the kind. */
export interface Body extends Partial<Nutrition> {
  title?: string;
  note?: string;
  certainty?: Certainty;
  items?: FoodItem[];
  ml?: number;
  alcohol?: boolean;
  minutes?: number;
  km?: number;
  /** How hard an activity is, as a multiple of the energy used at rest. With it, kcal is what the activity adds. */
  met?: number;
  kg?: number;
  from?: string;
  to?: string;
  deep?: number;
  rem?: number;
  core?: number;
  awake?: number;
  /** A nap is counted on top of the night. */
  nap?: boolean;
  level?: number;
  /** A step from the year plan that was done this day, and the goal it belongs to. See year.ts. */
  task?: string;
  goal?: string;
  /** The smaller version was done. */
  small?: boolean;
}

export interface Entry { id: string; day: string; at: string; kind: Kind; source: Source; body: Body; thumb?: string | null }
export interface Draft { kind: Kind; body: Body; time?: string; daysAgo?: number }
export interface DayRow {
  day: string;
  steps?: number | null;
  active_kcal?: number | null;
  exercise_min?: number | null;
  resting_hr?: number | null;
  km?: number | null;
  /** All other measurements from the phone. See measures.ts. */
  more?: Record<string, number> | null;
}
export interface WeightPoint { day: string; kg: number }

/** The start and end of the owner's own day, evening and night shift. */
export type ShiftName = "day" | "evening" | "night";
export type Shifts = Partial<Record<ShiftName, [from: string, to: string]>>;

export interface Profile {
  startWeight: number;
  startDate: string;
  goalWeight: number;
  goalDate: string;
  height: number;
  birthYear: number;
  sex: "man" | "kvinna" | "annat";
  activity: 1 | 2 | 3 | 4;
  /** The owner's own daily targets. Null means that the app works them out. */
  kcal?: number | null;
  protein?: number | null;
  fluid?: number | null;
  steps?: number | null;
  sleep?: number | null;
  shifts?: Shifts;
  /** Minutes from waking to the start of a shift, and from its end to sleep. */
  lead?: number | null;
  wind?: number | null;
  /** False leaves movement out of the daily target. */
  moves?: boolean;
}

export interface Totals extends Nutrition {
  day: string;
  fluid: number;
  sleep: number;
  steps: number;
  active: number;
  resting?: number | null;
  vitals?: Vitals;
  workout: number;
  /** What the sessions of at least a quarter of an hour were called, so that a planned one can be recognised. */
  did?: string[];
  weight: number | null;
  mood: number | null;
  /** True when at least one meal is logged: averages skip the other days. */
  logged: boolean;
}

export interface Repeat { key: string; kind: "food" | "drink" | "workout"; body: Body; count: number }
export interface AppleStatus { connected: boolean; last: string | null }
/** A step from the year plan, done on a day. */
export interface Tick { day: string; task: string; small?: true }
export interface RawRows { profile: Profile | null; entries: Entry[]; days: DayRow[]; weights: WeightPoint[]; apple: AppleStatus; hasPassword: boolean; year?: YearPlan | null; trained?: number; ticked?: Record<string, number> }
export interface State {
  day: string;
  from: string;
  to: string;
  profile: Profile | null;
  entries: Entry[];
  dayRow: DayRow | null;
  totals: Totals[];
  weights: WeightPoint[];
  repeats: Repeat[];
  apple: AppleStatus;
  /** False until the owner has chosen a password of his own. */
  hasPassword: boolean;
  /** The plan for the year, the steps done in the range, the days with training and the steps done for each goal,
   * both over the whole year. Absent in a copy from an older version. */
  year?: YearPlan | null;
  ticks?: Tick[];
  trained?: number;
  ticked?: Record<string, number>;
}

export class InputError extends Error {}

// ---------- small helpers ----------

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: Kind[] = ["food", "drink", "workout", "weight", "sleep", "mood", "task"];
export const isTaskId = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9]{3,16}$/.test(value);

export const isDay = (value: unknown): value is string =>
  typeof value === "string" && DAY.test(value) && addDays(value, 0) === value;
export const isTime = (value: unknown): value is string => typeof value === "string" && TIME.test(value);
/** "7:05" is a time too. */
const toTime = (value: unknown) => {
  const padded = typeof value === "string" ? value.trim().padStart(5, "0") : "";
  return isTime(padded) ? padded : undefined;
};
/** Minutes from one time of day to the next, across midnight. */
export function span(from: string, to: string): number {
  const [a, b] = [from, to].map(time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3)));
  return (b - a + 1440) % 1440;
}

/** Calendar arithmetic on plain dates. UTC is only the carrier, so summer time never shifts a day. */
export function addDays(day: string, count: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + count));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
export const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
export const round = (value: number, decimals = 0) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};
/** A finite number inside the limits, or undefined. */
export function amount(value: unknown, min: number, max: number, decimals = 0): number | undefined {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN;
  if (value === "" || !Number.isFinite(parsed)) return undefined;
  return round(Math.min(max, Math.max(min, parsed)), decimals);
}

// ---------- food ----------

export function sumItems(items: FoodItem[]): Nutrition {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const item of items) {
    total.kcal += item.kcal; total.protein += item.protein; total.carbs += item.carbs;
    total.fat += item.fat; total.fiber += item.fiber;
  }
  return { kcal: round(total.kcal), protein: round(total.protein, 1), carbs: round(total.carbs, 1), fat: round(total.fat, 1), fiber: round(total.fiber, 1) };
}

/** Scale an item when the owner corrects its weight. */
export function scaleItem(item: FoodItem, grams: number): FoodItem {
  const factor = item.grams > 0 ? grams / item.grams : 1;
  return {
    name: item.name, grams: round(grams), kcal: round(item.kcal * factor), protein: round(item.protein * factor, 1),
    carbs: round(item.carbs * factor, 1), fat: round(item.fat * factor, 1), fiber: round(item.fiber * factor, 1),
  };
}

function cleanNutrition(source: Record<string, unknown>): Nutrition {
  const protein = amount(source.protein, 0, 500, 1) ?? 0;
  const carbs = amount(source.carbs, 0, 1000, 1) ?? 0;
  const fat = amount(source.fat, 0, 500, 1) ?? 0;
  const fiber = amount(source.fiber, 0, 200, 1) ?? 0;
  return { kcal: amount(source.kcal, 0, 6000) ?? round(4 * protein + 4 * carbs + 9 * fat), protein, carbs, fat, fiber };
}

/** The AI sometimes gets the sum wrong while the parts are right. Energy must match the parts. */
export function reconcile<T extends Nutrition>(item: T): T {
  const fromParts = 4 * item.protein + 4 * item.carbs + 9 * item.fat + 2 * item.fiber;
  if (fromParts < 20) return item;
  return Math.abs(item.kcal - fromParts) > Math.max(40, fromParts * 0.3) ? { ...item, kcal: round(fromParts) } : item;
}

function cleanItems(value: unknown): FoodItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 20).map(record).map(item => ({
    name: text(item.name, 80), grams: amount(item.grams, 0, 5000) ?? 0, ...cleanNutrition(item),
  })).filter(item => item.name);
}

// ---------- entries ----------

export function cleanBody(kind: Kind, value: unknown): Body {
  const raw = record(value);
  const title = text(raw.title, 90);
  const note = text(raw.note, 240);
  const body: Body = {};
  if (title) body.title = title;
  if (note) body.note = note;
  if (raw.certainty === "hög" || raw.certainty === "medel" || raw.certainty === "låg") body.certainty = raw.certainty;

  if (kind === "food") {
    const items = cleanItems(raw.items);
    Object.assign(body, items.length ? { items, ...sumItems(items) } : cleanNutrition(raw));
    if (!body.title) body.title = items.length ? items.map(item => item.name).join(", ").slice(0, 90) : "Mat";
  } else if (kind === "drink") {
    const ml = amount(raw.ml, 1, 5000);
    if (!ml) throw new InputError("Ange hur mycket du drack.");
    Object.assign(body, cleanNutrition(raw), { ml });
    if (raw.alcohol === true) body.alcohol = true;
    body.title ||= "Vatten";
  } else if (kind === "workout") {
    const minutes = amount(raw.minutes, 1, 1440);
    if (!minutes) throw new InputError("Ange hur länge passet varade.");
    body.minutes = minutes;
    const kcal = amount(raw.kcal, 0, 10000);
    const km = amount(raw.km, 0, 500, 2);
    const met = raw.met ? amount(raw.met, 1, 20, 1) : undefined;
    if (kcal) body.kcal = kcal;
    if (km) body.km = km;
    if (met) body.met = met;
    body.title ||= "Träning";
  } else if (kind === "weight") {
    const kg = amount(raw.kg, 30, 350, 1);
    if (!kg) throw new InputError("Ange vikten i kilo.");
    body.kg = kg;
  } else if (kind === "sleep") {
    const from = toTime(raw.from), to = toTime(raw.to);
    const minutes = amount(raw.minutes || (from && to && span(from, to)), 1, 1440);
    if (!minutes) throw new InputError("Ange hur länge du sov.");
    body.minutes = minutes;
    if (from) body.from = from;
    if (to) body.to = to;
    if (raw.nap === true) body.nap = true;
    for (const phase of ["deep", "rem", "core", "awake"] as const) {
      const value = amount(raw[phase], 0, 1440);
      if (value) body[phase] = value;
    }
  } else if (kind === "task") {
    if (!isTaskId(raw.task)) throw new InputError("Det finns inte i din plan.");
    body.task = raw.task;
    if (isTaskId(raw.goal)) body.goal = raw.goal;
    if (raw.small === true) body.small = true;
    body.title ||= "På planen";
  } else {
    const level = amount(raw.level, 1, 5);
    if (!level) throw new InputError("Välj hur du mår.");
    body.level = level;
  }
  return body;
}

export function cleanEntry(value: unknown): Entry {
  const raw = record(value);
  const kind = raw.kind as Kind;
  if (!KINDS.includes(kind)) throw new InputError("Okänd typ av rad.");
  if (typeof raw.id !== "string" || !UUID.test(raw.id)) throw new InputError("Raden saknar giltigt id.");
  if (!isDay(raw.day)) throw new InputError("Raden saknar giltigt datum.");
  const at = typeof raw.at === "string" ? Date.parse(raw.at) : NaN;
  if (Number.isNaN(at)) throw new InputError("Raden saknar giltig tid.");
  const thumb = typeof raw.thumb === "string" && raw.thumb.length <= 40000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(raw.thumb) ? raw.thumb : null;
  return {
    id: raw.id.toLowerCase(), day: raw.day, at: new Date(at).toISOString(), kind,
    source: raw.source === "ai" ? "ai" : "manual", body: cleanBody(kind, raw.body), thumb,
  };
}

/** What an activity adds to the energy the body uses at rest, in whole fives. */
export const activeEnergy = (met: number, kg: number, minutes: number) => Math.max(0, Math.round((met - 1) * kg * minutes / 60 / 5) * 5);
/** Where the weight is unknown, the answer says which one it was worked out for. */
const USUAL_WEIGHT = 75;

export function cleanDraft(value: unknown, weight: number | null = null): Draft | null {
  const raw = record(value);
  const kind = raw.kind as Kind;
  if (!KINDS.includes(kind)) return null;
  try {
    const body = cleanBody(kind, raw);
    if (kind === "food") {
      const items = body.items?.map(reconcile);
      if (!items?.length && !body.kcal) return null;
      if (items) Object.assign(body, { items, ...sumItems(items) });
    }
    if (kind === "drink") {
      if (!body.alcohol) Object.assign(body, reconcile(body as Nutrition));
      // No figure at all is not the same as zero.
      if (raw.kcal === undefined && !/vatten/i.test(body.title ?? "")) Object.assign(body, { certainty: "låg", note: "Energin saknas. Fyll i den om drycken har någon." });
    }
    if (kind === "workout") {
      const kg = weight ?? USUAL_WEIGHT, minutes = body.minutes!;
      // An answer with energy but no effort still tells how hard it was.
      body.met ??= body.kcal ? round(Math.min(20, Math.max(1, body.kcal * 60 / kg / minutes)), 1) : 4;
      body.kcal = activeEnergy(body.met, kg, minutes);
      if (!weight) body.note = [body.note, `Räknat på ${USUAL_WEIGHT} kg.`].filter(Boolean).join(" ");
    }
    const draft: Draft = { kind, body };
    const time = toTime(raw.time);
    if (time) draft.time = time;
    const daysAgo = amount(raw.days_ago, 0, 14);
    if (daysAgo) draft.daysAgo = daysAgo;
    return draft;
  } catch {
    return null;
  }
}

export function cleanProfile(value: unknown, today: string): Profile {
  const raw = record(value);
  const year = Number(today.slice(0, 4));
  const need = (field: string, min: number, max: number, message: string, decimals = 0) => {
    const parsed = typeof raw[field] === "string" ? Number((raw[field] as string).replace(",", ".")) : raw[field];
    if (typeof parsed !== "number" || !Number.isFinite(parsed) || parsed < min || parsed > max) throw new InputError(message);
    return round(parsed, decimals);
  };
  const height = need("height", 120, 230, "Ange din längd i centimeter.");
  const goalWeight = need("goalWeight", 35, 300, "Ange din målvikt i kilo.", 1);
  if (goalWeight / (height / 100) ** 2 < 18.5) {
    throw new InputError("Den målvikten är undervikt för din längd. Välj en högre vikt, eller prata med vården först.");
  }
  if (!isDay(raw.goalDate) || daysBetween(today, raw.goalDate) < 1) throw new InputError("Välj ett måldatum längre fram.");
  const own = (field: string, min: number, max: number) => raw[field] == null || raw[field] === "" ? null : amount(raw[field], min, max) ?? null;
  const shifts: Shifts = {};
  for (const name of ["day", "evening", "night"] as const) {
    const times = record(raw.shifts)[name];
    if (Array.isArray(times) && isTime(times[0]) && isTime(times[1]) && times[0] !== times[1]) shifts[name] = [times[0], times[1]];
  }
  return {
    startWeight: need("startWeight", 35, 350, "Ange din vikt i kilo.", 1),
    startDate: isDay(raw.startDate) ? raw.startDate : today,
    goalWeight,
    goalDate: raw.goalDate,
    height,
    birthYear: need("birthYear", year - 100, year - 18, "Ange ditt födelseår. Appen räknar för vuxna."),
    sex: raw.sex === "man" || raw.sex === "kvinna" ? raw.sex : "annat",
    activity: ([1, 2, 3, 4].includes(Number(raw.activity)) ? Number(raw.activity) : 2) as Profile["activity"],
    kcal: own("kcal", raw.sex === "kvinna" ? 1200 : 1500, 6000), protein: own("protein", 30, 300), fluid: own("fluid", 500, 6000),
    steps: own("steps", 1000, 50000), sleep: own("sleep", 240, 720),
    ...(Object.keys(shifts).length && { shifts }), lead: own("lead", 15, 300), wind: own("wind", 15, 300),
    ...(raw.moves === false && { moves: false }),
  };
}

// ---------- totals ----------

const zero = (day: string): Totals => ({
  day, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, fluid: 0, sleep: 0, steps: 0, active: 0, workout: 0,
  weight: null, mood: null, logged: false,
});

/** The same run can be typed in and arrive from the watch. Then only the watch's version counts. */
export function sessions(entries: Entry[]): Entry[] {
  const all = entries.filter(entry => entry.kind === "workout"), watch = all.filter(entry => entry.source === "apple");
  const taken = new Set<Entry>();
  return all.filter(entry => {
    if (entry.source === "apple") return true;
    const minutes = entry.body.minutes ?? 0;
    const twin = watch.find(other => {
      if (taken.has(other)) return false;
      const theirs = other.body.minutes ?? 0, apart = Math.abs(minutes - theirs);
      const sameName = entry.body.title?.toLowerCase() === other.body.title?.toLowerCase();
      // With another name, the length must fit and the row must be written the same half day.
      const later = (Date.parse(entry.at) - Date.parse(other.at)) / 3_600_000;
      return sameName ? apart <= Math.max(5, theirs * 0.25) : apart <= theirs * 0.1 && later > -1 && later < 6;
    });
    if (twin) taken.add(twin);
    return !twin;
  });
}

/** Everything the app shows about one day comes from here. */
export function dayTotals(day: string, entries: Entry[], row?: DayRow | null): Totals {
  const total = zero(day);
  const sleep = { apple: 0, own: 0, nap: 0 };
  let weighedAt = "", feltAt = "", importedWater = 0;
  for (const { kind, body, source, at } of entries) {
    if (kind === "food" || kind === "drink") {
      total.kcal += body.kcal ?? 0; total.protein += body.protein ?? 0; total.carbs += body.carbs ?? 0;
      total.fat += body.fat ?? 0; total.fiber += body.fiber ?? 0;
      if (kind === "food") total.logged = true;
      else if (source === "apple") importedWater = Math.max(importedWater, body.ml ?? 0);
      else if (!body.alcohol) total.fluid += body.ml ?? 0;
    } else if (kind === "sleep") sleep[body.nap ? "nap" : source === "apple" ? "apple" : "own"] += body.minutes ?? 0;
    else if (kind === "weight" && at >= weighedAt) { weighedAt = at; total.weight = body.kg ?? null; }
    else if (kind === "mood" && at >= feltAt) { feltAt = at; total.mood = body.level ?? null; }
  }
  // The same night can be typed in and arrive from the watch. Count it once.
  total.sleep = Math.max(sleep.apple, sleep.own) + sleep.nap;
  const done = sessions(entries);
  for (const { body } of done) total.workout += body.minutes ?? 0;
  const did = done.filter(({ body }) => (body.minutes ?? 0) >= 15).map(({ body }) => body.title ?? "");
  if (did.length) total.did = did;
  // A second app may already include the same glasses. A daily sum has no event timestamps.
  total.fluid = Math.max(total.fluid, importedWater);
  total.steps = row?.steps ?? 0;
  total.active = round(Number(row?.active_kcal ?? 0));
  if (row?.resting_hr != null) total.resting = Number(row.resting_hr);
  const vitals = vitalsOf(row?.more);
  if (vitals) total.vitals = vitals;
  total.kcal = round(total.kcal);
  for (const key of ["protein", "carbs", "fat", "fiber"] as const) total[key] = round(total[key], 1);
  return total;
}

export const ticksOf = (entries: Entry[]): Tick[] => entries.filter(({ kind, body }) => kind === "task" && body.task)
  .map(({ day, body }) => ({ day, task: body.task!, ...(body.small && { small: true as const }) }));

/** The meals, drinks and activities logged most in the range, newest version first among equals. */
export function findRepeats(entries: Entry[], limit = 12): Repeat[] {
  const found = new Map<string, Repeat & { at: string }>();
  for (const { kind, body, at, source } of entries) {
    if ((kind !== "food" && kind !== "drink" && kind !== "workout") || !body.title || source === "apple") continue;
    if (kind === "drink" && !body.kcal) continue; // Water has its own buttons.
    const key = `${kind}:${body.title.toLowerCase()}`;
    const known = found.get(key);
    if (!known) found.set(key, { key, kind, body, count: 1, at });
    else { known.count++; if (at >= known.at) { known.at = at; known.body = body; } }
  }
  return [...found.values()]
    .sort((a, b) => b.count - a.count || b.at.localeCompare(a.at)).slice(0, limit)
    .map(({ key, kind, body: { note: _note, certainty: _certainty, ...body }, count }) => ({ key, kind, body, count }));
}

export function buildState(raw: RawRows, day: string, from: string, to: string): State {
  const byDay = new Map<string, Entry[]>();
  // Postgres writes "+00:00" and the phone writes "Z". One form lets plain comparison sort them.
  const entries = raw.entries.map(entry => ({ ...entry, at: new Date(entry.at).toISOString() }));
  for (const entry of entries) byDay.set(entry.day, [...(byDay.get(entry.day) ?? []), entry]);
  const rows = new Map(raw.days.map(row => [row.day, row]));
  const totals: Totals[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) totals.push(dayTotals(date, byDay.get(date) ?? [], rows.get(date)));
  return {
    day, from, to, profile: raw.profile, entries: byDay.get(day) ?? [], dayRow: rows.get(day) ?? null, totals,
    weights: raw.weights, repeats: findRepeats(entries.filter(entry => entry.day > addDays(to, -45))), apple: raw.apple, hasPassword: raw.hasPassword,
    year: raw.year ?? null, ticks: ticksOf(entries), trained: raw.trained ?? 0, ticked: raw.ticked ?? {},
  };
}

// ---------- plan ----------

export interface Plan {
  kcal: number; protein: number; carbs: number; fat: number; fluid: number; steps: number; sleep: number;
  /** Estimated energy use per day. */
  burn: number;
  /** Planned weight change per week, negative when losing. */
  perWeek: number;
  /** The goal date asks for a faster pace than the app will plan for. */
  tooFast: boolean;
  /** Lowest daily energy the app suggests. */
  floor: number;
  /** The movement that an ordinary day without training already includes, the way a watch counts it. */
  everyday: number;
}

const ACTIVITY = { 1: 1.3, 2: 1.45, 3: 1.6, 4: 1.8 } as const;
/** About a tenth of the energy goes to digesting food, which a watch does not count as movement. */
const DIGESTION = 0.1;
const KCAL_PER_KG = 7700;
const nearest = (value: number, step: number) => Math.round(value / step) * step;

/** Mifflin-St Jeor for resting energy, times everyday activity, minus an even deficit down to the goal. */
export function makePlan(profile: Profile, weight: number, today: string): Plan {
  const age = Number(today.slice(0, 4)) - profile.birthYear;
  const offset = profile.sex === "man" ? 5 : profile.sex === "kvinna" ? -161 : -78;
  const resting = 10 * weight + 6.25 * profile.height - 5 * age + offset;
  const burn = resting * ACTIVITY[profile.activity];
  const floor = nearest(Math.max(resting, profile.sex === "kvinna" ? 1200 : 1500), 10);
  const days = Math.max(1, daysBetween(today, profile.goalDate));
  const wanted = (weight - profile.goalWeight) * KCAL_PER_KG / days;
  // Never plan for more than about half a kilo a week in either direction.
  const deficit = Math.max(-300, Math.min(500, wanted));
  // Whole fifties, so the target does not shift from one day to the next.
  const suggested = Math.max(floor, nearest(burn - deficit, 50));
  const kcal = profile.kcal ?? suggested;
  const protein = profile.protein ?? nearest(1.5 * profile.goalWeight, 5);
  const fat = nearest(kcal * 0.3 / 9, 5);
  return {
    kcal, protein, fat, carbs: Math.max(0, nearest((kcal - protein * 4 - fat * 9) / 4, 5)),
    fluid: profile.fluid ?? (profile.sex === "kvinna" ? 1600 : 2000), steps: profile.steps ?? 8000, sleep: profile.sleep ?? 450,
    burn: nearest(burn, 10), perWeek: round((kcal - burn) * 7 / KCAL_PER_KG, 2), tooFast: wanted > 500 || burn - wanted < floor, floor,
    everyday: Math.max(0, nearest(burn * (1 - DIGESTION) - resting, 10)),
  };
}

/** Daily weight jumps with water and salt. The trend moves about an eighth of the way each day. */
export function weightTrend(points: WeightPoint[]): (WeightPoint & { trend: number })[] {
  let trend = 0, previous = "";
  return points.map(({ day, kg }) => {
    trend = previous ? trend + (1 - Math.exp(-daysBetween(previous, day) / 7)) * (kg - trend) : kg;
    previous = day;
    return { day, kg, trend: round(trend, 2) };
  });
}

export interface Forecast { perWeek: number; date: string | null }
/** Straight line through the last four weeks. Null until there is enough to go on. */
export function forecast(points: WeightPoint[], goal: number, today: string): Forecast | null {
  const recent = points.filter(point => daysBetween(point.day, today) <= 28);
  if (recent.length < 4 || daysBetween(recent[0].day, recent[recent.length - 1].day) < 10) return null;
  const x = recent.map(point => daysBetween(recent[0].day, point.day));
  const meanX = x.reduce((a, b) => a + b, 0) / x.length;
  const meanY = recent.reduce((sum, point) => sum + point.kg, 0) / recent.length;
  const slope = recent.reduce((sum, point, i) => sum + (x[i] - meanX) * (point.kg - meanY), 0) / x.reduce((sum, value) => sum + (value - meanX) ** 2, 0);
  const now = meanY + slope * (daysBetween(recent[0].day, today) - meanX);
  const days = (goal - now) / slope;
  return { perWeek: round(slope * 7, 2), date: slope < -0.005 && days > 0 && days < 730 ? addDays(today, Math.ceil(days)) : null };
}

export interface Advice { text: string; kcal?: number }
/** One suggestion when three weeks of weights say that the daily target is off. */
export function advise(profile: Profile, plan: Plan, points: WeightPoint[], totals: Totals[], today: string): Advice | null {
  const latest = points[points.length - 1];
  if (!latest || latest.kg <= profile.goalWeight) return null;
  const trend = forecast(points, profile.goalWeight, today);
  const recent = totals.filter(day => day.logged && daysBetween(day.day, today) <= 21);
  if (!trend || recent.length < 12 || daysBetween(points[0].day, today) < 21) return null;
  if (trend.perWeek < -1) {
    return { text: `Du går ner ${format(-trend.perWeek, 1)} kg i veckan. Det är fort. Ät lite mer så orkar du hålla i det.`, kcal: plan.kcal + 200 };
  }
  const lower = Math.max(plan.floor, plan.kcal - 150);
  if (trend.perWeek > -0.05 && lower < plan.kcal) {
    return { text: "Vikten har stått still de senaste veckorna. Ett något lägre dagsmål kan få den att röra sig.", kcal: lower };
  }
  return null;
}

/** Swedish number: 1 240 and 87,4. */
export function format(value: number, decimals = 0): string {
  const [whole, part] = Math.abs(value).toFixed(decimals).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return (value < 0 && Number(value.toFixed(decimals)) !== 0 ? "−" : "") + grouped + (part ? `,${part}` : "");
}
