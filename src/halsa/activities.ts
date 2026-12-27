// Reads what the owner has done, eaten or slept from one line of ordinary Swedish. Nothing leaves the phone.
// Effort is energy as a multiple of rest: light, medium and hard, after the Compendium of Physical Activities.
import { activeEnergy, isTime, span, type Draft } from "../../supabase/functions/halsa/model.ts";
import { parseMeal, type Portions } from "./foodBank";

type Effort = [light: number, medium: number, hard: number];
interface Activity { title: string; met: Effort; /** Steps in a minute, which must not count twice. */ steps: number; words: RegExp }

// The first line that fits wins, so the narrow ones stand before the wide ones.
const LIST: [title: string, met: Effort, steps: number, words: string][] = [
  ["Trappmaskin", [5, 9, 11], 0, "trappmaskin|stairmaster"],
  ["Trappor", [4, 6, 8.8], 80, "trapp"],
  ["Promenad", [2.8, 3.5, 4.3], 105, "gick på löpband|gåband"],
  ["Löpband", [7, 9, 11], 150, "löpband"],
  ["Orientering", [7, 9, 10], 120, "orienter"],
  ["Discgolf", [3, 3.3, 4], 70, "discgolf|frisbeegolf"],
  ["Minigolf", [2.8, 3, 3.3], 40, "minigolf|bangolf|äventyrsgolf"],
  ["Rullskidor", [6.8, 9, 12.5], 0, "rullskid"],
  ["Längdskidor", [6.8, 9, 12.5], 0, "längdskid|längdåk|åkte längd|skejt(?:ade|a) (?:på )?skid"],
  ["Skidåkning", [4.3, 5.3, 8], 0, "skid|slalom|snowboard|utförsåk|alpint"],
  ["Skridskor", [5.5, 7, 9], 0, "skridsk|långfärdssk"],
  ["Inlines", [6, 7.5, 9.8], 0, "inlines|rullskridsk"],
  ["Vandring", [4.5, 5.3, 7.8], 100, "vandr"],
  ["Hundträning", [2.8, 3.5, 5], 60, "agility|hoopers|hundträn|hundkurs|tränade? (?:med )?hund|lekte med hund"],
  ["Promenad", [2.8, 3.5, 4.3], 105, "promen|prommen|stavgång|gåtur|hundpromenad|rasta|(?:ut|ute|gick) med hund|gick|gått|gå(?![a-zåäö])"],
  ["Löpning", [7, 9.8, 11.5], 160, "löpning|löppass|löprund|löptur|sprang|springa|sprungit|springtur|jogg"],
  ["Gruppass", [5, 6.5, 8], 60, "grupp?pass|aerobic|zumba|body ?pump|step ?up|jympa|gympa|gymnastik"],
  ["Vattengympa", [3.5, 5.3, 6.5], 0, "vattengympa|vattenjympa|aqua"],
  ["Crossfit", [5, 8, 10], 40, "crossfit|hyrox"],
  ["Intervallträning", [5, 8, 10], 40, "intervall|hiit|tabata|cirkelträn|cirkelfys|cirkelpass|bootcamp|fys(?!ik|io)"],
  ["Bålträning", [2.8, 3.8, 8], 0, "bålträn|magövn|planka|sit-?ups|armhäv|burpees"],
  ["Flytt och bärande", [4, 5.8, 7.5], 50, "flytta|flytthjälp|flyttade|(?:bar|bära|burit|lyfte) (?:på )?(?:möb|låd|kartong|saker|sten|ved)"],
  ["Styrketräning", [3.5, 5, 6], 0, "styrk|gym(?!nasi)|lyft|tyngdlyft|(?:tränade|tränat|körde|kört) (?:ben|rygg|bröst|axlar|armar|rumpa|styrka)|skivstång|hantl|benpass|bröstpass|ryggpass|axelpass|armpass|bänkpress|marklyft|knäböj|överkropp|underkropp|benträn"],
  ["Spinning", [6.8, 8.5, 11], 0, "spinn"],
  ["Motionscykel", [4, 6.8, 8.8], 0, "motionscyk|testcyk|träningscyk"],
  ["Cykling", [4, 6.8, 10], 0, "cyk|mountainbike|mtb"],
  ["Crosstrainer", [4.6, 5, 7], 0, "crosstrain|elliptical"],
  ["Rodd", [4.8, 7, 8.5], 0, "rodd|rodde"],
  ["Simning", [5.8, 7, 9.8], 0, "simma|simning|simmat|simpass|crawl"],
  ["Fotboll", [5, 7, 10], 100, "fotboll|futsal"],
  ["Innebandy", [6, 8, 10], 90, "innebandy"],
  ["Hockey", [6, 8, 10], 0, "ishockey|hockey|bandy"],
  ["Basket", [4.5, 6.5, 8], 90, "basket"],
  ["Handboll", [6, 8, 10], 90, "handboll"],
  ["Volleyboll", [3, 4, 6], 50, "volley|beachvolley"],
  ["Padel", [5, 6, 8], 80, "padel"],
  ["Bordtennis", [3, 4, 5], 40, "bordtennis|pingis"],
  ["Tennis", [5, 7.3, 8], 80, "tennis"],
  ["Badminton", [4.5, 5.5, 7], 80, "badminton"],
  ["Squash", [6, 7.3, 12], 90, "squash"],
  ["Golf", [3.5, 4.8, 5.3], 70, "golf"],
  ["Bowling", [2.5, 3, 3.8], 30, "bowling|bowla"],
  ["Yoga", [2.3, 2.5, 4], 0, "yoga"],
  ["Pilates", [2.8, 3, 4], 0, "pilates"],
  ["Rörlighet", [2, 2.3, 2.8], 0, "stretch|rörlighet|mobility|rehab|sjukgym|foam"],
  ["Hopprep", [8.8, 11.8, 12.3], 120, "hopprep|hoppade rep"],
  ["Boxning", [5.5, 7.8, 12.8], 40, "boxning|boxade|boxpass|boxträn|kickbox"],
  ["Kampsport", [5.3, 7.5, 10.3], 40, "kampsport|karate|judo|bjj|jiu|jujutsu|thaibox|mma|brottn|taekwondo|krav maga|självförsvar"],
  ["Klättring", [5, 5.8, 8], 0, "klätt|boulder"],
  ["Ridning", [3.8, 5.5, 7.3], 0, "ridning|ridit|ridpass|red(?![a-zåäö])|rida"],
  ["Dans", [3, 5, 7.8], 80, "dans(?!k)"],
  ["Skateboard", [4, 5, 6], 0, "skate"],
  ["Paddling", [3.5, 5, 8], 0, "paddl|kajak|kanot"],
  ["Snöskottning", [5.3, 6, 7.5], 30, "skotta|snöskott|skottning"],
  ["Vedarbete", [4, 5, 6.3], 20, "(?:högg|hugga|klöv|klyva|sågade|staplade|kapade) ved|vedklyv|vedhugg"],
  ["Arbete i trädgården", [2.5, 3.8, 5], 30, "trädgård|kratta|gräv|plantera|rensa(?:de)? ogräs|ogräs|klipp(?:te|a|t) (?:gräs|häck)|gräsklipp|mocka"],
  ["Bygge och reparation", [2.5, 3.5, 6], 30, "bygg|renover|snickra|måla|tapetsera|spackl|hemmafix"],
  ["Städning", [2.5, 3.3, 4.3], 60, "städ|dammsug|dammsög|moppa|skura|putsa|tvätta(?:de)? (?:bil|golv|fönst)|tvättade|tvättstug"],
  ["Matlagning", [2, 2.5, 3.5], 20, "lagade mat|laga mat|matlagning|bakade|diska"],
  ["Lek med barn", [2.2, 3.5, 5.8], 60, "lek(?!tion)|badhus|pulka"],
  ["Handling", [2, 2.3, 3], 60, "handlade|handla mat|storhandl"],
  ["Jakt", [2.5, 5, 6], 60, "jakt|jagade"],
  ["Fiske", [2, 3.5, 4.5], 20, "fiska|fiske"],
  ["Bastu", [1.3, 1.5, 1.5], 0, "bastu|bastade"],
  ["Avslappning", [1, 1, 1.3], 0, "medit|mindful|andningsövn|avslapp"],
];
const ACTIVITIES: Activity[] = LIST.map(([title, met, steps, words]) => ({ title, met, steps, words: new RegExp(`(?:^|[^a-zåäö])(?:${words})`, "i") }));
/** "Fiske" may go on as "fiskeresa" but not as "fiskesoppa". What does not fit is handed over instead of guessed. */
const ENDING = /^(?:[a-zåäö]{0,3}|[a-zåäö]*(?:ade|aden|at|it|ing|ingen|ning|ningen|träning|träningen|pass|passet|runda|rundan|tur|turen|resa|match|matchen|spel|tävling|lektion|lektionen|klass|kurs|kursen|kväll|dag|hall|hallen|vägg|besök|arbete|arbetet|jobb|band|maskin))$/;
const knownIn = (text: string) => ACTIVITIES.find(({ words }) => {
  const found = words.exec(text);
  return !!found && ENDING.test(/^[a-zåäö]*/.exec(text.slice(found.index + found[0].length))![0]);
});
const BY_TITLE = new Map(ACTIVITIES.map(activity => [activity.title.toLowerCase(), activity]));
/** An activity without a row above. The owner sees the guess and can change it. */
const OTHER: Effort = [2.5, 4, 6];
/** Names that the watch uses for a whole family. */
const FAMILIES: Record<string, Effort> = { racketsport: [5, 7, 9], annat: OTHER, träning: OTHER };

