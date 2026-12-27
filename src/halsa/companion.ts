// No external calls. Only today's check-in can say how the owner feels now.
import { addDays, type Totals } from "../../supabase/functions/halsa/model.ts";
import { isNight, type WorkDay } from "./roster";
import { rhythm, type Rhythm } from "./rhythm";
import { timeOf } from "./time";

export const steps = {
  memory: "Ge en fin minnesbild en liten stund.",
  help: "Be någon om hjälp med en konkret sak.",
  next: "Välja bara nästa sak att göra, om jag orkar.",
  wait: "Låta en sak vänta till en annan dag.",
  rest: "Vila en stund utan att behöva göra något mer.",
  talk: "Höra av mig till någon jag känner mig trygg med.",
  song: "Lyssna klart på en låt jag tycker om.",
  sit: "Sitta ner en stund när jag får möjlighet.",
  walk: "Ta en kort sväng utomhus om det känns skönt.",
  meal: "Göra nästa måltid enkel med det som finns hemma.",
  pack: "Lägga fram det jag behöver inför jobbet.",
  snack: "Ta med något gott att äta på rasten.",
  break: "Ta en stund för mig själv vid nästa möjliga paus.",
  home: "Ge mig själv några minuter att landa när jag kommer hem.",
  later: "Skriva ner en sak som jag vill ta hand om senare.",
  kind: "Säga något till mig själv som jag skulle säga till en vän.",
  good: "Stanna upp vid något fint från dagen.",
  share: "Dela en liten ljuspunkt med någon jag tycker om.",
  screen: "Lägga undan mobilen en liten stund.",
};
export type SmallStep = keyof typeof steps;
// Only the selected step can be kept for today. These optional feelings stay in the open dialog.
export const feelings: { name: string; words: string; ideas: SmallStep[] }[] = [
  { name: "Stress", words: "Det är mycket just nu. Om du kunde släppa en enda sak i dag, vilken skulle du välja?", ideas: ["wait", "help", "sit", "next"] },
  { name: "Saknad", words: "Det får göra ont att sakna någon. Kanske finns det en låt, en bild eller ett minne du vill stanna vid. Du får låta det vara också.", ideas: ["memory", "talk", "song", "rest"] },
  { name: "Oro", words: "Du behöver inte reda ut alla tankar på en gång. Finns det någon du skulle vilja dela en av dem med?", ideas: ["talk", "later", "sit", "kind"] },
  { name: "Trötthet", words: "Du får göra det enkelt för dig. Vad skulle du själv säga till en vän som var lika trött?", ideas: ["rest", "meal", "help", "wait"] },
  { name: "Ensamhet", words: "Det är mänskligt att längta efter sällskap. Ett litet hej får räcka som början. Du kan låna några ord under Prata med någon.", ideas: ["talk", "share", "kind", "walk"] },
];
/** Words that must be met with help, never with a plan or a sum. Read on the phone. */
export const needsHelp = (text: string) =>
  /självmord|suicid|ta(?:r|git)? (?:livet av mig|mitt (?:eget )?liv(?! (?:på|i egna|tillbaka|till)))|(?:vill|orkar) (?:inte|ej) (?:leva|finnas)(?! (?:så|på|med|i|som|utan))|vill (?:bara )?dö(?![a-zåäö])|vore död|(?:skada|skära|skar|skadar) mig själv/i.test(text);
export type Choice = { day: string; step: SmallStep; done: boolean };
export function todaysChoice(saved: Choice | null, day: string) {
  return saved?.day === day && Object.prototype.hasOwnProperty.call(steps, saved.step) && typeof saved.done === "boolean" ? saved : null;
}

type Signals = {
  now: Date; work: WorkDay; timing?: Rhythm; morning: boolean; median: number | null;
  today: Pick<Totals, "mood" | "sleep">; history: Pick<Totals, "day" | "mood">[];
};

