// Hälsa: turns what the iPhone sends into day rows and entries.
// Two senders work: the app Health Auto Export (JSON), and a flat JSON object from Apple Shortcuts.
import { addDays, cleanBody, type Body, type DayRow, type Kind } from "./model.ts";

export interface AppleEntry { ref: string; day: string; at: string; kind: Kind; body: Body }
export interface AppleImport { days: DayRow[]; entries: AppleEntry[] }

type Loose = Record<string, unknown>;
const loose = (value: unknown): Loose => value && typeof value === "object" && !Array.isArray(value) ? value as Loose : {};
const list = (value: unknown): Loose[] => Array.isArray(value) ? value.map(loose) : [];

/** "8 123", "87,4 kg" and 8123 all become numbers. Several lines or a list become several numbers. */
export function numbers(value: unknown): number[] {
  if (typeof value === "number") return Number.isFinite(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(numbers);
  if (typeof value !== "string") return [];
  return value.split(/\r?\n/).flatMap(line => {
    const match = line.replace(/[\s\u00a0\u202f](?=\d{3}(\D|$))/g, "").match(/-?\d+(?:[.,]\d+)?/);
    return match ? [Number(match[0].replace(",", "."))] : [];
  });
}
const single = (value: unknown): number | undefined => numbers(value)[0];
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** "2026-12-22 23:41:00 +0100" carries the owner's own clock: keep its day and time as written. */
interface Stamp { day: string; time: string; ms: number }
function stamp(value: unknown): Stamp | null {
  const match = typeof value === "string" && value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?/);
  if (!match) return null;
  const zone = !match[4] || match[4] === "Z" ? "Z" : match[4].replace(/^([+-]\d{2}):?(\d{2})$/, "$1:$2");
  const ms = Date.parse(`${match[1]}T${match[2]}:${match[3] ?? "00"}${zone}`);
  return Number.isNaN(ms) ? null : { day: match[1], time: match[2], ms };
}

const energy = (value: number, unit: unknown) => /kj/i.test(String(unit)) ? value / 4.184 : value;
const distance = (value: number, unit: unknown) => /mi/i.test(String(unit)) ? value * 1.609344 : /^m$/i.test(String(unit)) ? value / 1000 : value;
const mass = (value: number, unit: unknown) => /lb/i.test(String(unit)) ? value * 0.45359237 : value;

const WORKOUTS: [RegExp, string][] = [
  [/indoor run|treadmill/i, "Löpband"], [/run/i, "Löpning"], [/walk/i, "Promenad"], [/hik/i, "Vandring"],
  [/indoor cycl|indoor bik|spinning/i, "Spinning"], [/cycl|bik/i, "Cykling"], [/strength/i, "Styrketräning"],
  [/high intensity|hiit/i, "Intervallträning"], [/soccer|football/i, "Fotboll"], [/swim/i, "Simning"], [/yoga/i, "Yoga"],
  [/core/i, "Bålträning"], [/elliptical/i, "Crosstrainer"], [/row/i, "Rodd"], [/stair/i, "Trappmaskin"],
  [/cross.?country ski/i, "Längdskidor"], [/ski|snowboard/i, "Skidåkning"], [/skat/i, "Skridskor"],
  [/tennis|padel|badminton|squash|racquet/i, "Racketsport"], [/golf/i, "Golf"], [/danc/i, "Dans"], [/pilates/i, "Pilates"],
  [/boxing|martial/i, "Kampsport"],
];
const workoutName = (name: string) => WORKOUTS.find(([pattern]) => pattern.test(name))?.[1] ?? (name || "Träning");

const COLUMNS = {
  step_count: "steps", active_energy: "active_kcal", active_energy_burned: "active_kcal",
  apple_exercise_time: "exercise_min", walking_running_distance: "km", resting_heart_rate: "resting_hr",
} as const;

class Collector {
  private days = new Map<string, DayRow>();
  private entries = new Map<string, AppleEntry>();
  /** Several readings of the same day in one delivery are added up. */
  add(day: string, field: Exclude<keyof DayRow, "day">, value: number) {
    const row = this.days.get(day) ?? { day };
    row[field] = field === "resting_hr" ? value : (row[field] ?? 0) + value;
    this.days.set(day, row);
  }
  entry(ref: string, day: string, ms: number, kind: Kind, body: unknown) {
    try { this.entries.set(ref, { ref, day, at: new Date(ms).toISOString(), kind, body: cleanBody(kind, body) }); }
    catch { /* A record without a usable value is skipped, not guessed. */ }
  }
  done(): AppleImport {
    const cap = (value: number | null | undefined, max: number, decimals = 0) =>
      value == null || value < 0 ? null : Math.min(max, Math.round(value * 10 ** decimals) / 10 ** decimals);
    return {
      days: [...this.days.values()].map(row => ({
        day: row.day, steps: cap(row.steps, 200000), active_kcal: cap(row.active_kcal, 20000), exercise_min: cap(row.exercise_min, 1440),
        resting_hr: row.resting_hr && row.resting_hr >= 20 && row.resting_hr <= 250 ? cap(row.resting_hr, 250) : null, km: cap(row.km, 500, 2),
      })),
      entries: [...this.entries.values()],
    };
  }
}

/** Minutes covered by the intervals. Watch and phone often report the same minutes. */
function covered(intervals: [number, number][]): number {
  let total = 0, end = -Infinity;
  for (const [from, to] of [...intervals].sort((a, b) => a[0] - b[0])) {
    if (to > end) { total += to - Math.max(from, end); end = to; }
  }
  return total / 60_000;
}

