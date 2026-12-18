import { describe, expect, it } from "vitest";
import {
  moveCase,
  orderedCases,
  shiftDay,
  stockholmDate,
  toFollow,
  followUpText,
  type RoofCase,
} from "./model";

const today = "2026-12-16";
const caseA: RoofCase = {
  id: "1",
  title: "Takbyte",
  customer: "Elin",
  owner: "Kontor",
  stage: "sent",
  due: today,
  version: 1,
  updated_at: "",
  notes: "Internt",
  phone: "070",
  email: "test@example.com",
};
const cases: RoofCase[] = [
  caseA,
  { ...caseA, id: "2", due: "2026-12-15", stage: "followed" },
  { ...caseA, id: "3", title: "Plåttak", owner: "Montör", stage: "visit", due: "2026-12-14" },
  { ...caseA, id: "4", title: "Garage", owner: "Montör", stage: "new", due: "2026-12-17" },
];

describe("Takflödet", () => {
  it("uses calendar days in Sweden across midnight, daylight savings and New Year's", () => {
    expect(stockholmDate(new Date("2026-12-15T23:00:00Z"))).toBe(today);
    expect(stockholmDate(new Date("2026-06-15T22:00:00Z"))).toBe("2026-06-16");
    expect(shiftDay("2026-10-24", 2)).toBe("2026-10-26");
    expect(shiftDay("2026-03-28", 2)).toBe("2026-03-30");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("sorts outstanding work without including future or completed follow-ups", () => {
    const ordered = orderedCases(cases, "", "");
    expect(toFollow(ordered, today).map((x) => x.id)).toEqual(["3", "1"]);
    expect(cases[0]).toBe(caseA);
    expect(toFollow(orderedCases(cases, "Montör", "  PLÅT "), today)).toEqual([cases[2]]);
    expect(orderedCases(cases, "Kontor", "Garage")).toEqual([]);
  });
  it("sets a proposed date and removes a case from the list only when completed", () => {
    const before = { ...caseA, stage: "visit" as const };
    const sent = moveCase(before, "sent", today);
    expect(sent.due).toBe("2026-12-19");
    const done = moveCase(sent, "followed", sent.due);
    expect(toFollow([done], sent.due)).toEqual([]);
    const reopened = moveCase(done, "sent", sent.due);
    expect(reopened.due).toBe("2026-12-22");
    expect(before.stage).toBe("visit");
  });
  it("excludes internal notes and contact details from the template", () => {
    const draft = followUpText(caseA, "Tak AB");
    expect(draft).toContain("Hej Elin!");
    expect(draft).toContain("Takbyte");
    expect(draft).toContain("Tak AB");
    for (const v of ["Internt", "070", "test@example.com"]) expect(draft).not.toContain(v);
  });
});

describe("Offertassistenten", () => {
  it("only drafts an acknowledgement to a question and never copies a note", () => {
    const row = { ...caseA, reply: "Ingår hängrännor i priset?", notes: "Intern marginal 20%" };
    const draft = followUpText(row, "Tak AB", today);
    expect(draft).toContain("hängrännorna");
    expect(draft).not.toMatch(/ingår|marginal|20%|Har du några frågor/);
    expect(followUpText({ ...row, stage: "new" }, "Tak AB", today)).toBe("");
  });
  it.each([
    "Kontakta mig inte.",
    "Nej tack.",
    "Jag funderar.",
    "Hör av er den 12 januari 2027, helst på mejl.",
  ])("no generic draft after %s", (reply) => {
    expect(followUpText({ ...caseA, reply }, "Tak AB", today)).toBe("");
  });
  it("protects the prior notes field and enforces a saved stop independent of free text", () => {
    expect(followUpText({ ...caseA, notes: "Kontakta mig inte." }, "Tak AB", today)).toBe("");
    const blocked = { ...caseA, blocked: true };
    expect(toFollow([blocked], today)).toEqual([]);
    expect(moveCase(blocked, "sent", today).stage).toBe("followed");
    expect(followUpText(blocked, "Tak AB", today)).toBe("");
  });
});
