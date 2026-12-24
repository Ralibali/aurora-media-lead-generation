// Calendar times only. There are deliberately no fields for employer, people, rooms or event text.
import { addDays, isDay, isTime } from "../../supabase/functions/halsa/model.ts";
import { dayOf, shortDate, timeOf, weekday } from "./time";

export type Work = { day: string; from: string; to: string; tentative?: true; off?: false };
export type Slot = Work | { day: string; off: true };
export const isWork = (s: Slot): s is Work => s.off !== true;
export const keyFor = (s: Slot) => !isWork(s) ? s.day + "-off" : s.day + "-" + s.from + "-" + s.to;
export const overnight = (s: Work) => s.to < s.from;
export const endDay = (s: Work) => overnight(s) ? addDays(s.day, 1) : s.day;
const startKey = (s: Work) => s.day + "T" + s.from;
const endKey = (s: Work) => endDay(s) + "T" + s.to;
export const times = (s: Slot) => !isWork(s) ? "Ledig" : `${s.tentative ? "Prel. " : ""}${s.from}–${s.to}${overnight(s) ? " (+1)" : ""}`;
// A late evening shift can run a little past midnight.
export const isNight = (s: Work) => s.from < "04:00" || (overnight(s) && (s.to >= "02:00" || s.from >= "20:00"));
export const labelOf = (s: Slot) => !isWork(s) ? "Ledig" : isNight(s) ? "Nattpass" : s.from < "07:00" ? "Tidigt pass" : s.from >= "12:00" ? "Kvällspass" : "Dagpass";
export const relativeDay = (day: string, today: string) => day === today ? "Idag" : day === addDays(today, 1) ? "Imorgon" : `${weekday(day).slice(0, 3)} ${shortDate(day)}`;
const validDay = (day: string) => isDay(day) && day >= "2000-01-01" && day <= "2099-12-31";
const valid = (slot: Slot) => !!slot && validDay(slot.day) && (!isWork(slot) ||
  (!slot.off && isTime(slot.from) && isTime(slot.to) && slot.from !== slot.to));
// Rebuild from permitted fields on every read so arbitrary imported text cannot leak through backups.
export function cleanRoster(rows: Slot[] | null): Slot[] {
  return Array.isArray(rows) ? rows.filter(valid).map<Slot>(s => !isWork(s) ? { day: s.day, off: true } :
    { day: s.day, from: s.from, to: s.to, ...(s.tentative === true ? { tentative: true } : {}) }).sort((a, b) => keyFor(a).localeCompare(keyFor(b))) : [];
}

export function mergeRoster(current: Slot[], proposed: Slot[]) {
  const merged = [...current], accepted: Slot[] = [], duplicates: Slot[] = [], conflicts: Slot[] = [];
  for (const slot of proposed) {
    if (!valid(slot)) { conflicts.push(slot); continue; }
    if (merged.some(s => keyFor(s) === keyFor(slot))) { duplicates.push(slot); continue; }
    // A day off means no new shift starts that date. A previous night may still end that morning.
    if (merged.some(s => !isWork(s) || !isWork(slot) ? s.day === slot.day : startKey(s) < endKey(slot) && startKey(slot) < endKey(s))) {
      conflicts.push(slot);
      continue;
    }
    merged.push(slot);
    accepted.push(slot);
  }
  return { merged: cleanRoster(merged), accepted, duplicates, conflicts };
}

export function repeatSlot(slot: Slot, count: number, days: number) {
  if (!Number.isInteger(count) || count < 1 || count > 52 || !Number.isInteger(days) || days < 1 || days > 84) return [];
  return Array.from({ length: count }, (_, i) => ({ ...slot, day: addDays(slot.day, days * i) }));
}

export function workDay(roster: Slot[], now: Date) {
  const day = dayOf(now), moment = day + "T" + timeOf(now);
  const all = roster.filter(isWork).sort((a, b) => startKey(a).localeCompare(startKey(b)));
  // A provisional time belongs in the calendar, never in the evidence for a shift-specific tip.
  const possible = all.find(s => s.tentative && endKey(s) > moment);
  const work = all.filter(s => !s.tentative);
  const active = work.find(s => startKey(s) <= moment && endKey(s) > moment);
  const next = work.find(s => startKey(s) > moment);
  const previous = work.filter(s => endKey(s) <= moment).at(-1);
  const justEnded = previous && +now - +new Date(endKey(previous)) < 3 * 3600000 && +now >= +new Date(endKey(previous)) ? previous : null;
  const off = roster.some(s => s.off && s.day === day);
  const tentative = possible && (!next || startKey(possible) < startKey(next)) ? possible : undefined;
  const visible = tentative ?? next;
  const nextTitle = visible ? `${relativeDay(visible.day, day)} ${times(visible)}` : "Inga fler inlagda pass";
  const main = active ? `${labelOf(active)} till ${active.to}${endDay(active) !== day ? " imorgon" : ""}` :
    tentative?.day === day || (tentative && startKey(tentative) < moment) ? `${times(tentative)} · ${relativeDay(tentative.day, day)}` :
    next?.day === day ? `${labelOf(next)} ${times(next)}` : justEnded ? `Passet slutade ${justEnded.to}` :
      off ? "Ledig idag" : visible ? nextTitle : "Lägg in dina arbetspass";
  const showingShift = visible && (visible.day === day || startKey(visible) <= moment);
  const following = active ? visible : showingShift ? all.find(s => startKey(s) > startKey(visible)) : off || justEnded ? visible : undefined;
  const detail = showingShift && tentative && !active ? "Tiden är osäker · ändra när du vill" :
    following ? `Nästa · ${relativeDay(following.day, day)} ${times(following)}` :
    active || off || justEnded || showingShift ? "Visa mitt schema" : visible ? "Nästa inlagda pass" : "Då får du sovtider efter varje pass";
  return { day, active, next, previous, justEnded, off, main, detail, tentative };
}
export type WorkDay = ReturnType<typeof workDay>;
export const startsAt = (s: Work) => +new Date(startKey(s));
export const endsAt = (s: Work) => +new Date(endKey(s));

