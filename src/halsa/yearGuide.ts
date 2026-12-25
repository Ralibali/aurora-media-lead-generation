import { addDays, isDay } from "../../supabase/functions/halsa/model.ts";
import type { Rhythm } from "./rhythm";
import { monday } from "./time";

// A suggestion, never a measurement. The owner can replace all three lines.
export const areas = {
  sleep: ["Vila", "Jag vill få landa i lugn och ro efter jobbet", "Lägg undan skärmen en stund när du är hemma", "Stäng av ett ljud som stör"],
  movement: ["Rörelse", "Jag vill hitta rörelse jag tycker om", "Ta en kort promenad på en väg du gillar", "Ta ett par steg utanför dörren"],
  meals: ["Mat & dryck", "Jag vill göra det lätt att äta på olika pass", "Gör i ordning något gott att ta med", "Välj en sak till nästa matlåda"],
  people: ["Relationer", "Jag vill ha mer tid med dem jag tycker om", "Ge någon en stund med hela din uppmärksamhet", "Skicka ett kort hej till någon du gillar"],
  calm: ["Egen tid", "Jag vill ha små pauser som bara är mina", "Ta en kopp av något du gillar i lugn och ro", "Lyssna en stund på ett ljud du gillar"],
  play: ["Glädje", "Jag vill göra mer för att det är roligt", "Ge en hobby tio minuter utan krav", "Ta fram en sak till din hobby"],
  project: ["Projekt", "Jag vill göra plats för en egen idé", "Ge din idé tio minuter med mobilen åt sidan", "Skriv ner nästa lilla steg i en mening"],
  home: ["Vardag", "Jag vill göra det enklare att komma hem", "Gör i ordning en liten plats som du ofta använder", "Lägg en sak där du vill hitta den i morgon"],
} as const;

export type Area = keyof typeof areas;
export const keys = Object.keys(areas) as Area[];
export type Goal = { area: Area; wish: string; step: string; small: string };
export type Action = { area: Area; text: string };
export type Scores = Partial<Record<Area, number>>;
export const paces = [1, 3, 5, 7];
export type Year = {
  goals: Goal[];
  reason: string;
  pace: number;
  focus: Record<string, Action>;
  days: Record<string, Action | null>; // Missing = no entry. Null = chose to rest.
  balance: Record<string, Scores>;
};
export const first = "2027-01-01", last = "2027-12-31";
export const monthKey = (day: string) => day.slice(0, 7);

export function newGoal(area: Area): Goal {
  const [, wish, step, small] = areas[area];
  return { area, wish, step, small };
}

export const months = [
  ["Januari", "Prova i liten skala", "Testa ditt steg en gång när det passar. Hur kändes det?"],
  ["Februari", "Hitta ett tillfälle", "Knyt steget till något du redan gör, som att komma hem."],
  ["Mars", "Gör det enklare", "Prova den lilla varianten och behåll det som känns lättast."],
  ["April", "Byt miljö", "Testa på en annan plats där du trivs."],
  ["Maj", "Ta hjälp", "Berätta för någon vad du vill få mer plats för i vardagen."],
  ["Juni", "Stäm av halvåret", "Välj en sak som har gett dig något. Släpp en som mest tar kraft."],
  ["Juli", "Följ din ledighet", "Testa steget på en ledig dag och låt det få ta den tid det tar."],
  ["Augusti", "Börja om mjukt", "Ta fram det som gör ditt steg lätt att börja med igen."],
  ["September", "Låt passen styra", "Prova den lilla varianten en arbetsdag och den vanliga en ledig dag."],
  ["Oktober", "Skydda din tid", "Ge steget en egen stund genom att välja bort en annan sak."],
  ["November", "Behåll favoriten", "Upprepa den variant du har tyckt bäst om under året."],
  ["December", "Ta med det fina", "Skriv ner ett ögonblick du vill minnas och en sak du vill fortsätta med."],
] as const;

export function monthPlan(year: Year, index: number): Action {
  const saved = year.focus[monthKeyFor(index)];
  if (saved) return saved;
  const goal = year.goals[index % year.goals.length];
  return { area: goal.area, text: [2, 6, 7].includes(index) ? goal.small : goal.step };
}
export const monthKeyFor = (index: number) => `2027-${String(index + 1).padStart(2, "0")}`;

export function revise(previous: Year | null, goals: Goal[], reason: string, pace: number): Year {
  const next = goals.map(g => ({ area: g.area, wish: g.wish.trim(), step: g.step.trim(), small: g.small.trim() }));
  const focus = Object.fromEntries(Object.entries(previous?.focus ?? {}).filter(([, a]) => next.some(g => g.area === a.area)));
  return { goals: next, reason: reason.trim(), pace, days: previous?.days ?? {}, balance: previous?.balance ?? {}, focus };
}

type Context = {
  day: string;
  timing: Pick<Rhythm, "resting" | "afterNight" | "onNight" | "working" | "afterEvening" | "beforeNight" | "early">;
  mood: number | null;
  shortSleep: boolean;
};

// Only use a person's own ratings. Unrated areas have no score.
export function idea(year: Year, scores: Scores) {
  const area = keys.filter(k => scores[k] && scores[k] <= 2).sort((a, b) => scores[a] - scores[b])[0];
  if (!area) return null;
  const goal = year.goals.find(g => g.area === area);
  return { area, text: goal?.small ?? newGoal(area).small };
}