const tenth = (value: number) => Math.round(value * 10) / 10;
/** Light, medium and hard for a row. One that the AI has judged keeps its own value in the middle. */
export function efforts(title: string, met: number): Effort {
  const known = BY_TITLE.get(title.toLowerCase())?.met ?? FAMILIES[title.toLowerCase()];
  if (known?.some(value => Math.abs(value - met) < 0.06)) return known;
  if (OTHER.includes(met)) return OTHER;
  return [tenth(Math.max(1, met * 0.75)), met, tenth(Math.min(20, met * 1.3))];
}
const activityIn = (words: string) => (BY_TITLE.get(words.toLowerCase()) ?? knownIn(words.toLowerCase()))?.title;
/** True for "Löpning 30 min", false for "Träna 30 min", which any session can fulfil. */
export const namesActivity = (step: string) => !!activityIn(step);
export const sameActivity = (step: string, session: string) => !!activityIn(step) && activityIn(step) === activityIn(session);
export const stepsPerMinute = (title: string) => BY_TITLE.get(title.toLowerCase())?.steps ?? 0;
export const effortOf = (title: string) => BY_TITLE.get(title.toLowerCase())?.met ?? FAMILIES[title.toLowerCase()] ?? OTHER;

// ---------- numbers in words ----------

const COUNTS = new Map(Object.entries({
  en: 1, ett: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6, sju: 7, åtta: 8, nio: 9, tio: 10, elva: 11, tolv: 12, femton: 15, tjugo: 20, tjugofem: 25,
  trettio: 30, trettiofem: 35, fyrtio: 40, fyrtiofem: 45, femtio: 50, sextio: 60, sjuttiofem: 75, nittio: 90,
}));
const N = "\\d+(?:\\.\\d+)?", HOURS = "(?:h|tim|timme|timmar|timma|timmes)", MINUTES = "(?:m|min|minut|minuter|minuters)", END = "(?![a-zåäö0-9])";
const swap = (pattern: string) => new RegExp(`(^|[^a-zåäö0-9])${pattern}${END}`, "g");
const UNITS: [RegExp, (...found: string[]) => string][] = [
  [swap("(en|ett|två|tre|fyra|fem) och en halv ?tim(?:me|mar|ma)"), (n) => `${COUNTS.get(n)! * 60 + 30} min`],
  [swap("(\\d+) och en halv ?tim(?:me|mar|ma)"), n => `${Number(n) * 60 + 30} min`],
  [swap("(?:en ?)?(?:halvtimme|halv timme|halvtimma|halvtimmes)"), () => "30 min"],
  [swap("(?:tre kvart|trekvart|tre kvarts)"), () => "45 min"],
  [swap("(?:en )?kvart"), () => "15 min"],
  [new RegExp(`(^|[^a-zåäö0-9])(${[...COUNTS.keys()].join("|")}) (?=(?:h|tim|min|km|kilometer|mil)[a-zåäö]*${END})`, "g"), n => `${COUNTS.get(n)} `],
  [swap(`(\\d+):(\\d\\d) ?${HOURS}`), (h, m) => `${Number(h) * 60 + Number(m)} min`],
  [swap(`(${N}) ?${HOURS} ?(?:och )?(\\d{1,2})(?: ?${MINUTES})?`), (h, m) => `${Math.round(Number(h) * 60 + Number(m))} min`],
  [swap(`(${N}) ?${HOURS}`), h => `${Math.round(Number(h) * 60)} min`],
  [swap(`(${N}) ?(?:min|minut|minuter|minuters)`), m => `${m} min`],
  [swap(`(${N}) ?mil`), n => `${tenth(Number(n) * 10)} km`],
  [swap(`(${N}) ?(?:km|kilometer)`), n => `${n} km`],
  [swap("(\\d{3,5}) ?(?:m|meter)"), n => `${Number(n) / 1000} km`],
];
/** "En timme och 20 minuter" becomes "80 min", so the line can be cut at every "och". */
export function plainUnits(line: string): string {
  let text = line.toLowerCase().replace(/[\u00a0\s]+/g, " ").replace(/(\d),(\d)/g, "$1.$2").trim();
  for (const [pattern, write] of UNITS) text = text.replace(pattern, (_, before: string, ...found: string[]) => before + write(...found));
  return text;
}

