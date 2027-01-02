import { newCase, printDay, shiftDay, type RoofCase } from "./model";

// Synthetic, in-memory rehearsal of Aurora Voice's service pilot. No microphone,
// untrusted input, runtime provisioning or remote writes. Match admin-voice-pilots outcomes.
type Slot = { day: string; hour: number };
type Summary = {
  outcome: "booking_request" | "lead_captured" | "handoff";
  title: string;
  next: string;
  slot?: Slot;
  sms?: string;
};
type Option = { id: string; label: string; line: string };
type Call = { turns: string[]; options: Option[]; summary?: Summary };

const first: Option[] = [
  {
    id: "roof",
    label: "Offert på takbyte",
    line: "Hej, jag heter Kim. Vi vill byta tegeltak på villan i Ljungsbro och skulle vilja ha en offert.",
  },
  {
    id: "leak",
    label: "Akut läckage",
    line: "Kim här i Ljungsbro. Det läcker in genom taket. Kan ni skicka någon direkt?",
  },
  {
    id: "price",
    label: "Bindande pris",
    line: "Det är Kim. Vad tar ni för att byta mitt garagetak i Ljungsbro? Jag behöver ett fast pris nu.",
  },
];
const refuse = {
  id: "stop",
  label: "Avstå kontakt",
  line: "Jag har ändrat mig. Kontakta mig inte.",
};
const phone = {
  id: "phone",
  label: "Bara telefon",
  line: "Ja, ni får ringa mig på det här numret. Inga sms, tack.",
};
const sms = {
  id: "sms",
  label: "Telefon och sms",
  line: "Ja, ring gärna på det här numret och skicka ett sms om min förfrågan.",
};

function nextWeekday(today: string, weekday: number) {
  const dow = new Date(today + "T12:00:00Z").getUTCDay();
  return shiftDay(today, (weekday - dow + 7) % 7 || 7);
}

export function visitTime({ day, hour }: Slot) {
  return printDay(day, true) + " kl. " + hour + ".00";
}

// Replay only valid turns. A recording or typed transcript cannot be passed to speech synthesis.
export function simulateCall(today: string, choices: string[]): Call {
  const turns = [
    "Välkommen till Exempeltak! Jag är företagets digitala receptionist. Vad kan jag hjälpa dig med?",
  ];
  let options = first;
  let slot: Slot | undefined;
  let summary: Summary | undefined;
  for (const id of choices) {
    const answer = options.find((option) => option.id === id);
    if (!answer) throw new Error("invalid_call_turn");
    turns.push(answer.line);
    if (id === "stop") {
      turns.push("Då avslutar vi här. Tack för samtalet.");
      options = [];
    } else if (id === "roof") {
      turns.push(
        "När skulle det passa med en besiktning? Jag kan ta emot ett önskemål. Kontoret behöver kontrollera tiden.",
      );
      options = [2, 4].map((weekday) => {
        const day = nextWeekday(today, weekday);
        const hour = weekday === 2 ? 10 : 14;
        return {
          id: day,
          label: printDay(day) + " kl. " + hour,
          line: "Gärna " + visitTime({ day, hour }) + ".",
        };
      });
      options.push(
        {
          id: "flex",
          label: "Ingen särskild tid",
          line: "Det bestämmer vi gärna senare.",
        },
        refuse,
      );
    } else if (id === "phone" || id === "sms") {
      const transfer = choices[0] !== "roof";
      const urgent = choices[0] === "leak";
      summary = {
        outcome: transfer ? "handoff" : slot ? "booking_request" : "lead_captured",
        title: urgent
          ? "Akut takläckage i Ljungsbro"
          : transfer
            ? "Prisfråga om garagetak i Ljungsbro"
            : "Byte av tegeltak i Ljungsbro",
        next: urgent
          ? "Lämna över till ansvarig direkt. Ingen utryckning utlovad."
          : transfer
            ? "Låt en handläggare bedöma underlaget. Inget pris lämnat."
            : slot
              ? "Kontrollera kalendern och ring före bokning."
              : "Ring upp om offert och ett möjligt platsbesök.",
        slot,
        sms:
          id === "sms"
            ? "Hej Kim! Vi har tagit emot din förfrågan om takbyte. Ingen tid är bokad. / Exempeltak"
            : undefined,
      };
      turns.push(
        transfer
          ? "Tack Kim. Din fråga behöver tas vidare av en medarbetare."
          : "Tack Kim. Jag har antecknat din förfrågan. Ingen tid är bokad.",
      );
      options = [];
    } else {
      if (id === "leak")
        turns.push(
          "Det behöver en medarbetare hantera direkt. Jag kan inte lova en utryckning. Får ansvarig ringa tillbaka på det här numret?",
        );
      else if (id === "price")
        turns.push(
          "En medarbetare behöver bedöma jobbet innan ni kan få ett pris. Får vi ringa upp på det här numret?",
        );
      else {
        if (id !== "flex") slot = { day: id, hour: id === nextWeekday(today, 2) ? 10 : 14 };
        turns.push(
          "Får vi ringa om offerten på det här numret? Vill du också ha ett sms om att vi tagit emot förfrågan?",
        );
      }
      options = choices[0] === "roof" ? [sms, phone, refuse] : [phone, refuse];
    }
  }
  return { turns, options, summary };
}

export function reviewCall(summary: Summary, today: string): RoofCase {
  return {
    ...newCase(today),
    title: summary.title,
    customer: "Kim",
    phone: "070-XXX XX XX",
    notes: [
      "Aurora Voice · Fiktivt samtal",
      summary.next,
      summary.slot && "Önskad besiktning (ej bokad) " + visitTime(summary.slot) + ".",
      summary.sms ? "Kunden vill ha telefonsamtal och sms." : "Endast telefon.",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

// A tentative, free, private reminder. No invitees, addresses or customer fields.
// These two daytime slots are never inside the clock-change hour in Stockholm.
export function calendarDraft(slot: Slot, now: Date, id: string) {
  function stamp(instant: Date) {
    return instant.toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
  }
  const instant = new Date(slot.day + "T" + slot.hour + ":00:00Z");
  const localHour = Number(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Stockholm",
      hour: "2-digit",
    }).format(instant),
  );
  instant.setUTCHours(2 * slot.hour - localHour);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aurora Media//Takflodet//SV",
    "BEGIN:VEVENT",
    "UID:" + id + "@demo.invalid",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(instant),
    "DURATION:PT30M",
    "SUMMARY:DEMO – Tidsönskemål för besiktning (ej bokad)",
    "STATUS:TENTATIVE",
    "TRANSP:TRANSPARENT",
    "CLASS:PRIVATE",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

// Route the opening line to a rehearsal. Never play back, save or forward what
// was typed. A free-form message cannot grant permission to call or message.
export function openingScenario(input: string): string | undefined {
  const text = input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^a-zåäö]+/g, " ")
    .trim();
  if (
    !text ||
    input.length > 200 ||
    /\b(inte|aldrig|ej|nej|utan|inget|ingen|inga|sluta|stopp|avboka)\b/.test(text)
  )
    return;
  if (/\b(läcker|takläcka|läckage|rinner in|droppar in|vatten kommer in|akut)\b/.test(text)) return "leak";
  if (/\b(fast pris|kostar|bindande pris|pris direkt|exakt pris)\b/.test(text)) return "price";
  if (
    /\b(takbyte|byta (ut )?(mitt |vårt |ett |hela )?(tegel|plåt|papp)?tak(et)?|lägga om taket|takomläggning)\b/.test(
      text,
    )
  )
    return "roof";
}
