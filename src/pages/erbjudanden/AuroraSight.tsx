import OfferPage from "@/components/verkstad/OfferPage";

const AuroraSight = () => (
  <OfferPage
    slug="ai-synlighet"
    paketValue="Aurora Sight (AI-synlighet)"
    serviceType="AI-synlighet, GEO-audit och omvärldsbevakning"
    eyebrow="Aurora Sight"
    title="Syns ni när kunden"
    titleEm="frågar en AI?"
    intro="Vi undersöker hur ert företag beskrivs i svar från ChatGPT, Perplexity, Copilot och Googles AI-svar. Ni får dokumenterade stickprov, källorna bakom svaren och en plan för att rätta fel och förbättra ert eget underlag."
    seoTitle="AI-synlighet & GEO-audit – syns ni i ChatGPT och AI-sök? | Aurora Media"
    seoDescription="Aurora Sight granskar hur ert företag nämns i AI-svar. Få dokumenterade stickprov, källanalys och en prioriterad åtgärdslista. Från 7 900 kr exkl. moms."
    outcomes={[
      { title: "Ni vet var ni står", body: "En nulägesrapport på era viktigaste köpfrågor: nämns ni, nämns konkurrenterna, och stämmer det som sägs?" },
      { title: "Underlag för rättningar", body: "Vi spårar felaktiga eller föråldrade uppgifter till källan. Egna sidor kan vi rätta inom uppdraget; för externa sidor tar vi fram underlag till sidans ägare." },
      { title: "Tydliga faktasidor", body: "Vi gör erbjudande, priser, avgränsningar och källor läsbara på era publika sidor. Strukturerad data följer det synliga innehållet och ger ingen garanti för att sidan citeras." },
      { title: "Uppföljning över tid", body: "Med bevakning kör vi om frågorna varje månad så ni kan följa vilka svar och källor som förändras." },
    ]}
    includes={[
      "Köpnära frågor testade i flera AI-tjänster, med omfattning enligt valt paket",
      "Nulägesrapport: omnämnanden, tonläge, felaktigheter och luckor",
      "Källanalys – vilka sidor AI-svaren bygger på",
      "Jämförelse mot tre konkurrenter",
      "Teknisk genomgång: struktur, schema.org, robots och åtkomst för AI-crawlers",
      "Åtgärdslista prioriterad efter affärsnytta",
      "Förslag på faktasidor och innehåll AI kan citera",
      "Genomgångsmöte där vi går igenom rapporten tillsammans",
    ]}
    tiers={[
      {
        name: "Sight Audit",
        price: "7 900 kr",
        cadence: "engång",
        desc: "Nulägesbild av er AI-synlighet med prioriterad åtgärdslista.",
        features: ["Upp till 25 frågor testade", "Källanalys", "Konkurrentjämförelse", "Åtgärdslista", "Genomgångsmöte 45 min"],
      },
      {
        name: "Sight Monitor",
        price: "2 495 kr",
        cadence: "/mån",
        desc: "Löpande bevakning så ni ser om läget förbättras.",
        featured: true,
        features: ["Månadsvis omkörning av frågorna", "Rapport med förändringar", "Larm vid felaktiga påståenden", "1 h åtgärdstid/mån", "Kvartalsavstämning"],
      },
      {
        name: "Sight Program",
        price: "Offert",
        desc: "Audit, åtgärder och innehållsproduktion som ett sammanhållet program.",
        features: ["Audit ingår", "Faktasidor och schema byggs av oss", "Digital PR mot relevanta källor", "Bevakning ingår", "Fast månadspris efter scope"],
      },
    ]}
    pricingNote={
      <>
        Priser exklusive moms. Audit levereras normalt inom två veckor. Har ni redan ett SEO-uppdrag
        hos oss räknas auditen av mot den första månaden i Monitor.
      </>
    }
    process={[
      { title: "Frågelista", body: "Vi tar fram de frågor era kunder faktiskt ställer inför ett köp – inte generiska sökord." },
      { title: "Mätning", body: "Frågorna körs i flera AI-tjänster och svaren dokumenteras med källor och datum." },
      { title: "Analys", body: "Vi granskar de källor som svaren visar och skiljer belagda fel från hypoteser om vad som saknas." },
      { title: "Åtgärder", body: "Innehåll, struktur och schema justeras. Vid behov jobbar vi mot externa källor som beskriver er fel." },
      { title: "Uppföljning", body: "Samma frågor körs om så att förändringen går att se, inte bara påstås." },
    ]}
    honesty={[
      "Ingen kan garantera att en AI nämner ett visst företag. Svaren varierar mellan tjänster, tillfällen och användare. Vi arbetar med ert underlag och följer utfallet.",
      "Vi rapporterar dokumenterade svar med datum och skärmklipp. Det är stickprov, inte fullständig statistik över alla AI-svar i Sverige.",
      "Aurora Sight är i dag ett arbetsmoment vi utför och rapporterar manuellt med stöd av egna verktyg. Det finns ingen självbetjäningsportal, och vi påstår inte att någon AI-tjänst är integrerad med oss.",
    ]}
    faqs={[
      { q: "Vad är GEO?", a: "Generative Engine Optimization är ett namn för arbete med synlighet och korrekta uppgifter i AI-genererade svar. I Aurora Sight granskar vi svar och källor, förbättrar ert publika underlag och följer nya stickprov. Mycket överlappar med SEO." },
      { q: "Ersätter det SEO?", a: "Nej. Aurora Sight kompletterar SEO med granskning av svar och källor i utvalda AI-tjänster. Indexerbara sidor, tydligt innehåll och korrekta företagsuppgifter behövs också i det arbetet." },
      { q: "Vilka AI-tjänster testar ni?", a: "Normalt ChatGPT, Perplexity, Googles AI-översikter och Copilot. Vill ni ha fler, säg till vid uppstart." },
      { q: "Hur snabbt syns effekt?", a: "Det går inte att lova när ett AI-svar ändras. Det beror bland annat på vilka källor tjänsten hämtar och när de uppdateras. Vi dokumenterar utgångsläget, ändringarna och nya stickprov så att ni kan följa vad som faktiskt har hänt." },
      { q: "Passar det små företag?", a: "Ja, särskilt om ni säljer tjänster där kunder gör research först. För rena lokala verksamheter ger ofta lokal synlighet mer per krona – vi säger till om det är fallet." },
    ]}
    related={[
      { name: "SEO", price: "Från 2 490 kr", to: "/tjanster/seo" },
      { name: "Content", price: "995 kr/artikel", to: "/tjanster/content" },
      { name: "Lokal synlighet", price: "Från 1 495 kr/mån", to: "/lokal-synlighet" },
    ]}
  />
);

export default AuroraSight;