// ---------- one line, one draft ----------

/** Words that turn a line into something to think about, not to log here. */
const UNSURE = /(?:^| )(?:inte|ingen|inget|ska|skulle|tänker|planerar|medan|borde|imorgon|i morgon|(?:min|km) (?:efter|före|innan))(?= |$)/;
const EATEN = /(?:^| )(?:åt|ätit|äta|drack|druckit|käka(?:de|t)|mat|lunch|middag|frukost|mellanmål|kvällsmat)(?= |$)/;
/** Work and sitting still are part of the ordinary day. */
const ORDINARY = /jobb|arbet|möte|kontor|körde|läste|tittade|såg |satt |sov|vila|tv(?![a-zåäö])|film/;
const FILLER = /(?:^| )(?:jag|har|hade|haft|var|varit|gjorde|gjort|tog|tagit|körde|kört|tränade|tränat|tränar|spelade|spelat|på|i|en|ett|lite|med|under|runt|cirka|ca|typ|ungefär|drygt|knappt|nästan|mig|pass|av|till|och|idag|i dag|dag|kväll|natt|morse|ikväll|inatt|imorse|eftermiddags|morgonen|igår|i ?går|går|förrgår)(?= |$)/g;
const HARD = /(?:^| )(?:hårt?|hårda|tuff\w*|tungt?|intensiv\w*|snabb\w*|max\w*|rejält?)(?= |$)/, LIGHT = /(?:^| )(?:lugnt?|lugna|lätta?|långsam\w*|sakta|stilla|slö\w*)(?= |$)/;
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
const pad = (value: string | number) => String(value).padStart(2, "0");

