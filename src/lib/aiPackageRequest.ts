import { aiPackages, packagePrice, type AiPackage } from "../../supabase/functions/_shared/aiPackages";
import { validLeadId } from "../../supabase/functions/_shared/leadValidation";

export function chosenPackage(id: string | null) {
  return aiPackages.find(item => item.id === id);
}

export function asRequest(item: AiPackage, form: FormData, renderedAt: number) {
  const field = (key: string) => String(form.get(key) || "").trim();
  const brief = field("brief");
  if (field("website") || !form.has("consent")) throw new Error("Kontrollera formuläret och godkänn integritetspolicyn.");
  if (!/^[\p{L}][\p{L} '-]{1,79}$/u.test(field("name")) || field("company").length < 2)
    throw new Error("Fyll i namn och företag.");
  if (brief.length < 20 || brief.length > 1200) throw new Error("Beskriv uppdraget med 20–1 200 tecken.");
  if ((brief.match(/https?:\/\/|www\./gi) || []).length > 3) throw new Error("Ange högst en webbadress och skriv övriga företagsnamn i text.");
  const label = item.name + " · " + packagePrice(item) + " exkl. moms";
  return {
    name: field("name"), email: field("email"), company: field("company"), consent: true,
    website: "", _renderedAt: renderedAt, paket: "AI-paket / " + item.id,
    leadLabel: label, internalNote: "Förfrågan från /ai-paket. Bekräfta underlag, omfattning och leveranstid före start.",
    // send-contact-email uses message text as part of the duplicate check.
    message: ["Jag önskar en offert på " + label + ".", brief].join("\n\n"),
  };
}

export function validReceipt(value: unknown): value is {ok: true; leadId: string; deduplicated?: boolean} {
  return typeof value === "object" && value !== null && "ok" in value && value.ok === true &&
    "leadId" in value && validLeadId(value.leadId);
}
