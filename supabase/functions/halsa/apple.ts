// Hälsa: turns what the iPhone sends into day rows and entries.
// Two senders work: the app Health Auto Export (JSON), and a flat JSON object from Apple Shortcuts.
import { BY_NAME, convert, MEASURES } from "./measures.ts";
import { isDay, isTime, cleanBody, type Body, type DayRow, type Kind } from "./model.ts";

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
  if (!match || !isDay(match[1]) || !isTime(match[2])) return null;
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

type Column = Exclude<keyof DayRow, "day" | "more">;
type Way = "sum" | "mean" | "min" | "max";
/** Never stored, even if the phone sends them: what the app has no use for and is too private to keep by accident. */
const PRIVATE = /sexual|contracept|menstr|pregnan|lactat|ovulat|cervical|progesterone|cycle_tracking/;
/** Food has its own log. The rest is read elsewhere in this file. */
const ELSEWHERE = /^dietary_|^(?:height|sleep_analysis|body_mass|weight|weight_body_mass)$/;
const EXTRA_MAX = 90;

class Collector {
  private days = new Map<string, DayRow>();
  private entries = new Map<string, AppleEntry>();
  private extra = new Map<string, Map<string, { way: Way; values: number[] }>>();
  /** Every other measurement, under its key in measures.ts or under its own name. */
  more(day: string, key: string, value: number, way: Way) {
    if (!isDay(day) || !/^[a-z][a-z0-9_]{1,59}$/i.test(key) || !Number.isFinite(value) || Math.abs(value) > 1e6) return;
    const kept = this.extra.get(day) ?? new Map();
    if (!kept.has(key) && kept.size >= EXTRA_MAX) return;
    const found = kept.get(key) ?? { way, values: [] };
    found.values.push(value);
    kept.set(key, found);
    this.extra.set(day, kept);
  }
  private moreOf(day: string): Record<string, number> | undefined {
    const kept = this.extra.get(day);
    if (!kept) return undefined;
    return Object.fromEntries([...kept].map(([key, { way, values }]) => {
      const value = way === "min" ? Math.min(...values) : way === "max" ? Math.max(...values) : sum(values) / (way === "mean" ? values.length : 1);
      return [key, Math.round(value * 100) / 100];
    }));
  }
  /** Several readings of the same day in one delivery are added up. */
  add(day: string, field: Column, value: number) {
    if (!isDay(day) || !Number.isFinite(value) || value < 0 || (field === "resting_hr" && (value < 20 || value > 250))) return;
    const row = this.days.get(day) ?? { day };
    row[field] = field === "resting_hr" ? value : (row[field] ?? 0) + value;
    this.days.set(day, row);
  }
  entry(ref: string, day: string, ms: number, kind: Kind, body: unknown) {
    const data = loose(body);
    if (!isDay(day) || (kind === "weight" && !(Number(data.kg) >= 30 && Number(data.kg) <= 350))) return;
    if ((kind === "sleep" || kind === "workout") && !(Number(data.minutes) > 0 && Number(data.minutes) <= 1440)) return;
    try {
      const current = this.entries.get(ref);
      const at = new Date(ms).toISOString();
      const cleaned = cleanBody(kind, body);
      if (current && ((kind === "sleep" && (current.body.minutes ?? 0) > (cleaned.minutes ?? 0)) ||
        (kind === "weight" && current.at > at))) return;
      this.entries.set(ref, { ref, day, at, kind, body: cleaned });
    }
    catch { /* A record without a usable value is skipped, not guessed. */ }
  }
  done(): AppleImport {
    const cap = (value: number | null | undefined, max: number, decimals = 0) =>
      value == null || value < 0 ? null : Math.min(max, Math.round(value * 10 ** decimals) / 10 ** decimals);
    return {
      days: [...new Set([...this.days.keys(), ...this.extra.keys()])].map(day => ({ ...(this.days.get(day) ?? { day }), more: this.moreOf(day) })).map(row => ({
        day: row.day, steps: cap(row.steps, 200000), active_kcal: cap(row.active_kcal, 20000), exercise_min: cap(row.exercise_min, 1440),
        resting_hr: row.resting_hr && row.resting_hr >= 20 && row.resting_hr <= 250 ? cap(row.resting_hr, 250) : null, km: cap(row.km, 500, 2),
        ...(row.more && { more: row.more }),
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

// A raw delivery may contain several sessions and several overlapping sources.
// Join stages of a session across midnight. A gap of more than 90 minutes
// separates sessions for date assignment only. Gaps never count as sleep.
const GAP = 90 * 60_000;
type Segment = { stage: string; from: Stamp; to: Stamp };
function readSleep(rows: Loose[], out: Collector) {
  const asleep: Segment[] = [], awake: Segment[] = [];
  for (const row of rows) {
    const from = stamp(row.startDate) ?? stamp(row.start), to = stamp(row.endDate) ?? stamp(row.end);
    if (typeof row.value === "string") {
      const start = from ?? stamp(row.date);
      if (!start || !to || to.ms <= start.ms || to.ms - start.ms > 86_400_000) continue;
      const stage = row.value.toLowerCase().replace(/^hkcategoryvaluesleepanalysis/, "").replace(/[ _-]/g, "").replace(/^asleep(.+)$/, "$1");
      if (stage === "awake") awake.push({ stage, from: start, to });
      else if (/^(asleep|unspecified|core|deep|rem)$/.test(stage)) asleep.push({ stage, from: start, to });
      continue;
    }
    // A summary is already a day total in hours. Never infer sleep from time in bed.
    const hours = (key: string) => Math.max(0, single(row[key]) ?? 0);
    const total = hours("totalSleep") || hours("asleep") + hours("core") + hours("deep") + hours("rem");
    const start = stamp(row.sleepStart) ?? from, end = stamp(row.sleepEnd) ?? to;
    const when = end ?? stamp(row.inBedEnd) ?? stamp(row.date);
    if (!total || !when || (start && end && start.ms >= end.ms)) continue;
    out.entry(`sleep:${when.day}`, when.day, when.ms, "sleep", {
      minutes: total * 60, deep: hours("deep") * 60, rem: hours("rem") * 60, core: hours("core") * 60, awake: hours("awake") * 60,
      from: start?.time, to: end?.time,
    });
  }

  asleep.sort((a, b) => a.from.ms - b.from.ms);
  awake.sort((a, b) => a.from.ms - b.from.ms);
  const days = new Map<string, { first: Stamp; last: Stamp; parts: Segment[]; awake: [number, number][] }>();
  for (let i = 0, j = 0; i < asleep.length;) {
    const first = asleep[i].from, begin = i;
    let last = asleep[i++].to;
    while (i < asleep.length && asleep[i].from.ms <= last.ms + GAP) {
      if (asleep[i].to.ms > last.ms) last = asleep[i].to;
      i++;
    }
    const group = days.get(last.day) ?? { first, last, parts: [], awake: [] };
    group.last = last;
    for (let index = begin; index < i; index++) group.parts.push(asleep[index]);
    // Only the time awake inside the sleep session is relevant.
    while (j < awake.length && awake[j].from.ms < last.ms) {
      const part = awake[j++];
      if (part.to.ms > first.ms) group.awake.push([Math.max(first.ms, part.from.ms), Math.min(last.ms, part.to.ms)]);
    }
    days.set(last.day, group);
  }
  for (const [day, group] of days) {
    const minutes = (stage?: string) => covered(group.parts.filter(part => !stage || stage === part.stage).map(part => [part.from.ms, part.to.ms]));
    out.entry(`sleep:${day}`, day, group.last.ms, "sleep", {
      minutes: minutes(), deep: minutes("deep"), rem: minutes("rem"), core: minutes("core"), awake: covered(group.awake),
      from: group.first.time, to: group.last.time,
    });
  }
}

// Dietary water is normally a day aggregate. No drink time is inferred from midnight.
function waterMl(value: number, unit: unknown) {
  switch (String(unit).toLowerCase().trim().replace(/[\s._]/g, "")) {
    case "ml": case "milliliters": return value;
    case "cl": return value * 10;
    case "dl": return value * 100;
    case "l": case "liters": return value * 1000;
    case "floz": case "flozus": case "usfloz": return value * 29.5735295625;
    case "flozuk": case "ukfloz": return value * 28.4130625;
    default: return 0;
  }
}
function addWater(out: Collector, day: string, ms: number, ml: number) {
  if (!Number.isFinite(ml) || ml < 1 || ml > 5000) return;
  out.entry(`water:${day}`, day, ms, "drink", {
    title: "Vatten enligt Hälsa", ml: Math.round(ml), kcal: 0,
    note: "Dagssumma från Apple Hälsa. Klockslaget anger inte när du drack.",
  });
}
function readExport(data: Loose, out: Collector) {
  const sleep: Loose[] = [];
  const water = new Map<string, { ms: number; ml: number }>();
  const samples = new Set<string>();
  for (const metric of list(data.metrics)) {
    const name = String(metric.name ?? "").toLowerCase().replace(/ [&+] /g, " ").replace(/[ -]+/g, "_"), unit = metric.units, rows = list(metric.data);
    if (/^(?:sleep_analysis|sleepanalysis|sleep|hkcategorytypeidentifiersleepanalysis)$/.test(name)) {
      for (const row of rows) sleep.push(row);
      continue;
    }
    if (PRIVATE.test(name)) continue;
    const measure = BY_NAME.get(name);
    for (const row of rows) {
      const when = stamp(row.date) ?? stamp(row.start), value = single(row.qty) ?? single(row.Avg);
      if (!when) continue;
      if (name === "blood_pressure") {
        for (const key of ["systolic", "diastolic"]) { const part = single(row[key]); if (part) out.more(when.day, key, part, "mean"); }
        continue;
      }
      if (value === undefined) continue;
      if (measure) {
        const sample = `${name}:${when.ms}:${value}`;
        if (samples.has(sample)) continue;
        samples.add(sample);
        // Blood oxygen can come as a share of one.
        const reading = convert(measure.key === "oxygen" && value <= 1 ? value * 100 : value, unit, measure.unit);
        out.more(when.day, measure.key, reading, measure.sum ? "sum" : "mean");
        if (measure.key === "pulse") {
          const [low, high] = [single(row.Min), single(row.Max)];
          if (low) out.more(when.day, "pulseLow", low, "min");
          if (high) out.more(when.day, "pulseHigh", high, "max");
        }
      } else if (name === "dietary_water") {
        const ml = waterMl(value, unit), key = `water:${when.ms}:${ml}`;
        if (ml <= 0 || samples.has(key)) continue;
        samples.add(key);
        const previous = water.get(when.day);
        water.set(when.day, { ms: Math.max(when.ms, previous?.ms ?? when.ms), ml: ml + (previous?.ml ?? 0) });
      } else if (name === "weight_body_mass" || name === "body_mass" || name === "weight") {
        out.entry(`weight:${when.day}`, when.day, when.ms, "weight", { kg: mass(value, unit) });
      } else if (Object.prototype.hasOwnProperty.call(COLUMNS, name)) {
        const field = COLUMNS[name as keyof typeof COLUMNS];
        const measurement = field === "active_kcal" ? energy(value, unit) : field === "km" ? distance(value, unit) :
          field === "exercise_min" && /^(s|sec|seconds)$/i.test(String(unit)) ? value / 60 : value;
        const key = `${field}:${when.ms}:${measurement}`;
        if (samples.has(key)) continue;
        samples.add(key);
        out.add(when.day, field, measurement);
      } else if (!ELSEWHERE.test(name)) out.more(when.day, name, value, "mean");
    }
  }
  if (sleep.length) readSleep(sleep, out);
  for (const [day, { ms, ml }] of water) addWater(out, day, ms, ml);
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

/** Feelings logged on the watch run from -1 to 1. The app has five faces. */
function readMood(rows: Loose[], out: Collector) {
  for (const row of rows) {
    const ms = Date.parse(String(row.start ?? row.date ?? "")), valence = single(row.valence);
    if (Number.isNaN(ms) || valence === undefined || valence < -1 || valence > 1) continue;
    out.entry(`mood:${String(row.id ?? ms).slice(0, 120)}`, swedishNow(new Date(ms)).day, ms, "mood", { level: Math.round((valence + 1) * 2) + 1, note: "Från Sinnestillstånd i Apple Hälsa." });
  }
}
/** The watch's own warnings are counted for the day. */
function readAlerts(rows: Loose[], out: Collector) {
  const seen = new Set<string>();
  for (const row of rows) {
    const when = stamp(row.start), name = String(row.heartNotification ?? "").toLowerCase();
    const measure = BY_NAME.get(name);
    if (!when || measure?.group !== "alert" || seen.has(`${name}:${when.ms}`)) continue;
    seen.add(`${name}:${when.ms}`);
    out.more(when.day, measure.key, 1, "sum");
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
  if (given && !isDay(given)) return;
  const day = given || swedishNow(now).day;
  const totals = { steps: data.steps, active_kcal: data.active_kcal, exercise_min: data.exercise_min, km: data.km };
  for (const [field, value] of Object.entries(totals)) {
    const found = numbers(value);
    if (found.length) out.add(day, field as keyof typeof totals, sum(found));
  }
  addWater(out, day, now.getTime(), sum(numbers(data.water_ml)));
  const pulse = numbers(data.resting_hr);
  if (pulse.length) out.add(day, "resting_hr", pulse[pulse.length - 1]);
  for (const { key, names, sum: adds } of MEASURES) {
    const values = numbers(data[key] ?? names.map(name => data[name]).find(value => value !== undefined));
    if (values.length) out.more(day, key, adds ? sum(values) : values[values.length - 1], adds ? "sum" : "mean");
  }
  const weights = numbers(data.weight);
  if (weights.length) out.entry(`weight:${day}`, day, now.getTime(), "weight", { kg: weights[weights.length - 1] });
  const minutes = numbers(data.sleep_min).length ? sum(numbers(data.sleep_min)) : sum(numbers(data.sleep_hours)) * 60;
  if (minutes) out.entry(`sleep:${day}`, day, now.getTime(), "sleep", { minutes, from: data.sleep_from, to: data.sleep_to });
}

export function readApple(payload: unknown, now: Date): AppleImport {
  const out = new Collector(), root = loose(payload), data = loose(root.data);
  if (["metrics", "workouts", "stateOfMind", "heartRateNotifications"].some(part => Array.isArray(data[part]))) {
    readExport(data, out);
    readMood(list(data.stateOfMind), out);
    readAlerts(list(data.heartRateNotifications), out);
  } else readFlat(root, out, now);
  return out.done();
}