function when(text: string): { rest: string; time?: string; minutes?: number; daysAgo?: number } {
  let time: string | undefined, minutes: number | undefined;
  let rest = text.replace(/(?:kl\.? ?|klockan |mellan |från )?(\d{1,2})[:.](\d\d) ?(?:-|–|till|och) ?(\d{1,2})[:.](\d\d)/, (all, a, b, c, d) => {
    const from = `${pad(a)}:${b}`, to = `${pad(c)}:${d}`;
    if (!isTime(from) || !isTime(to)) return all;
    time = from; minutes = span(from, to);
    return " ";
  });
  rest = rest.replace(/(?:kl\.? ?|klockan )(\d{1,2})(?:[:.](\d\d))?(?!\d)/, (all, a, b) => {
    const at = `${pad(a)}:${b ?? "00"}`;
    if (!isTime(at)) return all;
    time ??= at;
    return " ";
  });
  const daysAgo = /i ?förrgår/.test(rest) ? 2 : /i ?går/.test(rest) ? 1 : undefined;
  return { rest: rest.replace(/ +/g, " ").trim(), time, minutes, daysAgo };
}

function activity(segment: string, weight: number): Draft | null {
  if (UNSURE.test(segment) || EATEN.test(segment) && !/lagade mat|laga mat|handla mat/.test(segment)) return null;
  const { rest, time, minutes: spanned, daysAgo } = when(segment);
  const length = /(\d+(?:\.\d+)?) min/.exec(rest), distance = /(\d+(?:\.\d+)?) km/.exec(rest);
  const known = knownIn(rest);
  const words = rest.replace(/(\d+(?:\.\d+)?) (?:min|km)/g, " ").replace(HARD, " ").replace(LIGHT, " ").replace(/[^a-zåäöé\- ]/g, " ")
    // Twice, since two filler words can share the space between them.
    .replace(/ +/g, " ").replace(FILLER, " ").replace(/ +/g, " ").replace(FILLER, " ").replace(/ +/g, " ").trim();
  const km = distance ? Number(distance[1]) : undefined;
  // "Promenad 40" means minutes. "Löpning 5" could as well be kilometres, so that one is not guessed.
  const bare = known && !length && !distance && !spanned ? /^\D*([1-9]\d{1,2})\D*$/.exec(rest)?.[1] : undefined;
  let minutes = spanned ?? (length || bare ? Math.round(Number(length?.[1] ?? bare)) : undefined), note = "";
  // A figure that was not understood must never be dropped in silence.
  if (!bare && /\d/.test(rest.replace(/(\d+(?:\.\d+)?) (?:min|km)/g, " "))) return null;
  if (!known) {
    // Unknown words with a length are still something the owner has done, in the owner's own words.
    if (!minutes || !words || words.split(" ").length > 4 || ORDINARY.test(rest) || words.split(" ").some(word => parseMeal(word))) return null;
  } else if (!minutes) {
    const pace = known.title === "Löpning" || known.title === "Löpband" ? 6 : known.title === "Cykling" ? 3 : known.title === "Promenad" || known.title === "Vandring" ? 12 : 0;
    if (km && pace) { minutes = Math.round(km * pace); note = `Räknat på ${minutes} minuter.`; }
    // "Gymmet" alone is enough, as long as there is nothing else in the line to miss.
    else if (!km && words.split(" ").length <= 1) { minutes = known.title === "Styrketräning" ? 45 : 30; note = `Räknat på ${minutes} minuter. Ändra om det var längre eller kortare.`; }
  }
  if (!minutes || minutes > 1440 || km && km > 400) return null;
  const range = known?.met ?? OTHER;
  let met = HARD.test(rest) ? range[2] : LIGHT.test(rest) ? range[0] : range[1];
  // On foot, distance and time tell the effort better than words (ACSM's equations for level ground).
  if (km && (known?.title === "Löpning" || known?.title === "Löpband")) met = tenth(Math.min(20, 1 + 0.952 * km / (minutes / 60)));
  if (km && (known?.title === "Promenad" || known?.title === "Vandring")) met = tenth(Math.min(8, Math.max(2, 1 + 0.476 * km / (minutes / 60))));
  const title = known?.title ?? capital(words);
  return { kind: "workout", ...(time && { time }), ...(daysAgo && { daysAgo }), body: { title, minutes, met, kcal: activeEnergy(met, weight, minutes), ...(km && { km }), ...(note && { note }) } };
}

