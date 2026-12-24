// Compares a day with what is usual for the owner. Medians, so that one odd day changes nothing.
import type { VitalKey } from "../../supabase/functions/halsa/measures.ts";
import { addDays, format, type State, type Totals } from "../../supabase/functions/halsa/model.ts";

export interface Usual { middle: number; days: number }
/** The watch's own overview needs a week of nights as well. */
export const LEAST_DAYS = 7;
export function usual(totals: Totals[], day: string, read: (total: Totals) => number | null | undefined, least = LEAST_DAYS): Usual | null {
  const values = totals.filter(total => total.day < day && total.day >= addDays(day, -28)).map(read)
    .filter((value): value is number => typeof value === "number" && value > 0).sort((a, b) => a - b);
  if (values.length < least) return null;
  const half = values.length / 2;
  return { middle: (values[Math.ceil(half) - 1] + values[Math.floor(half)]) / 2, days: values.length };
}

export type BodyKey = "resting" | Extract<VitalKey, "hrv" | "breaths" | "wrist" | "oxygen" | "walkPulse" | "daylight" | "fitness">;
interface Shown {
  key: BodyKey; label: string; unit: string; decimals: number;
  /** A smaller difference than this is ordinary variation. */
  step: (middle: number) => number;
}
/** The measurements that say most about rest and strain. The first six have a place on Idag. */
export const BODY: Shown[] = [
  { key: "resting", label: "Vilopuls", unit: "slag/min", decimals: 0, step: () => 3 },
  { key: "hrv", label: "HRV", unit: "ms", decimals: 0, step: middle => middle * 0.15 },
  { key: "breaths", label: "Andning", unit: "/min", decimals: 1, step: () => 1 },
  { key: "wrist", label: "Handled", unit: "°C", decimals: 1, step: () => 0.5 },
  { key: "oxygen", label: "Syrenivå", unit: "%", decimals: 0, step: () => 2 },
  { key: "daylight", label: "Dagsljus", unit: "min", decimals: 0, step: middle => Math.max(15, middle * 0.3) },
  { key: "walkPulse", label: "Puls vid gång", unit: "slag/min", decimals: 0, step: () => 6 },
  { key: "fitness", label: "Kondition", unit: "VO₂ max", decimals: 1, step: () => 1.5 },
];
export const readBody = (total: Totals, key: BodyKey) => key === "resting" ? total.resting : total.vitals?.[key];

export interface BodyValue { key: BodyKey; label: string; value: string; unit: string; compare: string; apart: -1 | 0 | 1 }
export function bodyToday(state: State, total: Totals): BodyValue[] {
  return BODY.slice(0, 6).flatMap(({ key, label, unit, decimals, step }) => {
    const value = readBody(total, key);
    if (value == null) return [];
    const known = usual(state.totals, state.day, day => readBody(day, key)), away = known ? value - known.middle : 0;
    const apart = known && Math.abs(away) >= step(known.middle) ? away > 0 ? 1 : -1 : 0;
    const compare = !known ? "Jämförs efter en vecka" : apart ? `${format(Math.abs(away), decimals)} ${away > 0 ? "över" : "under"} det vanliga` : "Som vanligt";
    return [{ key, label, value: format(value, decimals), unit, compare, apart }];
  });
}
