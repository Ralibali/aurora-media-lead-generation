// When to sleep around day, evening and night shifts. Worked out on the phone from the owner's own schedule.
// The advice follows the sources in daily.ts. Lengths and clock times are the app's own suggestions.
import { addDays, type Plan, type Profile } from "../../supabase/functions/halsa/model.ts";
import type { SourceKey } from "./daily";
import { endDay, endsAt, isNight, isWork, startsAt, type Slot, type Work } from "./roster";
import { dayOf, duration, timeOf } from "./time";

const MINUTE = 60_000, HOUR = 60 * MINUTE;
export interface Needs { /** Minutes of sleep wanted. */ sleep: number; /** From waking to the start of a shift. */ lead: number; /** From the end of a shift to sleep. */ wind: number }
export const needsOf = (profile: Profile | null, plan: Pick<Plan, "sleep">): Needs => ({ sleep: plan.sleep, lead: profile?.lead ?? 75, wind: profile?.wind ?? 75 });

export interface Span { kind: "sleep" | "nap" | "work"; from: number; to: number }
type Kind = "early" | "late" | "firstNight" | "betweenNights" | "lastNight" | "shortRest";
export interface SleepPlan {
  key: string;
  kind: Kind;
  spans: Span[];
  /** The last time for coffee before the main sleep. */
  coffee: number;
  /** Less than six hours of sleep fits before the next shift. */
  tight: boolean;
}
export interface Slept { to: number; minutes: number }

const HOME = "Kör inte hem om du kämpar mot sömnen. Drick kaffe och sov 20 minuter först.";
const TIGHT = ["Gå raka vägen till sängen. Lägg fram kläder och mat redan före passet innan.", "Vila 20 minuter när nästa pass är slut. Då orkar du resten av dagen."];
const ADVICE: Record<Kind, { title: string; tips: string[]; sources: SourceKey[] }> = {
  early: {
    title: "Inför dagpasset", sources: ["shiftSleep", "coffee"],
    tips: ["Varva ner i dämpat ljus den sista timmen och lägg fram det du behöver.", "Sömnen före en tidig start blir lätt kort. Lägg dig i tid även om du inte är trött."],
  },
  late: {
    title: "Inför kvällspasset", sources: ["shiftSleep", "coffee"],
    tips: ["Ingen väckning behövs. Sov klart.", "Efter ett kvällspass kan det ta en stund att somna. Räkna med tid att varva ner."],
  },
  firstNight: {
    title: "Inför nattpasset", sources: ["firstNight", "nap", "coffee"],
    tips: ["Sov ut på morgonen utan väckning om du kan.", "Vila omkring 90 minuter på eftermiddagen. Hinner du inte, är 20 minuter också bra.", "Kaffe gör mest nytta i början av passet."],
  },
  betweenNights: {
    title: "Mellan nattpassen", sources: ["nights", "drowsy", "coffee"],
    tips: ["Gå raka vägen till sängen. Ärenden får vänta.", "Gör rummet mörkt, tyst och svalt. Är du hungrig, ät något litet först.", HOME],
  },
  lastNight: {
    title: "Efter sista nattpasset", sources: ["lastNight", "daylight", "drowsy"],
    tips: ["Sov kort på förmiddagen, helst klart före lunch. Gå ut i dagsljuset sedan.", "Lägg dig tidigt i kväll, så vänder du dygnet lättare.", HOME],
  },
  shortRest: { title: "Mellan passen", sources: ["shiftSleep", "drowsy"], tips: ["Gå raka vägen till sängen. Allt annat får vänta.", HOME] },
};
export const adviceFor = ({ kind, tight }: SleepPlan) => ({ ...ADVICE[kind], tips: tight && (kind === "early" || kind === "late") ? TIGHT : ADVICE[kind].tips });

const quarter = (ms: number) => Math.round(ms / (15 * MINUTE)) * 15 * MINUTE;
const clock = (day: string, time: string) => +new Date(`${day}T${time}:00`);
const work = (shift: Work): Span => ({ kind: "work", from: startsAt(shift), to: endsAt(shift) });
const isRest = (span: Span) => span.kind !== "work";
const SHORT = 6 * HOUR, COFFEE = 6 * HOUR;
/** Two nights belong together when less than this lies between them. */
const TOGETHER = 20 * HOUR;

