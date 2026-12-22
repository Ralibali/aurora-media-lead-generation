import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { leadReview } from "@/lib/leadReview";
import { LeadReviewPanel } from "./LeadReviewPanel";

const lead = { status: "ny", pain_areas: null, message: "Kan vi förenkla bokningen?" };
const process = {
  process_name: "Offertarbete",
  weekly_time: "2–4 tim",
  score: 90,
  recommended_solution: "Utkast för granskning",
};

describe("Kundanalys i admin", () => {
  it("prioriterar angivna processer och behåller listans ordning", () => {
    const processes = [{ ...process, score: 20, process_name: "Support" }, process];
    const review = leadReview(lead, processes);
    expect(review?.process?.name).toBe("Offertarbete");
    expect(review?.ideas.map((i) => i.name)).toEqual(["Offert och uppföljning", "Bokning"]);
    expect(processes[0].score).toBe(20);
  });
  it("ger högst två unika förslag även vid överlapp", () => {
    const review = leadReview({ ...lead, pain_areas: ["Excel", "fakturor", "Excel"] }, []);
    expect(review?.ideas.map((i) => i.name)).toEqual(["Dubbelregistrering", "Fakturaunderlag"]);
  });
  it.each(["kund", "forlorad"])("lämnar avslutade kontakter i fred %s", (status) => {
    expect(leadReview({ ...lead, status }, [process])).toBeNull();
  });
  it("visar inget vid avregistrering", () => {
    expect(leadReview({ ...lead, drip: { unsubscribed_at: "2026-03-01" } }, [process])).toBeNull();
  });
  it("gissar inte när underlag saknas", () => {
    expect(leadReview({ ...lead, message: null }, [])).toBeNull();
    expect(leadReview({ ...lead, message: "Hej!" }, [{ ...process, score: NaN }])).toBeNull();
  });
  it.each([
    ["SEO", "Webb och sök"],
    ["mejl", "Kundservice"],
    ["Fortnox", "Fakturaunderlag"],
  ])("spårar källan %s", (paket, name) => {
    const result = leadReview({ ...lead, paket, message: "", status: "mote_bokat" }, []);
    expect(result?.purpose).toBe("Förbered mötet");
    expect(result?.ideas[0]).toMatchObject({ name, source: "Valt paket" });
  });
  it("återger endast text, ingen kontaktdata eller skicka-knapp", () => {
    const html = renderToStaticMarkup(
      <LeadReviewPanel
        lead={{ ...lead, message: "a@example.com bokning" }}
        processes={[{ ...process, process_name: "<b>Förfrågningar</b>" }]}
      />,
    );
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain("Mät före och efter");
    expect(html).not.toMatch(/<button|<form|a@example.com|<b>/);
  });
});
