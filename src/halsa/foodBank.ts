// Food composition is public reference data. Matching is local, even in airplane mode.
import raw from "./livsmedel.tsv?raw";
import { type Draft, type Nutrition } from "../../supabase/functions/halsa/model.ts";

export type Food = {
  id: number; name: string; group: string; values: (number | null)[];
  drink: boolean; portion: number; aliases: string[]; search: string;
};
export const labels = [
  ["Energi", "kcal"], ["Protein", "g"], ["Kolhydrater", "g"], ["Fett", "g"], ["Fiber", "g"],
  ["Salt", "g"], ["Sockerarter", "g"], ["Tillsatt socker", "g"], ["Mättat fett", "g"],
  ["Järn", "mg"], ["Kalcium", "mg"], ["D-vitamin", "µg"], ["B12", "µg"], ["C-vitamin", "mg"],
  ["Magnesium", "mg"], ["Kalium", "mg"], ["Alkohol", "g"],
];
const [version, ...rows] = raw.trimEnd().split("\n");
export const source = version;
export const references = {
  "-1": { name: "Dabas · Tulip", url: "https://www.dabas.com/productsheet/05741300523954" },
  "-2": { name: "Candyking · Original Mix", url: "https://www.mathem.se/se/products/64444-candyking-losviktsgodis-original-mix/" },
};
export const official = "https://www.livsmedelsverket.se/om-oss/psidata/livsmedelsdatabasen/";
const slug = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
const compact = (s: string) => slug(s).normalize("NFD").replace(/\p{M}/gu, "");
// Starting estimates in edible grams or ml. These are editable, not official serving sizes.
// First name is the label. Use specific cooked items when matching conversational Swedish.
const shortcuts: Record<number, [number, string]> = {
  [-1]: [310, "Laxlasagne|laxlasagn|lax lasagne|lasagne med lax|laxlasagnen|laxlasagna"],
  [-2]: [8, "Lösgodis|godis|godisbit|godisbitar|godisbitar lösgodis|godisbit lösgodis|bitar lösgodis|bitar godis|smågodis|lösviktsgodis"],
  1953: [200, "Vatten|kranvatten"], 1949: [250, "Bubbelvatten|kolsyrat vatten|mineralvatten"],
  1957: [200, "Kaffe|svart kaffe|bryggkaffe|kaffe svart"], 1958: [30, "Espresso"], 1962: [200, "Te|svart te|grönt te"],
  2816: [250, "Latte|caffè latte|caffe latte|kaffelatte"], 2819: [180, "Cappuccino"],
  150: [200, "Mellanmjölk|mjölk"], 123: [200, "Standardmjölk|röd mjölk"], 700: [200, "Havredryck|havremjölk"],
  662: [200, "Juice"], 643: [200, "Apelsinjuice"], 659: [200, "Äppeljuice"], 1820: [200, "Saft"],
  1828: [330, "Läsk"], 1829: [330, "Cola|coca cola|coca-cola|pepsi"], 1830: [330, "Lightläsk|sockerfri läsk"],
  1831: [330, "Cola zero|cola light|pepsi max|coca cola zero|coca-cola zero"], 2302: [250, "Energidryck|energidryck med socker"],
  1906: [330, "Starköl|öl"], 1907: [150, "Rödvin|rött vin"], 1908: [150, "Vitt vin|vitvin"],
  553: [115, "Banan|bananer"], 588: [140, "Äpple|äpplen"], 583: [140, "Päron"], 551: [150, "Apelsin|apelsiner"],
  565: [75, "Kiwi"], 587: [100, "Vindruvor"], 555: [75, "Blåbär"], 523: [75, "Hallon"], 526: [100, "Jordgubbar"],
  320: [120, "Avokado|avocado"], 364: [90, "Tomat|tomater"], 339: [300, "Gurka"], 289: [70, "Morot|morötter"], 325: [100, "Broccoli"],
  2205: [55, "Kokt ägg|ägg|kokta ägg"], 1233: [55, "Stekt ägg|stekta ägg"], 2197: [150, "Äggröra"],
  702: [40, "Havregryn"], 677: [250, "Havregrynsgröt|gröt"], 655: [250, "Risgrynsgröt"], 719: [40, "Müsli|musli"],
  124: [200, "Naturell yoghurt|yoghurt|yogurt"], 3243: [150, "Naturell kvarg|kvarg"], 70: [150, "Keso|cottage cheese"], 114: [200, "Filmjölk|fil"],
  162: [12, "Knäckebröd|knäcke|knäckemacka"], 202: [35, "Vitt bröd|rostbröd|toastbröd"], 209: [35, "Rågsikt|rågbröd"],
  96: [12, "Hårdost|ost|ostskiva|ostskivor"], 1010: [15, "Rökt skinka|skinka"], 29: [8, "Smör"], 1559: [15, "Jordnötssmör"], 35: [14, "Olivolja"],
  1170: [150, "Stekt kycklingfilé|kycklingfilé|kyckling|stekt kyckling"], 1316: [150, "Stekt lax|lax|laxfilé"],
  2515: [180, "Kokt ris|ris"], 846: [180, "Kokt pasta|pasta|spaghetti|spagetti"], 4458: [80, "Kokt potatis|kokta potatisar|potatis|potatisar"],
  1119: [15, "Köttbulle|köttbullar"], 2769: [70, "Pannkaka|pannkakor"], 905: [125, "Tofu"],
  3821: [125, "Gröna linser|kokta gröna linser"], 3822: [125, "Röda linser|kokta röda linser"],
  869: [350, "Lasagne|lasagna"], 6632: [350, "Ostpizza|pizza|margherita"], 2511: [220, "Hamburgare|hamburgare med bröd"], 2512: [140, "Cheeseburgare"],
  1135: [90, "Taco|tacos"], 1363: [30, "Laxnigiri|nigiri med lax"], 1594: [75, "Kanelbulle|kanelbullar"], 1657: [45, "Chokladboll|chokladbollar"],
  2055: [25, "Mjölkchoklad|choklad"], 3334: [40, "Potatischips|chips"], 1690: [80, "Vaniljglass"], 1586: [30, "Popcorn"],
  1561: [30, "Rostade jordnötter|jordnötter"],
};
function make(id: number, name: string, group: string, values: (number | null)[]): Food {
  const aliases = shortcuts[id]?.[1].split("|") ?? [];
  const drink = (group === "Dryck" && !/konc\.|pulver|torkad|fryst/i.test(name)) || [123, 150].includes(id);
  const portion = shortcuts[id]?.[0] ?? 100;
  return { id, name, group, values, drink, portion, aliases, search: compact([name, ...aliases].join(" ")) };
}
// Two reference recipes outside the national data. No estimates for unavailable trace nutrients.
export const foods = [
  make(-1, "Laxlasagne", "Exempelprodukt", [131, 6.9, 12, 5.9, null, null, null, null, 2.4]),
  make(-2, "Lösgodis, blandat", "Exempelprodukt", [374, 1.4, 82, 4.2, null, null, 62, null, 3]),
  ...rows.map(line => {
    const [id, name, group, ...values] = line.split("\t");
    return make(Number(id), name, group, values.map(v => v === "" ? null : Number(v)));
  }),
];
const exact = new Map<string, Food>();
for (const item of foods) {
  if (!exact.has(slug(item.name))) exact.set(slug(item.name), item);
  for (const alias of item.aliases) exact.set(slug(alias), item);
}
export const byNumber = new Map(foods.map(item => [item.id, item]));
export const titleOf = (item: Food) => item.aliases[0] ?? item.name;
export const unitOf = (item: Food) => item.drink ? "ml" : "g";
export function findFoods(query: string) {
  const key = compact(query);
  if (!key) return [2205, 677, 553, 1957, 1170, 1316, -1, -2, 588, 2816].map(id => byNumber.get(id)!);
  const terms = key.split(" ");
  const rank = (f: Food) => f === exact.get(slug(query)) ? 0 : f.search.startsWith(key) ? 1 : f.search.includes(key) ? 2 : 3;
  return foods.filter(f => terms.every(t => f.search.includes(t))).sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length);
}
export function fromBank(item: Food, amount: number, assumption?: string): Draft {
  const [kcal, protein, carbs, fat, fiber] = item.values.map(v => (v ?? 0) * amount / 100);
  const tenth = (v: number) => Math.round(v * 10) / 10;
  const nutrition: Nutrition = { kcal: Math.round(kcal), protein: tenth(protein), carbs: tenth(carbs), fat: tenth(fat), fiber: tenth(fiber) };
  const title = titleOf(item).slice(0, 80);
  const note = [assumption, item.id < 0 ? "Jämförprodukt, recept och storlek varierar." : item.name !== title ? item.name : "", item.drink ? "Räknat med cirka 1 g/ml." : ""].filter(Boolean).join(" ");
  const body = { title, ...nutrition, note, certainty: item.id < 0 ? "låg" as const : assumption || item.drink ? "medel" as const : "hög" as const };
  if (item.drink) return { kind: "drink", body: { ...body, ml: amount, alcohol: (item.values[16] ?? 0) > 0 } };
  return { kind: "food", body: { ...body, items: [{ name: title, grams: amount, ...nutrition }] } };
}
const counts = new Map<string, number>(["noll", "en", "två", "tre", "fyra", "fem", "sex", "sju", "åtta", "nio", "tio", "elva", "tolv", "tretton", "fjorton", "femton", "sexton", "sjutton", "arton", "nitton", "tjugo"].map((v, i) => [v, i]));
for (const word of ["ett", "1st"]) counts.set(word, 1);
for (const word of ["halv", "halvt", "halva", "½"]) counts.set(word, .5);
counts.set("kvarts", .25);
const prefix = /^(?:(?:jag (?:har )?)?(?:åt|ätit|drack|druckit|tog|käkade|käkat|fick i mig)|(?:till )?(?:frukost|lunch|middag|mellanmål|kvällsmat))[:, ]+/;
const measures: Record<string, number> = { kg: 1000, hg: 100, g: 1, gram: 1, kilo: 1000, ml: 1, cl: 10, dl: 100, l: 1000, liter: 1000 };
const dlGrams = new Map([[702, 35], [719, 40], [555, 60], [523, 50], [124, 100], [114, 100], [3243, 100], [2515, 85], [846, 60]]);
const pieces = new Set([2205, 1233, 1119, 4458, 553, 588, 289, 1363, -2]);
const numberText = (n: number) => String(n).replace(".", ",");
export type Portions = Record<number, number>;
function part(value: string, preferred: Portions): Draft | null {
  const s = value.replace(prefix, "").replace(/^en och en halv /, "1,5 ").replace(/^ett? halvt? /, "0,5 ").replace(/^en halv /, "0,5 ");
  const first = s.match(/^(\d+(?:[.,]\d+)?|[a-zåäö]+|½)\s*/);
  const number = first && (counts.get(first[1]) ?? (/^\d/.test(first[1]) ? Number(first[1].replace(",", ".")) : undefined));
  const tail = number != null ? s.slice(first![0].length) : s;
  const unit = tail.match(/^(portioner?|portion|port|stycken?|st|bitar|bit|skivor|skiva|glas|koppar|kopp|muggar|mugg|burkar|burk|flaskor|flaska|kg|hg|gram|kilo|g|ml|cl|dl|liter|l)\.?\s+/)?.[1];
  const name = unit ? tail.slice(unit.length).replace(/^\.?\s+/, "") : tail;
  const item = exact.get(name);
  if (!item || number === 0 || (!item.aliases.length && (!unit || !measures[unit]))) return null;
  const n = number ?? 1;
  let size = preferred[item.id] ?? item.portion;
  let assumption = "";
  if (unit && measures[unit]) {
    if (number == null) return null;
    size = measures[unit];
    if (!item.drink && /l$/.test(unit)) {
      if (!dlGrams.has(item.id)) return null;
      size *= dlGrams.get(item.id)! / 100;
      assumption = "Volymen är omräknad till ungefärlig vikt.";
    }
  } else {
    if (unit && /^(glas|kopp|mugg|burk|flask)/.test(unit)) {
      if (!item.drink) return null;
      size = /^(glas|kopp)/.test(unit) ? 200 : /^mugg/.test(unit) ? 300 : /^burk/.test(unit) ? 330 : 500;
    } else if (item.drink && unit && !unit.startsWith("port") && !unit.startsWith("st")) return null;
    else if (unit?.startsWith("port") && pieces.has(item.id) && !preferred[item.id]) {
      const portion = new Map([[1119, 120], [4458, 200], [1363, 240], [-2, 50]]).get(item.id);
      if (!portion) return null;
      size = portion;
    } else if (item.id === -2 && number == null && !preferred[item.id]) size = 50;
    else if (unit?.startsWith("bit") && ![-2, 1363].includes(item.id)) return null;
    if (n > 30 || (unit?.startsWith("skiv") && ![162, 202, 209, 96, 1010].includes(item.id))) return null;
    assumption = `${numberText(n)} × ${size} ${unitOf(item)} ${preferred[item.id] === size ? "från din portion" : "som förslag"}.`;
  }
  const amount = Math.round(n * size);
  return amount > 0 && amount <= 5000 && amount * (item.values[0] ?? 0) / 100 <= 6000 ? fromBank(item, amount, assumption) : null;
}
/** Only handle a complete sentence locally. Never silently drop an unknown fragment or a negation. */
export function parseMeal(words: string, preferred: Portions = {}): Draft[] | null {
  const text = slug(words.replace(/\n/g, " + ")).replace(/[.!]+$/, "").replace(prefix, "")
    .replace(/\b(?:en och en halv|ett och ett halvt)\b/g, "1,5").replace(/(\d)½/g, "$1,5")
    .replace(/(\d),(\d)/g, "$1.$2").replace(/,\s*och /g, " och ");
  const parts = text.split(/\s*(?:[,;+&]|\soch\s|\bsamt\b)\s*/).filter(Boolean);
  if (!parts.length || parts.length > 12) return null;
  const drafts = parts.map(segment => part(segment, preferred));
  return drafts.every((d): d is Draft => d !== null) ? drafts : null;
}
