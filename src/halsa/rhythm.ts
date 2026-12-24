// Shift context shapes suggestions only. It never writes to the diary or changes a shift.
import { isTime, type Entry } from "../../supabase/functions/halsa/model.ts";
import { endDay, endsAt, isNight, startsAt, type WorkDay } from "./roster";
import { dayOf, timeOf } from "./time";

export const modes = {
  awake: "Jag vaknade nyss",
  work: "Jag jobbar nu",
  night: "Jag jobbar natt",
  rest: "Jag varvar ner",
  free: "Jag är ledig nu",
};
export type Override = { mode: keyof typeof modes; at: number };

const hour = 3600000;
function wakeTime(entries: Entry[], now: Date) {
  const day = dayOf(now);
  // A delayed sync may report a future end time. Use only a completed sleep on this date.
  // A nap is not a new morning.
  return entries.filter(e => e.kind === "sleep" && !e.body.nap && e.day === day && isTime(e.body.to) && e.body.minutes > 0)
    .map(e => ({ at: +new Date(`${day}T${e.body.to}:00`), source: e.source }))
    .filter(e => e.at <= +now).sort((a, b) => b.at - a.at)[0];
}

export function rhythm(now: Date, work: WorkDay | undefined, entries: Entry[], override?: Override | null, usual?: string) {
  const day = dayOf(now);
  const detected = wakeTime(entries, now);
  const { active, previous, next, tentative } = work ?? {};
  const scheduledStart = active && startsAt(active);
  // The maximum age prevents an old choice from applying indefinitely. A real wake-up
  // or a new shift can supersede it sooner. Midnight alone is not a transition.
  const valid = override && Object.prototype.hasOwnProperty.call(modes, override.mode) && Number.isFinite(override.at)
    && override.at <= +now && +now - override.at < (override.mode === "awake" ? 20 : 12) * hour
    && !(detected && detected.at > override.at) && !(scheduledStart && scheduledStart > override.at)
    && !(previous && startsAt(previous) > override.at);
  const mode = valid ? override.mode : null;
  const manualWake = mode === "awake";
  const woke = manualWake ? override.at : detected?.at;
  const lastNight = previous && isNight(previous) && endDay(previous) === day;
  const waiting = lastNight && !(woke && woke > endsAt(previous));
  const working = mode ? mode === "work" || mode === "night" : !!active;
  const onNight = mode ? mode === "night" : !!active && isNight(active);
  const afterNight = !working && !mode && !!waiting;
  const resting = afterNight || mode === "rest";
  const pending = !mode && !active && !!tentative && (tentative.day === day || startsAt(tentative) <= +now);
  const upcoming = !mode && !working && !pending && next?.day === day ? next : null;
  const beforeNight = !!upcoming && isNight(upcoming);
  const early = !mode && !!(active ?? upcoming) && !onNight && !beforeNight && (active ?? upcoming).from < "07:00";
  const lateShift = !mode && !!active && !onNight && active.from >= "12:00";
  const afterEvening = !mode && !working && !afterNight && !!work?.justEnded && work.justEnded.from >= "12:00" &&
    !(woke && woke > endsAt(work.justEnded));
  const fromClock = !woke && !mode && !working && !pending && !beforeNight && !afterNight && !afterEvening && isTime(usual);
  const start = woke ?? (fromClock ? +new Date(`${day}T${usual}:00`) : null);
  const awake = start == null ? null : Math.floor((+now - start) / 60000);
  const morning = !resting && !working && !afterEvening && awake !== null && awake >= 0 && awake < 240;
  const evening = !working && !morning && !beforeNight && (resting || afterEvening || (awake !== null && awake >= 720));
  const greeting = onNight ? "Hej i natten" : working ? "Hej på jobbet" : afterNight ? "Efter nattpasset" :
    mode === "rest" ? "Dags att landa" : mode === "free" ? "Ledig stund" : morning ? "God morgon" :
    beforeNight ? "Inför nattpasset" : afterEvening ? "Efter jobbet" : evening ? "God kväll" :
    awake !== null && awake >= 480 ? "God eftermiddag" : "Hej igen";
  const label = mode ? manualWake ? `Vaknade ${timeOf(new Date(woke))}` : modes[mode] :
    working ? "På pass enligt schemat" : afterNight ? "Efter nattpass" : afterEvening ? "Efter kvällspass" :
    woke ? `Vaknade ${timeOf(new Date(woke))}` : pending ? "Preliminär tid" :
    fromClock ? `Vanlig start ${usual}` : beforeNight ? "Nattpass väntar" : "Flexibelt";
  const explanation = mode ? "Du har valt läget själv. Det ändrar varken ditt schema eller dina loggade tider." :
    afterNight ? "Jag väntar med morgonråden tills du markerar att du vaknat, en ny sömn registreras eller det blir ett nytt pass eller dygn." :
    working || afterEvening ? "Råden följer din inlagda arbetstid. Om du bytt pass kan du ställa om direkt." :
    woke ? `Din senaste registrerade sömn slutade kl. ${timeOf(new Date(woke))} enligt ${detected?.source === "apple" ? "Apple Hälsa" : "din logg"}.` :
    pending ? "Tiden är preliminär. Jag utgår inte från att du jobbar." :
    fromClock ? "Jag använder den vanliga tiden från dina inställningar tills det finns en registrerad sömn." :
    "Du behöver inte vakna en viss tid. När det finns en registrerad sömn följer råden den.";
  return { mode, working, resting, onNight, afterNight, pending, early, lateShift, afterEvening, beforeNight,
    awake, morning, evening, greeting, label, explanation };
}
export type Rhythm = ReturnType<typeof rhythm>;