// ---------- bed and morning ----------

const HOUR_WORD = "ett|två|tre|fyra|fem|sex|sju|åtta|nio|tio|elva|tolv";
/** "21", "21.30", "2130", "halv tio" and "nu", unless it is a weight, a length or a number of stairs. */
const TIME = `((?:halv |kvart över |kvart i |(?:fem|tio|tjugo) (?:över|i) )?(?:\\d{1,2}[:.]\\d\\d|\\d{1,4}|${HOUR_WORD}|midnatt|nu))(?![a-zåäö0-9:])(?! ?(?:(?:kg|kilo|hg|g|h|km|m|st|dl|cl)(?![a-zåäö])|%|min|tim|trapp|vån|steg(?! upp)))`;
const BED = "(?:(?:(?:gick|gått|går) (?:och |å |o )?)?(?:la|lade|lagt|lägger) mig|somna(?:de|t|r)|(?:var |gick )?(?:i|till) säng(?:en|s)?|(?:var )?(?:uppe|vaken) till|släckte(?: lampan)?|god ?natt)";
const WAKE = "(?:vakna(?:de|t|r)|(?:gick|gått|steg|klev|kom|var) upp(?!e till)e?|uppe(?! till)|upp)";
const AROUND = "(?: (?:vid|runt|kring|omkring|ca|cirka|typ|ungefär|strax|efter|före|redan|först|klockan|kl|i ?går|i ?kväll|i ?natt|i ?morse|i ?dag|kväll|kvällen|på (?:kvällen|natten|morgonen)|igen|och sov(?:a)?|för att sova))*,?";
const THEN = "[ ,.;+&–-]*(?:(?:och|o|å|sen|sedan|men|så|då|jag|samt)[ ,]+)*";
const START = "(^|[^a-zåäö])(?:jag )?(?:har )?";
const NIGHTS: { pattern: RegExp; wakeFirst: boolean }[] = [
  { pattern: new RegExp(`${START}${BED}${AROUND} ${TIME}${AROUND}${THEN}${WAKE}${AROUND} ${TIME}`), wakeFirst: false },
  { pattern: new RegExp(`${START}${WAKE}${AROUND} ${TIME}${AROUND}${THEN}${BED}${AROUND} ${TIME}`), wakeFirst: true },
  { pattern: new RegExp(`${START}(?:sovit|sov|sömn|sovtid)${AROUND}(?: (?:mellan|från))?${AROUND} ${TIME} ?(?:-|–|till|och)${AROUND} ?${TIME}`), wakeFirst: false },
];
const ONE_SIDE = { bed: new RegExp(`^(?:jag )?(?:har )?${BED}(?:${AROUND} ${TIME})?${AROUND}$`), wake: new RegExp(`^(?:jag )?(?:har )?(?:nyss |precis )?${WAKE}(?:${AROUND} ${TIME})?${AROUND}$`) };