/** From the end of one shift to the start of the next, without room for more than one sleep. */
function oneSleep(kind: "betweenNights" | "shortRest", last: Work, next: Work, { sleep, lead, wind }: Needs): SleepPlan {
  const from = quarter(endsAt(last) + wind * MINUTE), to = Math.min(from + sleep * MINUTE, startsAt(next) - (lead + (kind === "betweenNights" ? 60 : 0)) * MINUTE);
  return { key: `${kind}-${last.day}`, kind, coffee: from - COFFEE, tight: to - from < SHORT, spans: [work(last), ...(to - from >= 45 * MINUTE ? [{ kind: "sleep" as const, from, to }] : []), work(next)] };
}

function afterLastNight(last: Work, next: Work | undefined, { sleep, lead, wind }: Needs): SleepPlan {
  const morning = quarter(endsAt(last) + wind * MINUTE), day = dayOf(new Date(morning));
  const wake = next ? startsAt(next) - lead * MINUTE : null;
  // A short sleep before noon, then an early night, turns the day around.
  const nap = Math.min(morning + 3 * HOUR, Math.max(morning + HOUR, clock(day, "12:00")));
  const bed = Math.min(clock(day, "22:30"), wake === null ? Infinity : quarter(wake - sleep * MINUTE));
  const spans: Span[] = [work(last), { kind: "sleep", from: morning, to: nap }];
  if (bed > nap + 2 * HOUR) spans.push({ kind: "sleep", from: bed, to: Math.min(wake ?? Infinity, bed + (sleep + 60) * MINUTE) });
  if (next) spans.push(work(next));
  return { key: `last-${last.day}`, kind: "lastNight", spans, coffee: bed - COFFEE, tight: false };
}

function firstNight(shift: Work, previous: Work | undefined, { sleep, lead, wind }: Needs): SleepPlan {
  const start = startsAt(shift), bed = Math.max(clock(addDays(shift.day, -1), "23:00"), previous ? quarter(endsAt(previous) + wind * MINUTE) : -Infinity);
  const from = quarter(start - 6.5 * HOUR), to = Math.min(from + 90 * MINUTE, start - (lead + 30) * MINUTE);
  const night: Span = { kind: "sleep", from: bed, to: Math.min(bed + (sleep + 60) * MINUTE, from - 2 * HOUR) };
  return {
    key: `first-${shift.day}`, kind: "firstNight", tight: false, coffee: endsAt(shift) + wind * MINUTE - COFFEE,
    spans: [...(night.to - night.from >= HOUR ? [night] : []), { kind: "nap", from, to }, work(shift)],
  };
}

function beforeDay(shift: Work, previous: Work | undefined, { sleep, lead, wind }: Needs): SleepPlan {
  const early = shift.from < "12:00", wake = startsAt(shift) - lead * MINUTE;
  const wanted = early ? wake - sleep * MINUTE : clock(addDays(shift.day, -1), "23:00");
  const from = quarter(Math.max(wanted, previous ? endsAt(previous) + wind * MINUTE : -Infinity)), to = early ? wake : Math.min(wake, from + sleep * MINUTE);
  return { key: `before-${shift.day}-${shift.from}`, kind: early ? "early" : "late", spans: [...(to - from >= 45 * MINUTE ? [{ kind: "sleep" as const, from, to }] : []), work(shift)], coffee: from - COFFEE, tight: to - from < SHORT };
}

/** Every rest between the shifts, in order. A provisional shift is never planned for. */
export function restsAround(rows: Slot[], needs: Needs): SleepPlan[] {
  const shifts = confirmed(rows), plans: SleepPlan[] = [];
  for (let i = 0; i <= shifts.length; i++) {
    const last = shifts[i - 1] as Work | undefined, next = shifts[i] as Work | undefined, gap = last && next ? startsAt(next) - endsAt(last) : Infinity;
    if (last && isNight(last)) {
      if (next && isNight(next) && gap < TOGETHER) { plans.push(oneSleep("betweenNights", last, next, needs)); continue; }
      if (next && gap < 14 * HOUR) { plans.push(oneSleep("shortRest", last, next, needs)); continue; }
      const soon = next && !isNight(next) && gap < 36 * HOUR ? next : undefined;
      plans.push(afterLastNight(last, soon, needs));
      if (soon) continue;
    }
    if (next) plans.push(isNight(next) ? firstNight(next, last, needs) : beforeDay(next, last, needs));
  }
  return plans;
}
const confirmed = (rows: Slot[]) => rows.filter(isWork).filter(shift => !shift.tentative).sort((a, b) => startsAt(a) - startsAt(b));

