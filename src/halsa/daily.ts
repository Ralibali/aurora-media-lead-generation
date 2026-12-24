// Local guidance. The diary and wearable measurements never have to leave the device for this.
import { addDays, format, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { rhythm, type Override } from "./rhythm";
import { type WorkDay } from "./roster";
import { dayOf, duration, litres, shortDate, timeOf } from "./time";

export const sources = {
  shift: ["Prevent · Skiftarbete och nattarbete", "https://www.prevent.se/jobba-med-arbetsmiljo/osa/skiftarbete-och-nattarbete/"],
  sleep: ["1177 · Sömn", "https://www.1177.se/liv--halsa/stresshantering-och-somn/somnen-ar-viktig-for-din-halsa/"],
  caffeine: ["1177 · Sömnsvårigheter", "https://www.1177.se/Varmland/liv--halsa/stresshantering-och-somn/somnsvarigheter/"],
  water: ["1177 · Vätska", "https://www.1177.se/sjukdomar--besvar/mage-och-tarm/magsjuka-och-krakningar/uttorkning/"],
  sweet: ["Livsmedelsverket · Söta drycker", "https://www.livsmedelsverket.se/matvanor-halsa--miljo/kostrad/kostrad-vuxna/lask-sotsaker-och-snacks/lask-godis-och-snacks---lattlast/"],
  green: ["Livsmedelsverket · Grönsaker, frukt och bär", "https://www.livsmedelsverket.se/matvanor-halsa--miljo/kostrad/kostrad-vuxna/gronsaker-frukt-och-bar/"],
  plate: ["Livsmedelsverket · Tallriksmodellen", "https://www.livsmedelsverket.se/matvanor-halsa--miljo/kostrad/tallriksmodellen/"],
  move: ["Folkhälsomyndigheten · Rörelse", "https://www.folkhalsomyndigheten.se/vara-amnesomraden/fysisk-aktivitet-och-stillasittande/om-fysisk-aktivitet-och-stillasittande/riktlinjer-och-rekommendationer-for-fysisk-aktivitet-och-stillasittande/"],
  pause: ["1177 · Återhämtning", "https://www.1177.se/Stockholm/liv--halsa/stresshantering-och-somn/vad-kan-jag-gora-for-att-minska-stress/"],
  watch: ["Apple · Dina hälsodata", "https://support.apple.com/sv-se/108779"],
  vitals: ["Apple · Vitalparametrar", "https://support.apple.com/sv-se/guide/watch/apd15aa7ed96"],
  heart: ["Apple · Hälsofunktioner på Apple Watch", "https://support.apple.com/sv-se/guide/watch/apd7941a2f19"],
  low: ["1177 · Att må dåligt", "https://www.1177.se/liv--halsa/psykisk-halsa/att-ma-daligt/"],
  shiftSleep: ["Stockholms universitet · Sömn och skiftarbete", "https://www.su.se/enheter/skiftarbetaren---forskningsprojekt/om-projektet/somn-och-trotthet"],
  schedule: ["Stockholms universitet · Schemats betydelse", "https://www.su.se/enheter/skiftarbetaren---forskningsprojekt/om-projektet/schemats-betydelse"],
  daylight: ["Stockholms universitet · Dygnsrytm och dagsljus", "https://www.su.se/enheter/skiftarbetaren---forskningsprojekt/om-projektet/dygnsrytmer-och-dagsljus"],
  firstNight: ["BMJ · Sömn inför nattpass (engelska)", "https://www.bmj.com/content/360/bmj.j5637"],
  nights: ["NIOSH · Sömn efter nattpass (engelska)", "https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod9/05.html"],
  nap: ["NIOSH · Så länge ska du vila (engelska)", "https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod7/05.html"],
  drowsy: ["NIOSH · När du är för trött (engelska)", "https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod2/23.html"],
  lastNight: ["The Sleep Charity · Skiftarbete (engelska)", "https://thesleepcharity.org.uk/information-support/adults/shift-work/"],
  coffee: ["Koffein sex timmar före sömnen, Drake m.fl. 2013 (engelska)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC3805807"],
} as const;
export type SourceKey = keyof typeof sources;
export type Topic = "sleep" | "water" | "meal" | "move" | "mood" | "watch";
export type Advice = { topic: Topic; title: string; why: string; tip: string; source: keyof typeof sources };
export const topics: Record<Topic, string> = { sleep: "Sömn", water: "Dryck", meal: "Mat", move: "Rörelse", mood: "Paus", watch: "Klockan" };
export type Routine = { wake: string; drinkTips: boolean; useClock?: boolean };
export const defaults: Routine = { wake: "07:00", drinkTips: true };

export const contact = (state: State, now: Date) => {
  const { connected, last } = state.apple;
  if (!connected) return "Koppla iPhone och Apple Watch";
  if (!last || !Number.isFinite(Date.parse(last))) return "Väntar på första kontakten";
  const day = dayOf(new Date(last));
  return `Kontakt ${day === dayOf(now) ? "idag" : shortDate(day)} kl. ${timeOf(last)}`;
};
const recentMedian = (totals: Totals[], day: string, value: (t: Totals) => number) => {
  const prior = totals.filter(t => t.day >= addDays(day, -7) && t.day < day).map(value).filter(n => n > 0).sort((a, b) => a - b);
  const mid = Math.floor(prior.length / 2);
  return { count: prior.length, median: prior.length >= 3 ? Math.round((prior[mid] + prior[prior.length - mid - 1]) / 2) : null };
};
export const sleepMedian = (totals: Totals[], day: string) => recentMedian(totals, day, t => t.sleep);
const rotate = (day: string, choices: string[]) => choices[Math.floor(Date.parse(day) / 86400000) % choices.length];
export function dayGuide(state: State, total: Totals, plan: Plan, now: Date, options: Routine = defaults, work?: WorkDay, override?: Override | null) {
  const { entries, day, dayRow, totals } = state;
  const { count, median } = sleepMedian(totals, day);
  const diff = median === null ? 0 : total.sleep - median;
  const yesterday = totals.find(t => t.day === addDays(day, -1));
  const timing = rhythm(now, work, entries, override, (options.useClock ?? !work) ? options.wake : undefined);
  const { onNight, afterNight, resting, beforeNight, working, afterEvening, early, lateShift, awake, morning, evening, greeting } = timing;
  const windDown = resting || afterEvening;
  const flexible = working || windDown || beforeNight || timing.pending;
  const imported = entries.find(e => e.kind === "drink" && e.source === "apple")?.body.ml;
  const drinks = entries.filter(e => e.kind === "drink" && e.source !== "apple");
  const sweet = drinks.some(({ body }) => /läsk|cola|saft|pepsi|energidryck/i.test(body.title ?? "") && !/sockerfri|light|zero|max\b|utan socker/i.test(body.title ?? "") && (body.kcal ?? 0) > 0);
  const alcohol = drinks.some(d => d.body.alcohol);
  const coffee = drinks.some(({ body }) => /kaffe|latte|cappuccino|espresso|energidryck|cola/i.test(body.title ?? "") && !/koffeinfri/i.test(body.title ?? ""));
  const last = drinks.filter(e => !e.body.alcohol).map(e => e.at).sort().at(-1);
  const gap = last ? (now.getTime() - Date.parse(last)) / 60000 : null;
  const dayMinutes = Math.max(720, 1440 - plan.sleep);
  const late = windDown || (!flexible && awake !== null && awake >= dayMinutes - 180);
  const afterMovement = Math.max(total.workout, dayRow?.exercise_min ?? 0) >= 30;
  const behind = options.drinkTips && !flexible && !late && awake !== null && awake >= 150 && awake <= now.getHours() * 60 + now.getMinutes()
    && (gap === null || gap >= 120) && total.fluid < plan.fluid * Math.min(.75, awake / dayMinutes);
  const enough = total.fluid >= plan.fluid;
  const lowMood = total.mood !== null && total.mood <= 2;
  const short = total.sleep > 0 && (diff <= -45 || total.sleep + 60 <= plan.sleep);
  const meals = entries.filter(e => e.kind === "food");
  const veg = meals.some(e => /grönsak|morot|broccoli|tomat|paprika|sallad|banan|äpple|päron|bär|apelsin/i.test([e.body.title, ...e.body.items?.map(i => i.name) ?? []].join(" ")));
  const pulse = recentMedian(totals, day, t => t.resting ?? 0);
  const measures = [
    dayRow?.resting_hr != null && `Vilopuls ${format(dayRow.resting_hr)} slag/min`,
    pulse.median !== null && `Median för vilopuls ${pulse.median} slag/min under ${pulse.count} tidigare dagar`,
    dayRow?.exercise_min != null && `Träningstid ${format(dayRow.exercise_min)} min`,
    dayRow?.km != null && `Gång och löpning ${format(dayRow.km, 1)} km`,
    dayRow?.active_kcal != null && `Aktiv energi ${format(dayRow.active_kcal)} kcal`,
  ].filter(Boolean);
  const sleep: Advice = {
    topic: "sleep", title: windDown ? "Tid att varva ner" : onNight ? "Vila efter nattpasset" :
      beforeNight && !morning ? "Inför nattpasset" : !total.sleep ? "Sömn saknas ännu" : morning && median !== null
      ? diff === 0 ? "Lika lång sömn som vanligt" : `${duration(Math.abs(diff))} ${diff > 0 ? "mer" : "mindre"} sömn än vanligt`
      : short ? "Ge dig tid att vakna" : "Din sömn i dag",
    why: !total.sleep ? state.apple.connected ? "Dagens sömn har inte kommit in. Ett saknat värde betyder inte att du sovit noll timmar." : "Ingen sömn är loggad i dag."
      : `${duration(total.sleep)} registrerat. ${median !== null ? `${diff === 0 ? "Lika långt som" : `${duration(Math.abs(diff))} ${diff > 0 ? "längre" : "kortare"} än`} din median på ${duration(median)} över ${count} dagar med sömn.` : `Ditt sömnmål är ${duration(plan.sleep)}. En jämförelse visas efter tre tidigare nätter på en vecka.`}`,
    tip: afterNight ? "Om du vill sova när du kommer hem kan det vara skönt att göra rummet mörkt och tyst."
      : windDown ? "Om du är hungrig kan något enkelt att äta och en lugn stund vara en skön avslutning."
      : onNight ? "Om du vill sova efter jobbet kan du välja något koffeinfritt på den sista rasten."
      : beforeNight && !morning ? "Om du känner dig trött kan du prova att vila en stund innan du börjar. Välj det som passar dig i dag."
      : working ? "När det passar på jobbet, ge dig gärna en lugn stund på rasten."
      : !total.sleep && state.apple.connected ? "Lås upp telefonen, kör exporten och uppdatera här. Kontrollera sömnbehörigheten om värdet fortfarande saknas."
      : evening ? "Ge dig en stund att varva ner med dämpat ljus när du ska sova." : short ? "Ta en lugn start och känn efter hur pigg du är. En enskild mätning säger lite om din återhämtning." : "Kom gärna ut en stund i dagsljus om det passar din dygnsrytm.",
    source: onNight ? "caffeine" : windDown || working || (beforeNight && !morning) ? "shift" : !total.sleep && state.apple.connected ? "watch" : "sleep",
  };
  const waterOnly = drinks.reduce((sum, e) => sum + (!e.body.alcohol && /^(?:vatten|kranvatten|bubbelvatten|mineralvatten|kolsyrat vatten)\b/i.test(e.body.title ?? "") ? e.body.ml ?? 0 : 0), 0);
  const split = imported ? ` Apple Hälsa visar ${litres(imported)} l vatten. Den högsta av de två dagssummorna används för att undvika dubbelräkning.`
    : waterOnly && waterOnly < total.fluid ? ` Varav ${litres(waterOnly)} l vatten och ${litres(total.fluid - waterOnly)} l annan alkoholfri dryck.` : "";
  const water: Advice = {
    topic: "water", title: !options.drinkTips ? "Dagens dryck" : enough ? "Vätskemålet är nått" : alcohol || sweet ? "Välj vatten nästa gång" : late && coffee ? "Snart dags att varva ner" : afterMovement ? "Efter rörelse" : behind ? "Dags för en dryckespaus?" : "Dryck under dagen",
    why: total.fluid ? `${litres(total.fluid)} av ${litres(plan.fluid)} liter loggat${last ? `, senast loggat här kl. ${timeOf(last)}` : ""}.${split}` : "Ingen alkoholfri dryck är loggad i dag. Du kan ha druckit mer än vad som syns.",
    tip: !options.drinkTips ? "Du har stängt av dryckesråd. Följ eventuella råd från vården."
      : enough ? "Du behöver inte dricka extra för appens skull. Låt törsten vägleda dig."
      : alcohol ? "Alkohol ingår inte i vätskemålet. Välj gärna ett alkoholfritt alternativ till nästa måltid."
      : sweet ? "Du har loggat en söt dryck. Prova vatten eller bubbelvatten till nästa mål."
      : late && coffee ? "Om koffein påverkar din sömn kan du byta till koffeinfritt inför läggdags."
      : late ? "Du behöver inte dricka ikapp dagsmålet före läggdags."
      : afterMovement ? "Om du svettats mycket kan du behöva mer vätska än vanligt. Ha vatten nära och drick efter törst."
      : behind ? "Stäm av hur törstig du är. Om det passar, ta ett glas vatten. Har du redan druckit kan du logga det."
      : "Ha vatten till hands vid nästa måltid. Ett mål i appen är en uppskattning.",
    source: late && coffee && !sweet && !alcohol && !enough ? "caffeine" : sweet ? "sweet" : "water",
  };
  const meal: Advice = {
    topic: "meal", title: onNight ? "Mat på nattpasset" : early ? "En tidig start" : lateShift ? "På kvällspasset" :
      morning && !total.logged ? "Ett enkelt första mål" : !veg && total.logged ? "Lägg till något grönt" : "Idé till nästa mål",
    why: total.logged ? `${meals.length} ${meals.length === 1 ? "matrad" : "matrader"}, ${format(total.protein)} g protein och ${format(total.fiber)} g fiber loggat hittills.${!veg ? " Jag ser ingen tydlig frukt eller grönsak i namnen. Det kan finnas i rätten." : ""}` : "Ingen mat registrerad ännu. Här är ett förslag om du är hungrig.",
    tip: onNight ? "Om du blir hungrig på rasten kan du testa något enkelt, som en smörgås eller en liten skål soppa."
      : early ? "Ingen aptit så tidigt? Du kan ta med frukosten och äta när det passar på en rast."
      : lateShift ? "Om du brukar komma hem hungrig, fundera på något enkelt du kan äta innan du varvar ner."
      : morning ? rotate(day, ["Havregrynsgröt med blåbär, mjölk och ett ägg vid sidan.", "Naturell yoghurt med müsli, banan och bär.", "Prova en grov smörgås med ägg och tomat, och en frukt till."])
      : !veg && total.logged ? rotate(day, ["Lägg en näve fryst broccoli i pastavattnet mot slutet.", "Riv en morot och lägg till på tallriken.", "Prova ett äpple eller lite bär till mellanmålet."])
      : rotate(day, ["Lax med potatis och broccoli går bra att göra som matlåda.", "Prova en gryta med röda linser, tomat och ris.", "Fyll ett fullkornsbröd med kyckling eller bönor, sallad och paprika."]),
    source: onNight || early || lateShift ? "shift" : !veg && total.logged ? "green" : "plate",
  };
  const move: Advice = {
    topic: "move", title: afterMovement ? "Dagens rörelse" : "En kort rörelsepaus",
    why: [total.steps ? `${format(total.steps)} steg i dag.` : "Inga steg syns än.", yesterday?.steps ? `Igår registrerades ${format(yesterday.steps)} steg.` : "", total.workout ? `${duration(total.workout)} i loggade pass.` : ""].filter(Boolean).join(" "),
    tip: short || lowMood || late || afterMovement ? "Känn efter vad som passar nu. Vila eller en lugn stund utomhus kan räcka." : "Har du suttit länge? Res dig en stund eller ta en kort promenad när du får möjlighet.",
    source: "move",
  };
  const mood: Advice = {
    topic: "mood", title: lowMood ? "Gör det lite lättare i dag" : "En paus för dig",
    why: total.mood !== null ? `Du har skattat ditt mående till ${total.mood} av 5 i dag.` : "Du kan markera hur du mår direkt under hälsningen.",
    tip: lowMood ? "Under En stund för mig kan du få lite pepp, landa i din egen takt eller hitta ord för att be om sällskap." : "Fundera på vilken paus du vill få in i dag. Lägg gärna undan skärmen en stund och sänk axlarna.",
    source: "pause",
  };
  const watch: Advice = {
    topic: "watch", title: "Från din iPhone och klocka",
    why: measures.length ? measures.join(" · ") : "Inga värden för vilopuls, aktivitet eller sträcka har kommit in för i dag.",
    tip: "Titta på utvecklingen över tid. Enstaka mätvärden kan inte avgöra om du är frisk eller hur hårt du bör träna.",
    source: "watch",
  };
  const cards = { sleep, water, meal, move, mood, watch };
  const primary = lowMood ? mood : windDown || onNight || (beforeNight && !morning) ? sleep :
    early || lateShift ? meal : options.drinkTips && !enough && (sweet || alcohol || (late && coffee)) ? water :
    morning && (total.sleep || state.apple.connected) ? sleep : behind ? water : late ? sleep : morning || !total.logged ? meal : afterMovement ? move : !veg ? meal : move;
  return { greeting, primary, cards, measures, median, morning, behind, timing };
}

// The answer comes from a known topic and the user's actual measurements.
export function matchTopic(text: string): Topic | "schedule" | "support" | null {
  const q = text.toLowerCase();
  if (/läkemedel|medicin|sjuk|symtom|symptom|diagnos|smärta|feber|ont i|farlig|svim|hjärtklapp|akut|självmord|skada|ångest/.test(q)) return null;
  if (/schema|när jobbar|hur jobbar|jobbar jag|arbetspass|jobbpass|nattpass|kvällspass|dagpass|är jag ledig/.test(q)) return "schedule";
  if (/pepp|behöver stöd|behöver prata|tung dag|tungt|ledsen|känner mig ensam/.test(q)) return "support";
  if (/drick|vätska|druckit|kaffe|vatten|dryck|törst/.test(q)) return "water";
  if (/sömn|sov|somna|natt|pigg|trött/.test(q)) return "sleep";
  if (/klocka|apple|puls|vilopuls|sträcka|synk/.test(q)) return "watch";
  if (/steg|rör|promen|pass|träna|träning/.test(q)) return "move";
  if (/mat|måltid|ät|protein|fiber|frukost|middag|mellanmål|lunch|hungrig/.test(q)) return "meal";
  if (/paus|mår|humör|mående|stress|vila/.test(q)) return "mood";
  return null;
}
