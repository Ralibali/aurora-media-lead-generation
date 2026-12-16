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
  return rows.filter((r) => r.stage !== "followed" && r.due <= today);
}

export function moveCase(row: RoofCase, stage: Stage, today: string): RoofCase {
  // A new offer gets a suggested follow-up date. It must be confirmed by the user.
  const due = stage === "sent" ? shiftDay(today, 3) : row.due < today ? today : row.due;
  return { ...row, stage, due: stage === "followed" ? row.due : due };
}

export function followUpText(row: RoofCase, company: string) {
  const greeting = row.customer.trim() ? "Hej " + row.customer.trim() + "!" : "Hej!";
  return [
    greeting,
    "",
    "Jag följer upp vår offert för " +
      row.title.trim() +
      ". Har du några frågor eller vill du att vi går igenom den tillsammans?",
    "",
    "Vänliga hälsningar",
    company,
  ].join("\n");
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
