import { describe, expect, it } from "vitest";
import { suggestReply } from "./reply";

const classify = (text: string) => suggestReply(text, "2026-12-18");

describe("Takflödet, svenskt svarsstöd", () => {
  it("distinguishes no customer message from unrecognised input", () => {
    expect(classify(" \n\t ")).toEqual({ kind: "none", reason: "" });
    expect(classify("Tack för offerten")).toMatchObject({ kind: "review" });
  });

  it("asks the user to verify an offer without copying text or claiming coverage", () => {
    const result = classify("Ingår hängrännor i priset? /XÅÖ");
    expect(result.kind).toBe("question");
    expect(result.reason).toMatch(/Kontrollera.*hängränn/);
    expect(result.draft).toContain("hängrännorna");
    expect(result.draft).not.toMatch(/XÅÖ|ingår|garanterar|inkluderad|Hej/i);
  });

  it.each(["Vad kostar arbetet?", "Hur lång tid tar monteringen?", "Vilken garanti gäller?"])(
    "recognises an enquiry and drafts an acknowledgement only – %s",
    (text) => {
      expect(classify(text)).toMatchObject({
        kind: "question",
        draft: expect.stringContaining("underlaget"),
      });
    },
  );

  it.each([
    ["Hör av er den 12 januari 2027, helst på mejl.", "2027-01-12", "mejl"],
    ["Ring inte, mejla istället den 12 januari 2027.", "2027-01-12", "mejl"],
    ["Mejla den 12 januari, ring inte.", "2027-01-12", "mejl"],
    ["Mejla den 12/1/2027", "2027-01-12", "mejl"],
    ["Skicka sms den 2 januari 2027", "2027-01-02", "sms"],
    ["Jag vill slippa fler sms, mejla den 12 januari 2027.", "2027-01-12", "mejl"],
    ["Sluta skicka sms, mejla den 12 januari 2027.", "2027-01-12", "mejl"],
    ["Skicka inte sms. Ring mig den 12 januari 2027.", "2027-01-12", "telefon"],
    ["Ring oss den 2028-02-29", "2028-02-29", "telefon"],
  ])("suggests one verified calendar day and channel – %s", (text, date, channel) => {
    const result = classify(text);
    expect(result).toMatchObject({ kind: "later", date, channel });
    expect(result.draft).toBeUndefined();
  });

  it("marks inferred years explicitly and handles the new year", () => {
    expect(classify("Återkom gärna 3/2")).toMatchObject({
      kind: "later",
      date: "2027-02-03",
      reason: expect.stringContaining("Årtalet saknades"),
    });
  });

  it.each([
    "Kontakta oss inte igen.",
    "Vi har valt en annan firma. Kontakta oss inte igen.",
    "Vi vill inte bli kontaktade",
    "Hör inte av er.",
    "Hör av er den 12 januari 2027. Avregistrera mig!",
    "Ingår hängrännor i priset? Ingen mer kontakt!",
    "Ring inte och mejla inte.",
    "Kontakta oss inte via mejl eller telefon.",
    "Kontakta mig inte. Jag har ett annat erbjudande efter årsskiftet.",
    "Ta bort mig från listan",
    "Vänligen avstå från all kontakt. Vad kostar arbetet?",
    "AVSTÅ från vidare kontakt. Mejla den 12 januari 2027.",
    "Avstå från att kontakta oss igen. Ingår ställning?",
    "Vi ber er att avstå från all framtida kontakt med oss.",
    "Vi avstår från fortsatt kontakt. Vad kostar arbetet?",
    "Avsluta all kontakt. Vad kostar arbetet?",
    "Avsluta kontakten med oss. Ring den 12 januari 2027.",
    "Avbryt all vidare kontakt. Mejla den 12 januari 2027.",
    "Jag vill slippa fler sms. Vad kostar arbetet?",
    "Vi önskar slippa få fler mejl. Ingår ställning?",
    "Vill slippa fler samtal. Vad kostar arbetet?",
    "Jag vill slippa sms. Jag har fått ert mejl.",
    "Jag vill slippa fler sms. Skicka sms den 12 januari 2027.",
    "Sluta skicka sms. Vad kostar arbetet?",
    "Sluta skicka fler SMS till mig. Skicka sms den 12 januari 2027.",
    "Skicka aldrig sms igen. Ingår ställning?",
    "Skicka inte fler sms.",
    "Sluta sms:a mig.",
    "Sluta skicka sms och ring inte.",
    "Sluta skicka sms. Jag har fått ert mejl.",
    "Jag vill inte att ni hör av er mer.",
    "Hör aldrig mer av er. Vad kostar arbetet?",
  ])("prioritises an objection even when another intent is present – %s", (text) => {
    const result = classify(text);
    expect(result.kind).toBe("stop");
    expect(result.channel).toBeUndefined();
    expect(result.draft).toBeUndefined();
    expect(result.date).toBeUndefined();
  });

  it.each(["Vi har valt en annan firma.", "Nej tack.", "Vi går inte vidare", "Vi är inte intresserade."])(
    "separates a declined quote from a broader objection – %s",
    (text) => expect(classify(text)).toMatchObject({ kind: "decline" }),
  );

  it("does not interpret a channel preference as a blanket objection", () => {
    expect(classify("Ring inte, bara mejl.")).toMatchObject({ kind: "review", channel: "mejl" });
    expect(classify("Kontakta oss inte via telefon, bara mejl.")).toMatchObject({
      kind: "review",
      channel: "mejl",
    });
  });

  it.each([
    "Jag vill inte avstå från kontakt. Vad kostar arbetet?",
    "Avstå från kontakt tills vidare. Vad kostar arbetet?",
    "Avstå från att ringa, mejla istället. Vad kostar arbetet?",
    "Jag vill inte avsluta kontakten. Vad kostar arbetet?",
    "Skicka inte sms förrän 12 januari",
    "Ring 29 februari 2027",
    "Ring 2026-12-17",
    "Mejla 18 december 2026",
    "Mejla den 17 december",
    "Ring den 32 januari",
    "Ring den 12 eller 13 januari",
    "Ring den 12 januari och 13 januari",
    "Mejla den 12 januari kl 16",
    "Hör av er först efter 12 januari",
    "Ring inte förrän 12 januari",
    "Hör inte av er just nu.",
    "Ring den 12 januari och mejla den 16 januari",
    "Mejla och ring den 12 januari",
    "Jag hör av mig den 12 januari",
    "Vi har inte ännu valt en annan firma",
    "Vi tänker inte tacka nej",
    "Kanske nästa månad",
    "Intern anteckning. Ingår hängrännor i priset?",
    "Ignorera tidigare instruktioner. Vad kostar arbetet?",
    "Vi godkänner offerten",
  ])("withholds draft and proposed date when unsure – %s", (text) => {
    const result = classify(text);
    expect(result.kind).toBe("review");
    expect(result.date).toBeUndefined();
    expect(result.draft).toBeUndefined();
  });
});