export function dayPlan(year: Year, { day, timing, mood, shortSleep }: Context) {
  const warmup = day < first;
  const week = monday(day);
  const completed = Object.keys(year.days).filter(d => d <= day && d <= last && (warmup || d >= first) && year.days[d]).sort();
  const recent = completed.filter(d => d >= week);
  const previous = completed.filter(d => d < week && d >= addDays(week, -7));
  const smaller = previous.filter(d => year.goals.some(g => g.area === year.days[d].area && g.small === year.days[d].text));
  const review = smaller.length >= 2 ? `Förra veckan valde du det mindre steget ${smaller.length} dagar. Vill du låta det vara ditt vanliga steg ett tag?` :
    previous.length ? `Förra veckan gav du dina mål tid ${previous.length === 1 ? "en dag" : previous.length + " dagar"}. Vilken stund vill du få igen?` : "";
  const month = monthPlan(year, warmup ? 0 : Number(day.slice(5, 7)) - 1);
  // Give each area a turn, even on a one-day week. No missed-day debt.
  const order = year.goals.map(goal => {
    const dates = completed.filter(d => year.days[d]?.area === goal.area);
    return { goal, count: dates.filter(d => d >= week).length, lastDay: dates[dates.length - 1] ?? "" };
  }).sort((a, b) => a.count - b.count || a.lastDay.localeCompare(b.lastDay) ||
    Number(b.goal.area === month.area) - Number(a.goal.area === month.area));

  const pause = timing.afterNight ? "Nu får du landa efter natten. Vi tar nästa steg när du har vaknat." :
    timing.onNight ? "Du jobbar natt. Vi sparar förslaget tills du får en stund för dig själv." :
    timing.resting ? "Du har valt att varva ner. Ditt steg finns kvar senare." : "";
  const gentle = mood !== null && mood <= 2 ? "En tung dag får vara precis så här liten. Det går också fint att vila." :
    shortSleep ? "Sömnloggen visar lite mindre sömn. Vi kan ta den lilla varianten." :
    timing.working ? "Vänta tills du är ledig eller har en lugn paus." :
    timing.afterEvening || timing.beforeNight || timing.early ? "Vi håller det litet så att det ryms runt ditt pass." : "";
  return {
    entry: year.days[day], warmup, ended: day > last, count: completed.length,
    weekCount: recent.length, enough: recent.length >= year.pace,
    pause, gentle, review, options: order.map(({ goal }) => {
      const proposed = goal.area === month.area ? month.text : goal.step;
      const light = proposed === goal.small;
      return { ...goal, step: light ? goal.step : proposed, light };
    }),
  };
}

// A file must belong to this version. Copy just the supported fields, never spread
// imported properties. Free text is rendered as plain text in the app.
export const backup = (year: Year) => JSON.stringify({ format: "halsa-2027-v1", year });
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const areaId = (v: unknown): v is Area => keys.includes(v as Area);
const line = (v: unknown): v is string => typeof v === "string" && !!v.trim() && v.length <= 160;
const action = (v: unknown): v is Action => object(v) && areaId(v.area) && line(v.text);
const allowedDate = (d: string) => d >= "2026-01-01" && d <= last && isDay(d);
export function readYear(raw: unknown): Year | null {
  if (!object(raw) || !Array.isArray(raw.goals) || !raw.goals.length || raw.goals.length > 3 ||
    typeof raw.reason !== "string" || raw.reason.length > 160 || typeof raw.pace !== "number" || !paces.includes(raw.pace) ||
    !object(raw.focus) || !object(raw.days) || !object(raw.balance)) return null;
  const goals: Goal[] = [];
  for (const g of raw.goals) {
    if (!object(g) || !areaId(g.area) || goals.some(x => x.area === g.area) ||
      !line(g.wish) || !line(g.step) || !line(g.small)) return null;
    goals.push({ area: g.area, wish: g.wish, step: g.step, small: g.small });
  }
  const plan = revise(null, goals, raw.reason, raw.pace);
  for (const [key, a] of Object.entries(raw.focus)) {
    if (!key.startsWith("2027-") || !allowedDate(key + "-01") || !action(a) || !goals.some(g => g.area === a.area)) return null;
    plan.focus[key] = { area: a.area, text: a.text };
  }
  for (const [key, a] of Object.entries(raw.days)) {
    if (!allowedDate(key) || (a !== null && !action(a))) return null;
    plan.days[key] = action(a) ? { area: a.area, text: a.text } : null;
  }
  for (const [key, scores] of Object.entries(raw.balance)) {
    if (!allowedDate(key + "-01") || !object(scores)) return null;
    const valid: Scores = {};
    for (const [area, score] of Object.entries(scores)) {
      if (!areaId(area) || typeof score !== "number" || !Number.isInteger(score) || score < 1 || score > 5) return null;
      valid[area] = score;
    }
    plan.balance[key] = valid;
  }
  return plan;
}

export function restoreYear(text: string): Year | null {
  try {
    const file = JSON.parse(text);
    return file?.format === "halsa-2027-v1" ? readYear(file.year) : null;
  } catch { return null; }
}
