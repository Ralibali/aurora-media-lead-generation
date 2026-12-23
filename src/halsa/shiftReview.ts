// Compare calendar days with recorded sleep. A shift gap includes travel and everything at home.
import { addDays, type Totals } from "../../supabase/functions/halsa/model.ts";
import { endDay, endsAt, isNight, isWork, startsAt, type Slot } from "./roster";
import { dayOf, duration, shortDate } from "./time";

export function shortestBreak(rows: Slot[], now: Date, first: string) {
  const shifts = rows.filter(isWork).sort((a, b) => startsAt(a) - startsAt(b));
  const last = addDays(first, 6);
  const gaps = shifts.slice(1).flatMap((second, i) => {
    const firstShift = shifts[i];
    if (firstShift.tentative || second.tentative || second.day < first || second.day > last ||
      startsAt(second) <= +now || second.day > addDays(endDay(firstShift), 1)) return [];
    const minutes = Math.round((startsAt(second) - endsAt(firstShift)) / 60000);
    if (minutes < 0 || minutes >= 24 * 60) return [];
    return [{ firstShift, second, minutes }];
  });
  const gap = gaps.sort((a, b) => a.minutes - b.minutes)[0];
  if (!gap) return null;
  const { firstShift, second, minutes } = gap;
  const betweenNights = isNight(firstShift) && isNight(second);
  const untilEarly = firstShift.from >= "12:00" && !isNight(second) && second.from < "08:00";
  const tip = betweenNights ? "Två nattpass i följd. Om du kan, flytta ett ärende så att du får mer ro mellan passen." :
    untilEarly ? "Från sent till tidigt. Prova att lägga fram det du behöver redan före det sena passet." :
    "Om det brukar bli ont om tid här, välj gärna något som kan vänta eller ta upp passbytet med den som planerar schemat.";
  return { minutes, title: minutes === 0 ? "Passen går direkt i varandra" : `${duration(minutes)} mellan passen`,
    detail: `${shortDate(endDay(firstShift))} kl. ${firstShift.to} till ${shortDate(second.day)} kl. ${second.from}. Resor och tid hemma ingår.`,
    tip: minutes === 0 ? "Kolla gärna att tiderna stämmer. Det kan vara ett sammanhängande pass." : tip };
}

function median(values: number[]) {
  const ordered = [...values].sort((a, b) => a - b);
  return Math.round((ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2);
}

export function sleepReview(rows: Slot[], now: Date, totals: Pick<Totals, "day" | "sleep">[]) {
  const today = dayOf(now), first = addDays(today, -28);
  const nights = new Set<string>(), other = new Set<string>(), uncertain = new Set<string>();
  for (const shift of rows.filter(isWork)) {
    if (shift.tentative) { uncertain.add(shift.day); uncertain.add(endDay(shift)); continue; }
    if (isNight(shift)) nights.add(endDay(shift));
    else other.add(shift.day);
  }
  const after: number[] = [], comparison: number[] = [];
  for (const { day, sleep } of totals) {
    if (day < first || day >= today || !(sleep > 0) || uncertain.has(day)) continue;
    if (nights.has(day) && !other.has(day)) after.push(sleep);
    else if (other.has(day) && !nights.has(day)) comparison.push(sleep);
  }
  if (after.length < 3 || comparison.length < 3) return null;
  const night = median(after), regular = median(comparison);
  const tip = night < regular ?
    "Om du känner igen att sömnen blir kortare efter nattpass, testa att göra sovrummet mörkt och svalt. Hur känns det när du vaknar?" :
    "Hur utvilad känner du dig efter nattpassen? Det säger mer om vad du behöver just nu än en enskild siffra.";
  return { night, regular, nights: after.length, others: comparison.length, tip };
}
