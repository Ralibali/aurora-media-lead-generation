// What in the log is worth a second look. It compares the owner with himself, says what it has seen and what
// can be done now. It never names an illness, and it stays quiet until there is enough to go on.
import { addDays, advise, daysBetween, format, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import type { SourceKey } from "./daily";
import type { Slot } from "./roster";
import { gapText, nextShortGap, nightsInRow } from "./sleepPlan";
import { duration, longDate, weekday } from "./time";
import { usual } from "./vitals";

export const LEVELS = { 1: "Bra att veta", 2: "Ta det lugnt", 3: "Kolla upp" } as const;
export interface Signal {
  id: string;
  level: keyof typeof LEVELS;
  title: string;
  /** The facts from the log. */
  seen: string[];
  /** Ordinary reasons, never a diagnosis. */
  why?: string;
  act: string;
  /** When to turn to someone else. */
  care?: string;
  source: SourceKey;
}

const COMMON = "Det kan bero på kort sömn, alkohol, hård träning, stress, värme eller en infektion på väg.";
const URGENT = "Ring 1177 om du har feber eller känner dig sjuk och orolig. Ring 112 vid bröstsmärta, svår andnöd eller om du svimmar.";
const times = (count: number) => count === 1 ? "en gång" : `${format(count)} gånger`;

/** Readings that lie clearly outside the owner's own last four weeks. */
export function strain(totals: Totals[], total: Totals): string[] {
  const { day, vitals, resting } = total;
  const pulse = usual(totals, day, t => t.resting), hrv = usual(totals, day, t => t.vitals?.hrv);
  const breaths = usual(totals, day, t => t.vitals?.breaths), wrist = usual(totals, day, t => t.vitals?.wrist);
  return [
    pulse && resting && resting >= pulse.middle + 6 && `Vilopulsen är ${format(resting)}. Vanligt för dig är ${format(pulse.middle)}.`,
    hrv && vitals?.hrv && vitals.hrv <= hrv.middle * 0.7 && `HRV är ${format(vitals.hrv)} ms. Vanligt för dig är ${format(hrv.middle)}.`,
    breaths && vitals?.breaths && vitals.breaths >= breaths.middle + 2 && `Du andades ${format(vitals.breaths, 1)} gånger i minuten i sömnen. Vanligt för dig är ${format(breaths.middle, 1)}.`,
    wrist && vitals?.wrist && vitals.wrist >= wrist.middle + 0.8 && `Handleden var ${format(vitals.wrist - wrist.middle, 1)} grader varmare än vanligt i sömnen.`,
  ].filter((line): line is string => !!line);
}

export function signals({ state, total, plan, rows, now }: { state: State; total: Totals; plan: Plan; rows: Slot[]; now: Date }): Signal[] {
  const { totals, day } = state, found: Signal[] = [];
  const history = [...totals.filter(t => t.day < day), total], week = history.filter(t => t.day > addDays(day, -7));
  const yesterday = totals.find(t => t.day === addDays(day, -1));

  const alerts = (["highPulse", "lowPulse", "irregular"] as const).flatMap(key => {
    const count = (total.vitals?.[key] ?? 0) + (yesterday?.vitals?.[key] ?? 0);
    return count ? [`${{ highPulse: "Hög puls i vila", lowPulse: "Låg puls", irregular: "Oregelbunden rytm" }[key]}, ${times(count)} sedan i går.`] : [];
  });
  if (alerts.length) found.push({
    id: "alert", level: 3, title: "Klockan har varnat om ditt hjärta", seen: alerts,
    act: "Öppna Hälsa på din iPhone, välj Hjärta och se när det hände. Spara det du ser så att du kan visa det.",
    care: "Kontakta vårdcentralen eller 1177 och berätta om varningen. Ring 112 vid bröstsmärta, svår andnöd eller om du svimmar.", source: "heart",
  });

  const today = strain(totals, total);
  if (today.length > 1) found.push({
    id: "strain", level: 2, title: "Kroppen jobbar hårdare än vanligt", seen: today, why: COMMON,
    act: "Ta det lugnare i dag. Hoppa över hård träning, drick när du är törstig och lägg dig tidigare om du kan.", care: URGENT, source: "vitals",
  });
  else if (today.length && yesterday && strain(totals, yesterday).length) found.push({
    id: "strain", level: 1, title: "Ett värde avviker för andra dagen", seen: today, why: COMMON,
    act: "Känn efter hur du mår och välj ett lugnare tempo om du är trött.", care: URGENT, source: "vitals",
  });

  const oxygen = total.vitals?.oxygen;
  if (oxygen && oxygen < 91) found.push({
    id: "oxygen", level: 2, title: "Låg syrenivå enligt klockan", seen: [`Snittet i dag är ${format(oxygen)} procent.`],
    why: "Kalla händer eller en klocka som sitter löst kan ge för låga värden.",
    act: "Sitt still, värm handen, dra åt klockan ett steg och mät igen.", care: "Ring 1177 om värdet är fortsatt lågt. Ring 112 om du har svårt att andas i vila.", source: "vitals",
  });

  const nights = week.filter(t => t.sleep > 0), few = nights.filter(t => t.sleep < 360);
  if (few.length >= 3) {
    const mean = nights.reduce((sum, t) => sum + t.sleep, 0) / nights.length;
    found.push({
      id: "sleep", level: 2, title: "Kort sömn flera dagar i veckan", seen: [`Under sex timmar ${few.length} av ${nights.length} dagar med sömn. I snitt ${duration(mean)}, och målet är ${duration(plan.sleep)}.`],
      act: "Skydda nästa sömn. Säg nej till något som kan vänta och lägg dig en timme tidigare.",
      care: "Har du svårt att sova nästan varje dag, prata med vårdcentralen.", source: "shiftSleep",
    });
  } else if (total.sleep > 0 && total.sleep < 300) found.push({
    id: "short-sleep", level: 2, title: `Bara ${duration(total.sleep)} sömn`, seen: [`Målet är ${duration(plan.sleep)}.`],
    act: "Vila 20 minuter när du kan. Kör inte om du kämpar mot sömnen. Hinner du inte vila, låt någon annan köra.", source: "drowsy",
  });

  const heavy = week.filter(t => t.mood !== null && t.mood <= 2);
  if (heavy.length >= 3) found.push({
    id: "mood", level: 2, title: "Flera tunga dagar", seen: [`Du har markerat Tungt eller Segt ${heavy.length} av de senaste sju dagarna.`],
    act: "Berätta för någon du litar på hur du har det. Under En stund för mig finns ord att låna.",
    care: "Vårdcentralen kan hjälpa dig, också innan det blir värre. Har du tankar på att ta ditt liv, ring 112. Självmordslinjen svarar på 90101 dygnet runt.", source: "low",
  });

  // The phone counts steps on its own. These come from the watch alone.
  const worn = history.filter(t => t.active || t.resting || t.vitals?.hrv || t.vitals?.pulse).at(-1)?.day, silent = worn ? daysBetween(worn, day) : 0;
  if (state.apple.connected && silent >= 2 && silent <= 7) found.push({
    id: "watch", level: 1, title: `Klockan har varit tyst i ${["två", "tre", "fyra", "fem", "sex", "sju"][silent - 2]} dagar`, seen: [`De senaste värdena kom ${weekday(worn!).toLowerCase()} ${longDate(worn!)}.`],
    act: "Ladda den och ha den på dig när du sover, så kommer sömn, vilopuls och HRV tillbaka.", source: "watch",
  });

  const gap = nextShortGap(rows, now);
  if (gap) found.push({
    id: `gap-${gap.second.day}`, level: 1, title: `${duration(gap.minutes)} mellan två pass`, seen: [gapText(gap)],
    why: "Med mindre än elva timmar emellan blir sömnen ofta bara fyra till sex timmar.",
    act: "Lägg fram kläder och mat före det första passet och gå raka vägen till sängen efteråt.", source: "shiftSleep",
  });
  const inRow = nightsInRow(rows, now);
  if (inRow > 3) found.push({
    id: "nights", level: 1, title: `${inRow} nattpass i följd`, seen: ["Forskarna på Stockholms universitet råder till högst tre."],
    act: "Kan du byta bort ett av dem? Annars, håll dagarna emellan fria från annat.", source: "schedule",
  });

  const pace = state.profile && advise(state.profile, plan, state.weights, totals, day);
  if (pace?.kcal && pace.kcal > plan.kcal) found.push({ id: "pace", level: 2, title: "Vikten går ner fort", seen: [], act: `${pace.text} Under Resan kan du höja dagsmålet.`, source: "plate" });

  return found.sort((a, b) => b.level - a.level);
}
