type Signal = {
  status: string;
  pain_areas: string[] | null;
  message: string | null;
  paket?: string;
  drip?: { unsubscribed_at: string | null } | null;
};

type ProcessSignal = {
  process_name: string;
  score: number;
  weekly_time: string;
  recommended_solution: string;
};

const checks = [
  {
    name: "Offert och uppföljning",
    match: /offert|förfrågn|lead(s|generering)?\b|säljprocess/iu,
    question: "Vem tar emot en förfrågan och hur ser ni om kunden har fått svar?",
    pilot: "Samla inkommande förfrågningar i en kö. Låt ansvarig granska svarsutkast och markera nästa steg.",
    measure: "Median från mottagen förfrågan till första personliga svar.",
  },
  {
    name: "Bokning",
    match: /bokning|boka tid|tidsbok|kalender/iu,
    question: "Var kontrolleras lediga tider och när blir en tid bekräftad?",
    pilot: "Prova lediga tider från en kalender och låt kunden själv bekräfta bokningen.",
    measure: "Bekräftade bokningar per påbörjad bokning.",
  },
  {
    name: "Dubbelregistrering",
    match: /excel|dubbelregistr|kalkylblad|kopierar|manuell inmatning/iu,
    question: "Vilka fält skriver ni in två gånger och vilket system har rätt uppgifter?",
    pilot: "Jämför ett anonymiserat urval mot källan och visa avvikelser före import.",
    measure: "Minuter per ärende och antal felaktiga fält.",
  },
  {
    name: "Fakturaunderlag",
    match: /faktur|fortnox|bokför/iu,
    question: "Vilket underlag behöver vara komplett innan ni kan fakturera?",
    pilot: "Samla ofullständiga underlag i en granskningslista med orsak och ansvarig.",
    measure: "Tid från avslutat arbete till komplett underlag.",
  },
  {
    name: "Kundservice",
    match: /kundtjänst|kundservice|support|inkorg|mejl|e-post/iu,
    question: "Vilka frågor återkommer och vem får godkänna svaren?",
    pilot: "Pröva svarsförslag för en frågetyp med källhänvisning och manuell granskning.",
    measure: "Andel svarsförslag som godkänns utan ändring.",
  },
  {
    name: "Webb och sök",
    match: /hemsida|webbplats|sökmotor|\bseo\b|google ads|landningssid/iu,
    question: "Vilken sida ska leda till vilken handling och hur följer ni upp den idag?",
    pilot: "Följ ett besök från en prioriterad landningssida till en verifierad förfrågan.",
    measure: "Kvalificerade förfrågningar per besök på den valda sidan.",
  },
];

// Only cues for internal review. Never copy free text into outbound messages.
export function leadReview(lead: Signal, processes: readonly ProcessSignal[]) {
  if (lead.status === "kund" || lead.status === "forlorad" || lead.drip?.unsubscribed_at) return null;
  const process = processes
    .filter((item) => item.process_name?.trim() && Number.isFinite(item.score))
    .sort((a, b) => b.score - a.score)[0];
  const sources = [
    { source: "Högst bedömda process", text: process?.process_name },
    { source: "Angivna arbetsområden", text: lead.pain_areas?.join(" ") },
    { source: "Valt paket", text: lead.paket },
    { source: "Ord i meddelandet", text: lead.message },
  ];
  const ideas: Array<(typeof checks)[number] & { source: string }> = [];
  for (const { source, text } of sources) {
    if (!text?.trim()) continue;
    for (const check of checks) {
      if (ideas.some((x) => x.name === check.name) || !check.match.test(text)) continue;
      ideas.push({ ...check, source });
      if (ideas.length === 2) break;
    }
    if (ideas.length === 2) break;
  }
  if (!process && !ideas.length) return null;
  return {
    purpose:
      lead.status === "offert_skickad"
        ? "Kontrollera mot skickad offert"
        : lead.status === "mote_bokat"
          ? "Förbered mötet"
          : "Klargör behovet",
    process: process && {
      name: process.process_name,
      time: process.weekly_time?.trim() || null,
      suggestion: process.recommended_solution?.trim() || null,
    },
    ideas,
  };
}