/** Minutes after midnight. `now` is what "nu" means. */
function clockOf(words: string, now: number): number | null {
  if (words === "nu") return now;
  if (words === "midnatt") return 0;
  const [, before, base] = /^(halv |kvart över |kvart i |(?:fem|tio|tjugo) (?:över|i) )?(.+)$/.exec(words)!;
  const digits = /^(\d{1,2})[:.](\d\d)$/.exec(base) ?? /^(\d{1,2})(\d\d)$/.exec(base) ?? /^(\d{1,2})$/.exec(base);
  const hour = digits ? Number(digits[1]) : COUNTS.get(base), minute = Number(digits?.[2] ?? 0);
  if (hour === undefined || hour > 24 || minute > 59) return null;
  const shift = !before ? 0 : before === "halv " ? -30 : before.startsWith("kvart") ? before.includes("över") ? 15 : -15
    : (before.startsWith("fem") ? 5 : before.startsWith("tio") ? 10 : 20) * (before.includes("över") ? 1 : -1);
  return (hour * 60 + minute + shift + 1440) % 1440;
}
const clockText = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

function sleepBetween(bed: number, wake: number): Draft | null {
  let from = bed, minutes = (wake - bed + 1440) % 1440;
  // "La mig 9 och vaknade 7" means nine in the evening.
  if (minutes > 14 * 60 && from <= 12 * 60) { from = (from + 720) % 1440; minutes = (wake - from + 1440) % 1440; }
  if (minutes < 10 || minutes > 16 * 60) return null;
  const nap = minutes <= 120 && from >= 10 * 60 && from <= 20 * 60, [start, end] = [clockText(from), clockText(wake)];
  return { kind: "sleep", time: end, body: { from: start, to: end, minutes, ...(nap && { nap: true, title: "Tupplur" }) } };
}