/** What is left of a plan now. Null when all its rest lies behind. */
export function remaining(plan: SleepPlan, now: number, slept: Slept[]): SleepPlan | null {
  const five = Math.ceil(now / (5 * MINUTE)) * 5 * MINUTE, next = plan.spans.find(span => span.kind === "work" && span.from > now);
  let short = false, rested = false;
  const spans = plan.spans.flatMap(span => {
    if (!isRest(span)) return span.to > now ? [span] : [];
    // A registered sleep that ended after this one began has taken its place.
    const done = slept.find(({ to, minutes }) => to <= now && to > span.from + HOUR && to - minutes * MINUTE < span.to);
    if (done) { rested = true; short ||= span.kind === "sleep" && done.minutes * MINUTE < SHORT; return []; }
    if (span.to < now + 20 * MINUTE) return [];
    return [span.from < now ? { ...span, from: five } : span];
  });
  if (next && !spans.some(isRest)) {
    // Room for a rest before the night: after a short sleep, or when the afternoon's went by.
    const latest = quarter(next.from - 2 * HOUR), late = plan.kind === "firstNight" && !rested;
    if (plan.kind === "betweenNights" && short || late) {
      const to = late ? Math.min(five + 90 * MINUTE, latest) : latest, from = late ? five : Math.max(five, to - 90 * MINUTE);
      if (to - from >= 20 * MINUTE) spans.unshift({ kind: "nap", from, to });
    }
  }
  if (!spans.some(isRest)) return null;
  const main = spans.find(span => span.kind === "sleep");
  return { ...plan, spans, tight: plan.tight || !!next && !!main && plan.kind !== "firstNight" && plan.kind !== "lastNight" && main.to - main.from < SHORT };
}

/** The rest that comes now, and those after it. */
export function sleepPlans(now: Date, rows: Slot[], needs: Needs, slept: Slept[] = [], horizon = 40): SleepPlan[] {
  const plans = restsAround(rows, needs).flatMap(plan => remaining(plan, +now, slept) ?? []);
  const rest = (plan: SleepPlan) => plan.spans.find(isRest)!;
  return plans.length && rest(plans[0]).from - +now < horizon * HOUR ? plans.slice(0, 4) : [];
}

export const restOf = (plan: SleepPlan) => plan.spans.filter(isRest);
export function headline(plan: SleepPlan, now: Date): string {
  const [{ kind, from, to }] = restOf(plan), started = from - +now < 5 * MINUTE;
  const what = kind === "nap" ? "Vila" : "Sov";
  return started ? `${what} nu, till ${timeOf(new Date(to))}` : `${what} ${timeOf(new Date(from))}–${timeOf(new Date(to))}`;
}
export const restMinutes = (plan: SleepPlan) => Math.round(restOf(plan).reduce((sum, { from, to }) => sum + to - from, 0) / MINUTE);
/** The shift that the rest leads to. */
export const targetOf = (plan: SleepPlan) => plan.spans.find((span, i) => span.kind === "work" && i > 0 && plan.spans.slice(0, i).some(isRest)) ?? null;

/** Nights in a row, counted from the next or the current one. */
export function nightsInRow(rows: Slot[], now: Date): number {
  const nights = confirmed(rows).filter(shift => isNight(shift) && endsAt(shift) > +now);
  let count = nights.length ? 1 : 0;
  while (count < nights.length && startsAt(nights[count]) - endsAt(nights[count - 1]) < TOGETHER) count++;
  return count;
}

export interface Gap { minutes: number; first: Work; second: Work }
/** The next pair of shifts with too little time between them, within two days. */
export function nextShortGap(rows: Slot[], now: Date, least = 11 * 60): Gap | null {
  const shifts = confirmed(rows);
  for (let i = 1; i < shifts.length; i++) {
    const first = shifts[i - 1], second = shifts[i], minutes = Math.round((startsAt(second) - endsAt(first)) / MINUTE);
    if (startsAt(second) > +now && startsAt(first) - +now < 48 * HOUR && minutes > 0 && minutes < least) return { minutes, first, second };
  }
  return null;
}
export const gapText = ({ minutes, first, second }: Gap) => `Passet slutar ${first.to}${endDay(first) !== first.day ? " på morgonen" : ""} och nästa börjar ${second.from}. Emellan är det ${duration(minutes)}.`;