function readSleep(rows: Loose[], out: Collector) {
  const segments: { stage: string; from: Stamp; to: Stamp }[] = [];
  for (const row of rows) {
    const from = stamp(row.startDate) ?? stamp(row.start), to = stamp(row.endDate) ?? stamp(row.end);
    if (typeof row.value === "string" && from && to) { segments.push({ stage: row.value.toLowerCase(), from, to }); continue; }
    // Summarised night, in hours. "asleep" is only filled by sources without stages.
    const hours = (key: string) => single(row[key]) ?? 0;
    const asleep = Math.max(hours("totalSleep"), hours("asleep"), hours("core") + hours("deep") + hours("rem"));
    const start = stamp(row.sleepStart) ?? stamp(row.inBedStart), end = stamp(row.sleepEnd) ?? stamp(row.inBedEnd);
    const day = end?.day ?? stamp(row.date)?.day;
    if (!asleep || !day) continue;
    out.entry(`sleep:${day}`, day, end?.ms ?? stamp(row.date)!.ms, "sleep", {
      minutes: asleep * 60, deep: hours("deep") * 60, rem: hours("rem") * 60, core: hours("core") * 60, awake: hours("awake") * 60,
      from: start?.time, to: end?.time,
    });
  }
  // Single stages: a stage that ends before 15 belongs to that morning, later ones to the next.
  const nights = new Map<string, typeof segments>();
  for (const segment of segments) {
    const day = segment.to.time < "15:00" ? segment.to.day : addDays(segment.to.day, 1);
    nights.set(day, [...(nights.get(day) ?? []), segment]);
  }
  for (const [day, parts] of nights) {
    const minutes = (pattern: RegExp) => covered(parts.filter(part => pattern.test(part.stage)).map(part => [part.from.ms, part.to.ms]));
    const asleep = parts.filter(part => /asleep|core|deep|rem|unspecified/.test(part.stage)).sort((a, b) => a.from.ms - b.from.ms);
    if (!asleep.length) continue;
    const last = asleep.reduce((latest, part) => part.to.ms > latest.to.ms ? part : latest);
    out.entry(`sleep:${day}`, day, last.to.ms, "sleep", {
      minutes: minutes(/asleep|core|deep|rem|unspecified/), deep: minutes(/deep/), rem: minutes(/rem/), core: minutes(/core/), awake: minutes(/awake/),
      from: asleep[0].from.time, to: last.to.time,
    });
  }
}

function readExport(data: Loose, out: Collector) {
  for (const metric of list(data.metrics)) {
    const name = String(metric.name ?? ""), unit = metric.units, rows = list(metric.data);
    if (name === "sleep_analysis") { readSleep(rows, out); continue; }
    for (const row of rows) {
      const when = stamp(row.date), value = single(row.qty) ?? single(row.Avg);
      if (!when || value === undefined) continue;
      if (name === "weight_body_mass" || name === "body_mass") {
        out.entry(`weight:${when.day}`, when.day, when.ms, "weight", { kg: mass(value, unit) });
      } else if (name in COLUMNS) {
        const field = COLUMNS[name as keyof typeof COLUMNS];
        out.add(when.day, field, field === "active_kcal" ? energy(value, unit) : field === "km" ? distance(value, unit) : value);
      }
    }
  }
  for (const workout of list(data.workouts)) {
    const start = stamp(workout.start), end = stamp(workout.end);
    if (!start) continue;
    const seconds = single(workout.duration) ?? (end ? (end.ms - start.ms) / 1000 : 0);
    const burned = loose(workout.activeEnergyBurned), far = loose(workout.distance);
    const name = String(workout.name ?? "").slice(0, 80);
    out.entry(`workout:${String(workout.id ?? `${start.ms}:${name}`).slice(0, 120)}`, start.day, start.ms, "workout", {
      title: workoutName(name), minutes: seconds / 60,
      kcal: burned.qty === undefined ? undefined : energy(single(burned.qty) ?? 0, burned.units),
      km: far.qty === undefined ? undefined : distance(single(far.qty) ?? 0, far.units),
    });
  }
}

/** The clock in Sweden, for deliveries that carry no date of their own. */
export function swedishNow(now: Date): { day: string; time: string } {
  const [day, time] = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(now).split(" ");
  return { day, time };
}

function readFlat(data: Loose, out: Collector, now: Date) {
  const given = typeof data.day === "string" ? data.day.slice(0, 10) : "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(given) ? given : swedishNow(now).day;
  const totals = { steps: data.steps, active_kcal: data.active_kcal, exercise_min: data.exercise_min, km: data.km };
  for (const [field, value] of Object.entries(totals)) {
    const found = numbers(value);
    if (found.length) out.add(day, field as keyof typeof totals, sum(found));
  }
  const pulse = numbers(data.resting_hr);
  if (pulse.length) out.add(day, "resting_hr", pulse[pulse.length - 1]);
  const weights = numbers(data.weight);
  if (weights.length) out.entry(`weight:${day}`, day, now.getTime(), "weight", { kg: weights[weights.length - 1] });
  const minutes = numbers(data.sleep_min).length ? sum(numbers(data.sleep_min)) : sum(numbers(data.sleep_hours)) * 60;
  if (minutes) out.entry(`sleep:${day}`, day, now.getTime(), "sleep", { minutes, from: data.sleep_from, to: data.sleep_to });
}

export function readApple(payload: unknown, now: Date): AppleImport {
  const out = new Collector(), root = loose(payload), data = loose(root.data);
  if (Array.isArray(data.metrics) || Array.isArray(data.workouts)) readExport(data, out);
  else readFlat(root, out, now);
  return out.done();
}
