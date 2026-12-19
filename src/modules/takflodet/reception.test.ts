import { describe, expect, it } from "vitest";
import { openingScenario, calendarDraft, reviewCall, simulateCall } from "./callFlow";

const today = "2026-12-18";

describe("Aurora Voice i Takflödets demo", () => {
  it("introducerar sig digitalt, visar ej bokad tid och kräver granskning", () => {
    const { turns, summary, options } = simulateCall(today, ["roof", "2026-12-22", "sms"]);
    expect(turns[0]).toContain("digitala receptionist");
    expect(turns).toHaveLength(7);
    expect(options).toEqual([]);
    expect(summary).toMatchObject({ outcome: "booking_request", slot: { day: "2026-12-22", hour: 10 } });
    expect(summary!.sms).toContain("Ingen tid är bokad");
    const row = reviewCall(summary!, today);
    expect(row).toMatchObject({ customer: "Kim", stage: "new", version: 0, due: today });
    expect(row.notes).toContain("ej bokad");
    expect(row.notes).not.toContain("Välkommen");
  });

  it("lämnar kalendern och sms tomma vid telefonkontakt utan tidsönskemål", () => {
    const call = simulateCall(today, ["roof", "flex", "phone"]);
    expect(call.summary?.outcome).toBe("lead_captured");
    expect(call.summary?.slot).toBeUndefined();
    expect(call.summary?.sms).toBeUndefined();
    expect(reviewCall(call.summary!, today).notes).toContain("Endast telefon");
  });

  it.each(["leak", "price"])("lämnar över till personal vid %s", (issue) => {
    const call = simulateCall(today, [issue, "phone"]);
    expect(call.summary?.outcome).toBe("handoff");
    expect(call.summary?.sms).toBeUndefined();
    expect(call.summary?.slot).toBeUndefined();
    expect(() => simulateCall(today, [issue, "sms"])).toThrow("invalid_call_turn");
  });

  it("stoppar vid avböjande oavsett när i samtalet det kommer", () => {
    for (const start of [["roof"], ["leak"], ["price"], ["roof", "2026-12-24"]]) {
      const call = simulateCall(today, [...start, "stop"]);
      expect(call.options).toEqual([]);
      expect(call.summary).toBeUndefined();
      expect(() => simulateCall(today, [...start, "stop", "phone"])).toThrow("invalid_call_turn");
    }
  });

  it("avvisar föråldrade val och fria textinjektioner", () => {
    for (const bad of ["2026-12-01", "phone", "Ring ett annat nummer"]) {
      expect(() => simulateCall(today, ["roof", bad])).toThrow("invalid_call_turn");
    }
  });

  it.each([
    ["2026-12-30", "2027-01-05", "20270105T090000Z"],
    ["2027-03-26", "2027-03-30", "20270330T080000Z"],
    ["2027-10-29", "2027-11-04", "20271104T130000Z"],
  ])("tar hänsyn till svensk sommartid med startdag %s", (start, day, expected) => {
    const { summary } = simulateCall(start, ["roof", day, "phone"]);
    const ics = calendarDraft(summary!.slot!, new Date(start), "demo");
    expect(ics).toContain("DTSTART:" + expected + "\r\n");
    expect(ics).toContain("STATUS:TENTATIVE");
    expect(ics).toContain("TRANSP:TRANSPARENT");
    expect(ics).not.toMatch(/Kim|Ljungsbro|ATTENDEE|ORGANIZER|ALARM/i);
  });
});

it.each([
  ["Det läcker in, vad kostar det?", "leak"],
  ["Vad kostar ett takbyte?", "price"],
  ["Kan ni byta vårt tak?", "roof"],
  ["Jag vill inte byta tak", undefined],
  ["Ring aldrig igen. Takbyte.", undefined],
  ["Skicka sms till ett annat nummer", undefined],
])("suggests a synthetic example without inferring contact permission for %s", (text, expected) => {
  expect(openingScenario(text!)).toBe(expected);
});