const spoken = (line: string) => line.toLowerCase().replace(/[\u00a0\s]+/g, " ").replace(/\bkl\. ?/g, "kl ").replace(/([.!?]) /g, " $1 ").replace(/[.!?]+$/, "").trim();
/** Takes the night out of a longer line, so that the rest can be read by itself. */
function takeNight(line: string, now: number): { rest: string; night: Draft } | null {
  const text = spoken(line);
  for (const { pattern, wakeFirst } of NIGHTS) {
    const found = pattern.exec(text);
    if (!found) continue;
    const [a, b] = [clockOf(found[2], now), clockOf(found[3], now)];
    if (a === null || b === null) continue;
    const draft = wakeFirst ? sleepBetween(b, a) : sleepBetween(a, b);
    if (!draft) continue;
    return { night: draft, rest: `${text.slice(0, found.index)}${found[1]} + ${text.slice(found.index + found[0].length)}` };
  }
  return null;
}

export interface HalfNight { side: "bed" | "wake"; /** Minutes after midnight. Without a time, it is now. */ at: number }
/** "La mig 22" or "vaknade nu" alone tells half a night. The app can keep the first half until morning. */
export function halfNight(line: string, now: Date): HalfNight | null {
  const text = spoken(line), minutes = now.getHours() * 60 + now.getMinutes();
  for (const side of ["bed", "wake"] as const) {
    const found = ONE_SIDE[side].exec(text);
    if (!found) continue;
    const at = found[1] ? clockOf(found[1], minutes) : minutes;
    return at === null ? null : { side, at };
  }
  return null;
}
/** The moment a clock time stands for: the last one, or one that is just ahead. */
export function momentOf({ side, at }: HalfNight, now: Date): number {
  const moment = new Date(now);
  moment.setHours(Math.floor(at / 60), at % 60, 0, 0);
  // "La mig 22" can be written shortly before. Nobody has woken up in the future.
  if (+moment - +now > (side === "bed" ? 3 * 60 : 15) * 60_000) moment.setDate(moment.getDate() - 1);
  return +moment;
}
/** A clock time later than now must be from the day before. */
export function onRightDay(drafts: Draft[], now: Date): Draft[] {
  const limit = now.getHours() * 60 + now.getMinutes() + 15;
  return drafts.map(draft => draft.time && !draft.daysAgo && Number(draft.time.slice(0, 2)) * 60 + Number(draft.time.slice(3)) > limit ? { ...draft, daysAgo: 1 } : draft);
}
/** Joins a kept bedtime with the time of waking. */
export function wholeNight(bedAt: number, wakeAt: number): Draft | null {
  const minutes = Math.round((wakeAt - bedAt) / 60_000);
  if (minutes < 60 || minutes > 16 * 60) return null;
  const [from, to] = [new Date(bedAt), new Date(wakeAt)].map(date => clockText(date.getHours() * 60 + date.getMinutes()));
  return { kind: "sleep", time: to, body: { from, to, minutes } };
}

function night(segment: string): Draft | null {
  const nap = /^(?:jag )?(?:har )?(?:tog |tagit )?(?:en )?(?:tupplur|powernap|power nap|middagslur|sov middag|vilade middag)(?: på)? ?(.*)$/.exec(segment);
  const slept = nap ?? /^(?:jag )?(?:har )?(?:sovit|sov|sömn)(?![a-zåäö])(?: i natt| inatt)? ?(.*)$/.exec(segment);
  if (!slept) return null;
  const rest = slept[1].replace(/^(?:från |mellan |kl\.? ?|ca |cirka |ungefär )+/, "").trim();
  const clock = /^(\d{1,2})(?:[:.](\d\d))? ?(?:-|–|till|och) ?(\d{1,2})(?:[:.](\d\d))?$/.exec(rest);
  if (clock) {
    const from = `${pad(clock[1])}:${clock[2] ?? "00"}`, to = `${pad(clock[3])}:${clock[4] ?? "00"}`;
    if (!isTime(from) || !isTime(to) || from === to) return null;
    return { kind: "sleep", time: to, body: { from, to, minutes: span(from, to), ...(nap && { nap: true, title: "Tupplur" }) } };
  }
  const minutes = Number(/^(\d+) min$/.exec(rest)?.[1] ?? 0);
  if (minutes < 5 || minutes > 1440) return null;
  return { kind: "sleep", body: { minutes, ...(nap && { nap: true, title: "Tupplur" }) } };
}