const pad = (s: string) => s.padStart(2, "0");
const asTime = (s: string) => {
  const raw = s.replace(/[:.]/, "");
  return raw.length <= 2 ? pad(raw) + ":00" : pad(raw.slice(0, -2)) + ":" + raw.slice(-2);
};
export const exportText = (roster: Slot[]) => roster.map(s => `${s.day} ${!isWork(s) ? "ledig" : s.from + "-" + s.to + (s.tentative ? " prel" : "")}`).join("\n");
function parseLine(text: string, year: number): Slot | null {
  const marked = /\s+prel(?:\.|iminärt)?$/i;
  const tentative = marked.test(text.trim());
  const parts = text.trim().replace(marked, "").toLowerCase().match(/^(?:(?:mån|tis|ons|tors?|fre|lör|sön)(?:dag)?\.?\s+)?(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?)\s+(?:ledig|(?:kl\.?\s*)?(\d{1,2}(?:[:.]?\d{2})?)\s*[-–—]\s*(\d{1,2}(?:[:.]?\d{2})?))$/);
  if (!parts) return null;
  const day = `${parts[1] ?? parts[6] ?? year}-${pad(parts[2] ?? parts[5])}-${pad(parts[3] ?? parts[4])}`;
  if (!validDay(day)) return null;
  if (!parts[7]) return tentative ? null : { day, off: true };
  const slot: Work = { day, from: asTime(parts[7]), to: asTime(parts[8]), ...(tentative ? { tentative: true } : {}) };
  return valid(slot) ? slot : null;
}

// Accept single calendar events only. Skip series and unfamiliar zones rather than inventing work times.
function stamp(line: string | undefined) {
  const m = line?.match(/^DT(?:START|END)((?:;[^:]*)?):(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(?:00)?(Z)?$/i);
  if (!m) return null;
  const zone = /;TZID=([^;]+)/i.exec(m[1])?.[1]?.replace(/"/g, "");
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone && ![here, "UTC", "Etc/UTC"].includes(zone)) return null;
  const day = `${m[2]}-${m[3]}-${m[4]}`, time = `${m[5]}:${m[6]}`;
  if (!isDay(day) || !isTime(time)) return null;
  if (m[7] || zone === "UTC" || zone === "Etc/UTC") {
    const date = new Date(`${day}T${time}:00Z`);
    return { day: dayOf(date), time: timeOf(date) };
  }
  return { day, time };
}
function calendarEntry(event: string): Slot | null {
  if (/^(?:RRULE|RDATE|EXDATE|RECURRENCE-ID)[:;]|^STATUS:CANCELLED/im.test(event)) return null;
  const lines = event.split("\n");
  const a = stamp(lines.find(l => /^DTSTART[;:]/i.test(l))), b = stamp(lines.find(l => /^DTEND[;:]/i.test(l)));
  if (!a || !b) return null;
  const slot: Work = { day: a.day, from: a.time, to: b.time };
  if (/^STATUS:TENTATIVE$/im.test(event)) slot.tentative = true;
  return valid(slot) && endDay(slot) === b.day ? slot : null;
}

export function parseRoster(input: string, year: number) {
  if (input.length > 1_000_000) throw new Error("Välj en fil som är mindre än 1 MB.");
  const text = input.trim().replace(/\r\n?/g, "\n");
  const calendar = /^BEGIN:VCALENDAR/im.test(text);
  const records = calendar ? [...text.replace(/\n[ \t]/g, "").matchAll(/^BEGIN:VEVENT\n([\s\S]*?)^END:VEVENT/gim)].map(m => m[1])
    : text.split("\n").filter(l => !!l.trim());
  if (records.length > 600) throw new Error("Ta högst 600 rader åt gången.");
  const rows = records.map(raw => calendar ? calendarEntry(raw) : parseLine(raw, year));
  const slots = rows.filter((s): s is Slot => !!s);
  return { slots, skipped: rows.length - slots.length, calendar };
}
