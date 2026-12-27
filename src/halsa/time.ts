// Dates and times on the phone's own clock. A day is always "YYYY-MM-DD".
import { addDays, daysBetween, format } from "../../supabase/functions/halsa/model.ts";

const pad = (value: number) => String(value).padStart(2, "0");
export const dayOf = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const timeOf = (value: Date | string = new Date()) => {
  const date = new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
export const instant = (day: string, time: string) => new Date(`${day}T${time}:00`).toISOString();

// Noon keeps the date clear of the hour that summer time adds or removes.
const at = (day: string) => new Date(`${day}T12:00:00`);
const formats = {
  weekday: new Intl.DateTimeFormat("sv-SE", { weekday: "long" }),
  long: new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long" }),
  short: new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" }),
  full: new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long", year: "numeric" }),
};
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const weekday = (day: string) => capital(formats.weekday.format(at(day)));
export const longDate = (day: string) => formats.long.format(at(day)).replace(" ", "\u00a0");
export const shortDate = (day: string) => formats.short.format(at(day)).replace(".", "");
export const fullDate = (day: string) => formats.full.format(at(day));
export function dayName(day: string, today: string) {
  const distance = daysBetween(day, today);
  return distance === 0 ? "Idag" : distance === 1 ? "Igår" : weekday(day);
}
export const monday = (day: string) => addDays(day, -((at(day).getDay() + 6) % 7));

export const duration = (minutes: number) => {
  const whole = Math.round(minutes), hours = Math.floor(whole / 60), rest = whole % 60;
  return [hours ? `${hours} h` : "", rest || !hours ? `${rest} min` : ""].filter(Boolean).join(" ");
};
export const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${pad(Math.floor(minutes % 60))}`;
/** 6 and 5,4: one decimal, only when there is one. */
export const kilos = (kg: number) => format(kg, Math.round(kg * 10) % 10 ? 1 : 0);
/** 2, 1,2 and 0,33 litres: no more decimals than needed. */
export const litres = (ml: number) => format(ml / 1000, ml % 1000 === 0 ? 0 : ml % 100 === 0 ? 1 : 2);
