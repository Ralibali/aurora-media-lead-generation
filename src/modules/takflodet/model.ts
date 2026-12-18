import { suggestReply, type ReplySuggestion } from "./reply";
export const stages = {
  new: "Ny förfrågan",
  visit: "Besiktning bokad",
  sent: "Offert skickad",
  followed: "Uppföljd",
} as const;

export type Stage = keyof typeof stages;
export const steps = Object.keys(stages) as Stage[];
export type RoofCase = {
  id: string;
  title: string;
  customer: string;
  phone: string;
  email: string;
  owner: string;
  due: string;
  stage: Stage;
  notes: string;
  reply?: string;
  blocked?: boolean;
  version: number;
  updated_at: string;
};
export type Board = { company: string; cases: RoofCase[] };

export function stockholmDate(at = new Date()) {
  return at.toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
}

// Calendar days, including the two weekends when Swedish clocks change.
export function shiftDay(day: string, count: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}

export function printDay(day: string, full = false) {
  return new Date(day + "T12:00:00Z").toLocaleDateString("sv-SE", {
    timeZone: "UTC",
    day: "numeric",
    month: full ? "long" : "short",
    ...(full ? ({ weekday: "long", year: "numeric" } as const) : {}),
  });
}

export function newCase(today: string): RoofCase {
  return {
    id: crypto.randomUUID(),
    title: "",
    customer: "",
    phone: "",
    email: "",
    notes: "",
    reply: "",
    blocked: false,
    owner: "Kontor",
    stage: "new",
    due: today,
    updated_at: "",
    version: 0,
  };
}

export function orderedCases(rows: RoofCase[], owner: string, search: string) {
  const q = search.trim().toLocaleLowerCase("sv");
  return rows
    .filter(
      (r) =>
        (!owner || r.owner === owner) &&
        [r.title, r.customer, r.phone, r.email, r.owner].some((v) => v.toLocaleLowerCase("sv").includes(q)),
    )
    .sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title, "sv"));
}

export function toFollow(rows: RoofCase[], today: string) {
  return rows.filter((r) => !r.blocked && r.stage !== "followed" && r.due <= today);
}

export function moveCase(row: RoofCase, stage: Stage, today: string): RoofCase {
  if (row.blocked) return { ...row, stage: "followed" };
  // A new offer gets a suggested follow-up date. It must be confirmed by the user.
  const due = stage === "sent" ? shiftDay(today, 3) : row.due < today ? today : row.due;
  return { ...row, stage, due: stage === "followed" ? row.due : due };
}

// Do not treat internal notes as source material for a customer-facing draft.
// Old cases can still contain an explicit refusal in the notes.
export function assistant(row: RoofCase, today: string): ReplySuggestion {
  if (row.blocked) return { kind: "stop", reason: "Kontakt är spärrad för det här ärendet." };
  const reply = suggestReply(row.reply ?? "", today);
  const legacy = suggestReply(row.notes, today);
  if (legacy.kind === "stop") return legacy;
  if (reply.kind === "none" && ["later", "question", "decline"].includes(legacy.kind)) {
    return { kind: "review", reason: "Läs anteckningen och fyll i kundens senaste svar separat." };
  }
  if (reply.kind === "later" && !reply.date)
    return { kind: "review", reason: "Kontrollera önskat datum och kanal med kunden." };
  return reply;
}

export function followUpText(row: RoofCase, company: string, today = stockholmDate()) {
  const advice = assistant(row, today);
  if (row.stage !== "sent" || (advice.kind !== "none" && advice.kind !== "question")) return "";
  if (advice.kind === "question" && !advice.draft) return "";
  return messageText(row, company, advice.draft);
}
function messageText(row: RoofCase, company: string, body?: string) {
  const greeting = row.customer.trim() ? "Hej " + row.customer.trim() + "!" : "Hej!";
  return [
    greeting,
    "",
    body ??
      "Jag följer upp vår offert för " +
        row.title.trim() +
        ". Har du några frågor eller vill du att vi går igenom den tillsammans?",
    "",
    "Vänliga hälsningar",
    company,
  ].join("\n");
}

export function nextStep(row: RoofCase, today: string) {
  const advice = assistant(row, today);
  if (advice.kind === "stop") return "Kontakta inte";
  if (row.stage === "followed") return "Uppföljd";
  if (advice.kind === "decline") return "Granska avböjande";
  if (advice.kind === "question") return "Besvara fråga";
  if (advice.kind === "review") return advice.channel ? "Granska svar · " + advice.channel : "Granska svar";
  if (advice.kind === "later") return advice.channel ? "Återkom via " + advice.channel : "Återkom";
  return { new: "Ta kontakt", visit: "Besiktning", sent: "Följ upp offert" }[row.stage];
}

export function examples(today: string): Board {
  const data: [string, string, string, Stage, number][] = [
    ["Takbyte i Ljungsbro", "Elin", "Kontor", "sent", -1],
    ["Papptak i Berg", "Arvid", "Säljteam", "new", 0],
    ["Plåttak i Ekängen", "Maja", "Montör", "visit", 0],
    ["Garagetak i Malmslätt", "Amir", "Säljteam", "new", 1],
    ["Takfönster i Vreta", "Anna", "Montör", "visit", 2],
    ["Tegeltak i Sturefors", "Erik", "Kontor", "sent", 3],
    ["Omläggning i Vikingstad", "Sofie", "Kontor", "followed", -2],
  ];
  return {
    company: "Exempeltak AB",
    cases: data.map(([title, customer, owner, stage, days]) => ({
      ...newCase(today),
      title,
      customer,
      owner,
      stage,
      due: shiftDay(today, days),
      version: 1,
      updated_at: new Date().toISOString(),
    })),
  };
}