export function encouragement({ now, work, timing, morning, median, today, history }: Signals) {
  const { day } = work;
  const { onNight, afterNight, mode, working: active, pending, evening } = timing ?? rhythm(now, work, []);
  const justEnded = !mode && !morning && work.justEnded;
  const next = mode || pending ? null : work.next;
  const off = !mode && work.off;
  const low = today.mood !== null && today.mood <= 2;
  const good = today.mood !== null && today.mood >= 4;
  const shorter = today.sleep > 0 && median !== null && today.sleep <= median - 45;
  const recent = new Set(history.filter(d => d.day < day && d.day >= addDays(day, -6) &&
    d.mood !== null && d.mood <= 2).map(d => d.day));
  const repeated = today.mood === 1 && recent.size >= 2;
  const seed = Math.floor(Date.parse(day) / 86400000);
  const choose = (lines: string[]) => lines[seed % lines.length];
  const advice = (lines: string[], suggestions: SmallStep[]) => {
    const start = seed % suggestions.length;
    return { words: choose(lines), low, repeated, suggestions: [...new Set([
      ...suggestions.slice(start), ...suggestions.slice(0, start), "talk" as const, "kind" as const, "song" as const,
    ])] };
  };
  if (low) {
    if (today.mood === 2) return advice([
      "Lite segt just nu. Då får du göra det enkelt för dig och ta en sak i taget.",
      "Alla stunder behöver inte gå i samma tempo. Vad skulle vara skönt att få en liten paus från?",
      "Du behöver inte vara på topp för att göra något fint för dig själv.",
    ], active ? ["break", "sit", "home"] : ["sit", "rest", "wait"]);
    if (repeated) return advice([
      "Du har haft flera tunga dagar. Du förtjänar att någon lyssnar, även om du inte vet hur du ska börja.",
      "Det har varit tungt flera dagar. Det räcker att säga till någon att du skulle behöva lite sällskap.",
    ], ["talk", "rest", "kind"]);
    if (afterNight || justEnded && !active) return advice([
      "Nu är passet slut. Det är okej att bara landa en stund. Du behöver inte ta tag i allt hemma direkt.",
      "Ett tungt mående efter jobbet får ta plats. Låt det som kan vänta få vänta.",
    ], ["rest", "home", "talk"]);
    if (active) return advice([
      "Det kan vara tungt även när du är på jobbet. Om det går, berätta för någon du litar på hur du har det.",
      "Du får också be om avlastning. Ta en sak i taget och ge dig en stund när det går.",
    ], ["talk", "break", "sit"]);
    return advice([
      "Det är tungt just nu. Du behöver inte lösa hela dagen. Vi tar en liten bit i taget.",
      "Tack för att du satte ord på det. Du får ha en sådan här dag och ändå vara precis lika mycket värd.",
      "Det räcker att ta hand om den här stunden. Finns det något du kan låta vänta?",
      "Du får säga att du har det jobbigt, även om du brukar vara den som hjälper andra.",
      "Du behöver inte samla kraft till allt på en gång. Vad skulle göra nästa stund lite snällare?",
    ], ["wait", "talk", "sit", "kind", "rest"]);
  }
  if (mode === "rest") return advice([
    "Du får avsluta dagen när det passar dig. Vad kan vänta tills du har vilat?",
    "En stund utan nya måsten. Om du vill kan du lägga undan skärmen och bara landa.",
  ], ["rest", "wait", "screen"]);
  if (mode === "free") return advice([
    "En ledig stund. Vad skulle du tycka om att göra bara för din egen skull?",
    "Nu får du välja fritt. En stund i lugn och ro är också ett fint val.",
  ], ["rest", "song", "talk"]);
  if (onNight) return advice([
    "Mitt i natten får du också ta plats. Finns det en stund för dig när nästa rast kommer?",
    "En bit av nattpasset i taget. Vid nästa paus kan du känna efter vad du själv behöver.",
    "Du jobbar i natt. En lugn stund på rasten kan få vara helt din.",
  ], ["break", "sit", "home"]);
  if (afterNight && next?.day === day && isNight(next)) return advice([
    "Ännu ett nattpass väntar. Vad kan du låta vänta så att det finns plats att vila emellan?",
    "Du är mellan två nattpass. Om du kan, ge dig själv ett lugnt utrymme för sömn i dag.",
  ], ["wait", "rest", "help"]);
  if (afterNight) return advice([
    "Nattpasset är över. Nu får du varva ner i din egen takt, även om andras dag just börjar.",
    "Du är klar för natten. Om du vill sova när du kommer hem får annat gärna vänta.",
  ], ["rest", "home", "screen"]);
  if (active) return advice([
    "När nästa paus kommer, prova att låta en liten del av den vara bara din.",
    "Hur är det med dig mitt i allt? På nästa rast får också dina egna behov ta plats.",
    "Om det är mycket på jobbet får du be om hjälp. Du behöver inte lösa allt själv.",
  ], ["break", "sit", "home"]);
  if (justEnded) return advice([
    "Passet är över. Ge dig själv lite tid att ställa om från jobbet till hemma.",
    "Du har gjort ditt pass. Vad skulle vara skönt att komma hem till just nu?",
    "Du får gå ner i varv i din egen takt. Kanske en låt du tycker om när du kommit hem?",
  ], ["home", "song", "sit"]);
  if (pending && !morning) return advice([
    "Planerna kan ändras. Vad skulle göra just den här stunden lite enklare?",
    "Du får ta det som det kommer i dag. Känn efter vad du behöver just nu.",
  ], ["sit", "kind", "next"]);
  if (next?.day === day && !morning) {
    if (isNight(next)) return advice([
      "Du jobbar i natt. Finns det plats för en lugn stund bara för dig innan dess?",
      "Låt dagen före nattpasset få lite luft. Kanske kan något ärende vänta?",
    ], ["rest", "snack", "pack"]);
    return advice([
      "Du har ett pass framför dig. Vad skulle göra det lite enklare att komma iväg?",
      "En liten sak i taget före jobbet. Något enkelt att ta med till rasten kan räcka långt.",
      "Före passet får det finnas en stund för dig med. Vad skulle du vilja göra med den?",
    ], ["pack", "snack", "sit"]);
  }
  if (next?.day === addDays(day, 1) && next.from < "07:00" && timeOf(now) >= "17:00") return advice([
    "Du börjar tidigt i morgon. Lägg gärna fram det viktigaste i kväll och låt resten vänta.",
    "En tidig start väntar. Vad kan du göra enkelt för dig redan nu så morgonen blir lite lugnare?",
  ], ["pack", "snack", "wait"]);
  if (shorter && morning) return advice([
    "Du har lite mindre sömn registrerad än vanligt. Känn efter hur du mår innan du bestämmer dagens tempo.",
    "Det syns mindre sömn än vanligt i loggen. Om du är trött får starten gärna vara lugn.",
  ], ["sit", "wait", "meal"]);
  if (off) return advice([
    "Du har lagt in ledigt i dag. Du får njuta av en stund utan att fylla den med något.",
    "En ledig dag får vara din också. Vad har du längtat efter att få göra i lugn och ro?",
    "Ledigt i dag. Kanske finns det någon du skulle tycka om att ta en kaffe med?",
  ], ["song", "walk", "talk", "rest"]);
  if (good) return advice([
    "Vad fint att det känns bra. Stanna gärna en stund i det. Vad vill du ta med dig från just nu?",
    "Härligt att du mår bra. Kanske vill du dela något litet som gjort dig glad med någon?",
    "Skönt att ha en bra stund. Du får njuta av den precis som den är.",
    "Vad fint. Finns det något i dag som du gärna vill göra om en annan gång?",
  ], ["good", "share", "song"]);
  if (morning) return advice([
    "Vad fint att du tittade in. Vi tar dagen en liten bit i taget.",
    "Innan dagen drar igång, hur har du det själv? Du får börja precis där du är.",
    "Du behöver inte ha hela dagen planerad. Vad skulle göra den här morgonen lite lättare?",
    "Ge dig gärna samma omtanke som du skulle ge en vän i dag.",
    "En sak i taget räcker gott. Finns det något litet du ser fram emot i dag?",
    "I dag får du välja ett tempo som passar dig. Vad behöver du först?",
    "En ny morgon. Om du vill, låt de första minuterna vara dina.",
  ], ["song", "walk", "meal", "sit", "kind"]);
  if (evening || (!timing && (timeOf(now) >= "18:00" || timeOf(now) < "05:00"))) return advice([
    "Du behöver inte lösa morgondagen i kväll. Vad kan du lämna till i morgon?",
    "Det som blev gjort får räcka för i dag. Ta gärna en stund till något som känns tryggt och bekant.",
    "Hur har du haft det i dag, på riktigt? Du får både känna och släppa taget om dagen i din egen takt.",
    "Du får vila även när det finns saker kvar att göra.",
  ], ["later", "screen", "rest", "good"]);
  return advice([
    "Fint att du är här igen. Vad skulle göra resten av dagen lite lättare för dig?",
    "Det är okej att ändra dagens plan. Känn efter vad du behöver just nu.",
    "Ge dig själv en liten paus om du vill. Du får börja om mitt på dagen också.",
    "Finns det någon du skulle bli glad av att höra av dig till i dag?",
  ], ["talk", "sit", "walk", "song", "meal"]);
}
export type Encouragement = ReturnType<typeof encouragement>;