function scale(segment: string): Draft | null {
  const kg = Number(/^(?:jag )?(?:väger|vägde|vikt|vikten är|vägt)(?: i dag| idag| nu)? (\d{2,3}(?:\.\d+)?) ?(?:kg|kilo)?(?: i dag| idag| nu)?$/.exec(segment)?.[1] ?? 0);
  return kg >= 30 && kg <= 350 ? { kind: "weight", body: { kg: tenth(kg) } } : null;
}

// ---------- a step from the year plan ----------

export interface Sayable { id: string; title: string; small?: string; goal?: string }
/** "Skrev" is the past of "skriv". Most verbs only get a longer ending, and need no row here. */
const PAST: Record<string, string> = { skrev: "skriv", skrivit: "skriv", drack: "drick", druckit: "drick", sjöng: "sjung", sjungit: "sjung", bjöd: "bjud", bjudit: "bjud", gjorde: "gör", gjort: "gör", lade: "lägg", lagt: "lägg", satte: "sätt", höll: "håll", hållit: "håll", tagit: "ta", gav: "ge", gett: "ge" };
/** They begin many steps and tell nothing alone, so the next word must fit too. */
const WEAK = new Set(["gör", "ta", "ge", "ha", "lägg", "sätt", "håll", "var", "kom"]);
const SMALL_WORDS = /^(?:min|km|jag|har|med|för|till|utan|när|som|det|den|din|dig|mig|min|en|ett|och|eller|på|av|om|ut|i|kort|lite|hela|stund|halvtimme|timme|dag|dagen|veckan|veckans|minuter|ha[dr]e?|sida)$/;
const stems = (text: string) => plainUnits(text).split(/[^a-zåäöé]+/).filter(word => word && !COUNTS.has(word) && !SMALL_WORDS.test(word)).map(word => PAST[word] ?? word);
const alike = (a: string | undefined, b: string | undefined) => {
  if (!a || !b) return false;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length > 2 && long.startsWith(short.length > 4 ? short.slice(0, -1) : short);
};
/** "Läste 20 min" ticks "Läs en kvart". The owner sees the suggestion and approves it. */
function stepIn(segment: string, steps: Sayable[]): Draft | null {
  if (UNSURE.test(segment)) return null;
  const said = stems(segment);
  const found = steps.find(({ title, small = "" }) => [title, small].some(text => { const [first, second] = stems(text); return alike(said[0], first) && (!WEAK.has(first) || alike(said[1], second)); }));
  return found ? { kind: "task", body: { title: found.title, task: found.id, goal: found.goal } } : null;
}

/** Words that say nothing alone: what is left of a night, or the start of "gick och handlade". */
const EMPTY = /^(?:(?:jag|har|i ?natt|i ?går|i ?dag|i ?morse|och|sen|då|så|men|gick|gått|går|åkte|var|stack) ?)*$/;
/** Every part of the line must be understood, or none of it is used and the AI or the owner takes over. */
export function parseLog(line: string, portions: Portions, weight: number, now = new Date(), steps: Sayable[] = []): Draft[] | null {
  const meal = parseMeal(line, portions);
  if (meal) return meal;
  const whole = line.replace(/\n+/g, " + "), slept = takeNight(whole, now.getHours() * 60 + now.getMinutes());
  // A full stop ends a part as well, but not the one in "kl." or "1.5".
  const text = plainUnits((slept?.rest ?? whole).replace(/\bkl\. ?/gi, "kl ").replace(/ ?[.!?](?= |$)/g, " + "));
  const parts = text.split(/\s*(?:[,;+&]|\soch sen\s|\bsen\b|\bsedan\b|\bsamt\b|\boch\b)\s*/).filter(part => !EMPTY.test(part.trim()));
  if (!parts.length && !slept || parts.length > 12) return null;
  const drafts: Draft[] = slept ? [slept.night] : [];
  for (const part of parts) {
    const found = scale(part) ?? night(part) ?? parseMeal(part, portions) ?? (knownIn(part) ? null : stepIn(part, steps)) ?? activity(part, weight);
    if (!found) return null;
    drafts.push(...(Array.isArray(found) ? found : [found]));
  }
  return drafts.length <= 12 ? drafts : null;
}
