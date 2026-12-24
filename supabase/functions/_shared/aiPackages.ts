// Public Swedish B2B catalogue. One source for the configurator and server-side quote lookup.
// Prices are integer SEK excluding VAT. A request never starts a subscription.
export type AiPackage = {
  id: string;
  name: string;
  price: number;
  monthly: boolean;
  setup?: number;
  count?: number;
  scope: string;
  input: string;
  example: string;
  sample: string;
  review: string;
};
const products = (count: number, price: number): AiPackage => ({
  id: `produkter-${count}`, name: `${count} produkttexter`, price, monthly: false, count,
  scope: `Upp till ${count} artiklar med svensk titel, beskrivning och metatext. Du får en granskad CSV-fil för en butik. Vi räknar varje variant med egen text som en artikel.`,
  input: "Vilken butik och plattform gäller det? Ange antal artiklar och hur underlaget ser ut. Vänta med själva filen.",
  example: "Termos • 0,5 l • stål • skruvlock",
  sample: "Termos i stål, 500 ml\nTa med en halv liter kaffe på utflykten. Termosen har ett skruvlock och en kropp i stål.",
  review: "Stäm av artikelnummer, mått och material mot originalet. Provimportera en rad i en separat testbutik.",
});
export const aiPackages: readonly AiPackage[] = [
  products(25, 1490), products(75, 2990), products(200, 5990),
  {
    id: "seo", name: "SEO-koll", price: 1490, monthly: false,
    scope: "Vi granskar fem publika sidor och ger fem prioriterade åtgärder med konkreta textförslag. Teknisk helhetsanalys och ändringar på sajten ingår inte.",
    input: "Vilken sajt, kundgrupp och tjänst vill du att vi prioriterar?",
    example: "Sidtitel på en verkstadssida • Hem",
    sample: "Cykelservice i Motala | Exempelverkstan\nLåt sidtiteln beskriva arbetet och orten. Visa hur kunden bokar redan i första stycket.",
    review: "Kontrollera fem adresser och fem åtgärder. Ange källa, datum, observation och nästa steg per sida.",
  },
  {
    id: "konkurrenter", name: "Konkurrentbevakning", price: 695, monthly: true,
    scope: "En veckorapport om ändrade erbjudanden på en publik sida per konkurrent, upp till tre konkurrenter. Varje upptäckt får en källa och en rekommendation.",
    input: "Vilken marknad gäller det och vilka tre företag vill du följa?",
    example: "Vecka 2 • fri frakt från 499 kr i stället för 699 kr",
    sample: "Den nya fraktgränsen berör köp på 499–698 kr. Kontrollera hur många av era varukorgar som ligger i det intervallet.",
    review: "Kontrollera tillåten källa, tidsstämplade jämförelser och länkar. Särredovisa sidor som inte gick att läsa.",
  },
  {
    id: "google", name: "Google-företagsprofil", price: 1995, monthly: false,
    scope: "Vi granskar en profil och skriver en ny beskrivning, upp till fem tjänstetexter och en checklista för uppdatering. Ni publicerar själva.",
    input: "Vilken företagsprofil gäller det och vilka tjänster vill du lyfta?",
    example: "Cykelverkstad • punktering • hjulriktning",
    sample: "Vi lagar punkteringar och riktar skeva cykelhjul. Ta med cykeln till verkstaden så bedömer vi vad som behöver göras.",
    review: "Verifiera öppettider, verksamhetskategori och tjänster med kunden. Inga påhittade omdömen.",
  },
  {
    id: "offert", name: "Offertuppföljning", price: 995, monthly: true,
    scope: "Varje vecka får ni en prioriterad lista och svarsutkast för upp till tio öppna offerter. Ni granskar och skickar själva.",
    input: "Hur många offerter har ni per vecka och var samlar ni dem? Utelämna kunduppgifter.",
    example: "Offert 101 • skickad för sju dagar sedan",
    sample: "Hej! Har ni hunnit titta på förslaget? Jag kan gärna förtydliga vad som ingår i monteringen.",
    review: "Stäm av status och senaste kontakt. Ta bort besvarade och avslutade ärenden. Skicka inget automatiskt.",
  },
  {
    id: "pris", name: "Prisbevakning", price: 795, monthly: true,
    scope: "Veckovis jämförelse av upp till tio utvalda produktpar. Ni får priser, källor och ändringar i en tabell. Ni bestämmer själva era priser.",
    input: "Vilken typ av produkter vill du jämföra och vilka sajter gäller det?",
    example: "Art. 41 • 249 kr för 500 g • 219 kr för 400 g",
    sample: "Jämför kilopriset. Den större förpackningen kostar 498 kr/kg och den mindre 547,50 kr/kg.",
    review: "Matcha artikelnummer, variant, storlek, moms och frakt på tillåtna källor innan ni jämför.",
  },
  {
    id: "webb", name: "En enkel hemsida", price: 4900, monthly: false,
    scope: "En mobilanpassad sida med presentation, upp till tre tjänster och kontaktlänk. En korrekturrunda ingår. Domän och drift tillkommer enligt separat överenskommelse.",
    input: "Vad ska besökaren göra och vilket bild- och textmaterial finns?",
    example: "Målerifirma • invändig målning • offert",
    sample: "Måla om ett rum\nBerätta hur stort rummet är och vilka ytor du vill måla så återkommer vi med ett förslag.",
    review: "Gå igenom rättigheter, mobilvy, tangentbord och kontaktväg. Låt kunden godkänna före publicering.",
  },
  {
    id: "innehall", name: "Innehåll till sociala medier", price: 1995, monthly: true,
    scope: "Fyra svenska inlägg per månad för en kanal med publiceringsplan och bildförslag. Bilder, annonsering och publicering ingår inte.",
    input: "Vilken kanal, målgrupp och produkt vill du nå ut med?",
    example: "Gårdsbutik • första skörden av potatis",
    sample: "Nu har vi tagit upp årets första potatis. Hur äter du helst din färskpotatis?",
    review: "Faktagranska fyra inlägg, datum, påståenden och rättigheter. Planera inga automatiska utskick.",
  },
  {
    id: "support", name: "Svar till kundtjänsten", price: 1495, monthly: true,
    scope: "Upp till 30 svarsutkast per månad baserade på era godkända rutiner och avidentifierade frågor. Er personal skickar svaren.",
    input: "Vilka frågor återkommer? Ge ett anonymt exempel utan ordernummer.",
    example: "Fråga om byte • oanvänd vara • saknar storlek",
    sample: "Vilken storlek vill du byta till? Vi kontrollerar lagersaldot och återkommer med hur du går vidare.",
    review: "Kontrollera svar mot aktuell policy. Lämna avvikelser och bindande besked till ansvarig.",
  },
  {
    id: "upphandling", name: "Upphandlingsbevakning", price: 495, monthly: true,
    scope: "En veckolista för en bransch och region med upp till fem relevanta offentliga annonser, källor och sista svarsdag. Anbud ingår inte.",
    input: "Vilken bransch, region och typ av uppdrag söker ni?",
    example: "Avtal för fastighetsskötsel • en vald region",
    sample: "Kontrollera referenskravet innan ni avsätter tid för ett anbud. Se originalannonsen för aktuella datum och villkor.",
    review: "Kontrollera originalannons, ändringar och svarsdatum. Beskriv sökningens avgränsning.",
  },
  {
    id: "automation", name: "Från mejl till kalkylblad", price: 695, setup: 4900, monthly: true,
    scope: "Vi kopplar en återkommande mejlmall till ett kalkylblad med upp till fem fält. Startpriset gäller installation. Månadspriset gäller drift och kontroll. Externa licenser ingår inte.",
    input: "Vilka två system och vilka fält ska kopplas ihop? Använd ett påhittat exempel.",
    example: "Leveransbesked • order 834 • 12 kollin",
    sample: "Order 834   |   12 kollin   |   Väntar på datum\nOfullständiga rader markeras för granskning i stället för att få ett uppskattat datum.",
    review: "Testa utan kunddata. Prova dubblett, felaktig rad och saknat värde. Avgränsa åtkomst och återställning.",
  },
];
export function packagePrice(item: AiPackage): string {
  const format = (n: number) => n.toLocaleString("sv-SE").replace(/\s/g, " ") + " kr";
  return (item.setup ? format(item.setup) + " i startavgift + " : "") + format(item.price) + (item.monthly ? "/mån" : "");
}
