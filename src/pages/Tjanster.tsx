import { PACKAGES } from "@/data/offers";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { SEO, buildBreadcrumbSchema, faqSchema } from "@/components/SEO";
import { useContactModal } from "@/components/ContactModal";
import { Reveal, VkNav, VkFooter } from "@/components/verkstad/VerkstadLayout";
import AuroraPlattformen from "@/components/verkstad/AuroraPlattformen";

import "@/styles/verkstad.css";

const SERVICES = [
  {
    num: "01", name: "SaaS-produkt", price: `Prototyp ${PACKAGES[0].price}`, time: `Prototyp ${PACKAGES[0].time} · MVP ${PACKAGES[1].time}`,
    desc: "Från avgränsad MVP till lansering. Vi planerar inloggning, betalning, e-post och admin utifrån vad produkten behöver. Samma teknik som i våra egna produkter.",
    includes: ["Autentisering och användarhantering", "Betalningsflöde med Stripe", "Admin-panel och dashboards", "E-post och notifikationer", "Hosting och CI/CD-pipeline", "Dokumentation och kodöverlämning"],
  },
  {
    num: "02", name: "Hemsida", price: "pris på offert", time: "1–2 veckor",
    desc: "Modern, snabb och SEO-optimerad. CMS ni faktiskt vill använda. Byggt på grund ni äger och kan bygga vidare på.",
    includes: ["Modern React-arkitektur", "SEO-optimering från grunden", "CMS-integration om önskat", "Responsiv design", "Google Analytics och sökkonsol", "Domän och hosting"],
  },
  {
    num: "03", name: "Internt system", price: "pris på offert", time: "Efter genomgång",
    desc: "Admin-paneler, dashboards och flöden som ersätter era Excel-arkiv. Ni äger källkoden och kan bygga vidare.",
    includes: ["Admin-paneler skräddarsydda för er", "Databasdesign och API-lager", "Rollbaserad åtkomst", "Rapporter och exportfunktioner", "Integration mot befintliga system", "Driftmiljö och backups"],
  },
  {
    num: "04", name: "AI-integration", price: PACKAGES[3].price, time: PACKAGES[3].time,
    desc: "Språkmodeller, agenter och automatiseringar in i era befintliga system. Byggda för att faktiskt fungera i produktion.",
    includes: ["Språkmodell-integration (OpenAI, Anthropic m.fl.)", "Promptdesign och finjustering", "Agent-flöden och automatiseringar", "RAG och kunskapsbaser", "Säker hantering av API-nycklar", "Monitorering och loggning"],
  },
  {
    num: "05", name: "Konsultuppdrag", price: "895 kr/timme", time: "Löpande eller tidsbegränsat",
    desc: "Vi tar även rena konsultuppdrag – AI-rådgivning, strategi, utbildning och utveckling i era befintliga team. 895 kr/timme, dagpris eller fast månadskostnad: ni väljer upplägget.",
    includes: ["AI-rådgivning och strategiworkshops", "Utvecklingskonsult i era projekt och team", "AI-CTO on demand – bollplank för ledning", "Utbildning och prompt-rutiner för teamet", "Genomlysning av befintliga system och kod", "895 kr/timme, dagpris eller fast månad – utan bindning"],
  },
];

const questions = [
  { q: "När passar en webbplats bättre än ett internt system?", a: "Om någon behöver hitta en tjänst, jämföra priser och ta kontakt kan en tydlig webbplats räcka. Ett internt system blir aktuellt när flera personer behöver arbeta vidare med samma uppgift efter förfrågan. Det kan också vara två separata uppdrag. Då kan ni få ut webbplatsen först och prova vad som faktiskt kommer in innan ni beställer ett större system." },
  { q: "Vad ska vi ta med till första samtalet?", a: "Ta med ett exempel på det som kommer in, vilket beslut som fattas och vad som lämnas vidare. Ett anonymiserat mejl, en tom mall eller en skiss går bra. Berätta vem som utför arbetet i dag och vad som brukar ta längst tid. Då kan vi diskutera ett avgränsat första steg och vad det skulle kosta att prova det." },
  { q: "Kan ni arbeta vidare med en lösning som redan finns?", a: "Ja. Vi börjar med att gå igenom vilka delar ni äger och var uppgifterna lagras. Ibland räcker en ändring i den befintliga webbplatsen eller en koppling mellan två system. Om fler personer behöver kunna arbeta i samma flöde bedömer vi även roller, behörigheter och hur ändringen kan provas innan den tas i bruk." },
];
const specialistServices = [
  ["hemsidor", "Hemsidor"], ["ehandel", "E-handel"], ["mobilapp", "Mobilappar"],
  ["seo", "Sökmotoroptimering"], ["google-ads", "Google Ads"], ["meta-ads", "Meta Ads"],
  ["content", "SEO-artiklar och innehåll"], ["grafisk-profil", "Grafisk profil"], ["fotografering", "Fotografering"],
];

const Tjanster = () => {
  const { open } = useContactModal();

  return (
    <>
      <SEO
        title="Tjänster — SaaS, hemsidor, interna system, AI och konsult | Aurora Media"
        description="Vi bygger SaaS-produkter, hemsidor, interna system och AI-integrationer – och tar konsultuppdrag inom AI-rådgivning och utveckling. Fast pris eller timpris, kod ni äger."
        canonical="/tjanster"
        jsonLd={[buildBreadcrumbSchema([{ name: "Hem", url: "/" }, { name: "Tjänster", url: "/tjanster" }]), faqSchema(questions)]}
      />
      <div className="verkstad">
        <VkNav />
        <main id="main">
          {/* Hero */}
          <section className="vk-section vk-hero">
            <div className="vk-wrap">
              <Reveal><p className="vk-mono">tjänster · fast scope · kod ni äger</p></Reveal>
              <Reveal delay={0.1}>
                <h1 style={{ marginTop: 18, maxWidth: "18ch" }}>
                  SaaS, AI-automation och <span className="accent">interna system</span>
                </h1>
              </Reveal>
              <Reveal delay={0.2}>
                <p className="vk-hero-sub">
                  Fasta byggpaket på veckor – eller konsultuppdrag i era team, på timme eller i månaden. Ni väljer upplägget.
                </p>
              </Reveal>
              <Reveal delay={0.3}>
                <div className="vk-hero-cta">
                  <button onClick={() => open()} className="vk-btn vk-btn-primary">
                    Begär offert <ArrowRight size={16} />
                  </button>
                  <a href="/ai-byra-linkoping" className="vk-btn vk-btn-ghost">AI-byrå i Linköping</a>
                  <a href="/fortnox-integration" className="vk-btn vk-btn-ghost">Fortnox-integration</a>
                  <a href="/priser" className="vk-btn vk-btn-ghost">Se priser</a>
                </div>
              </Reveal>
            </div>
          </section>

          <hr className="vk-hair" />

          {SERVICES.map((s) => (
            <section key={s.num} className="vk-section">
              <div className="vk-wrap">
                <div style={{ display: "grid", gap: "clamp(32px, 5vw, 64px)", gridTemplateColumns: "1fr", alignItems: "start" }} className="tjanst-grid">
                  <Reveal>
                    <div>
                      <p className="vk-mono">{s.num} · {s.price}</p>
                      <h2 style={{ marginTop: 14 }}>
                        {s.name}
                        <span style={{ color: "var(--gran)", fontFamily: "'Fraunces', Georgia, serif", fontStyle: "italic", fontWeight: 500 }}>.</span>
                      </h2>
                      <p className="vk-mono" style={{ marginTop: 20, color: "var(--granbark-mut)" }}>Tidsplan</p>
                      <p style={{ marginTop: 6, fontSize: 17, fontWeight: 600, color: "var(--granbark)" }}>{s.time}</p>
                      <button onClick={() => open()} className="vk-btn vk-btn-primary" style={{ marginTop: 28 }}>
                        Begär offert <ArrowRight size={16} />
                      </button>
                    </div>
                  </Reveal>
                  <Reveal delay={0.1}>
                    <div>
                      <p style={{ fontSize: 18, lineHeight: 1.65, color: "#3E444B", marginBottom: 28 }}>{s.desc}</p>
                      <p className="vk-mono" style={{ marginBottom: 16 }}>Exempel på funktioner</p>
                      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
                        {s.includes.map((item) => (
                          <li key={item} style={{ display: "flex", alignItems: "flex-start", gap: 12, fontSize: 16, lineHeight: 1.55, color: "var(--granbark)" }}>
                            <Check size={16} strokeWidth={2.5} style={{ color: "var(--gran)", flexShrink: 0, marginTop: 4 }} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </Reveal>
                </div>
              </div>
            </section>
          ))}

          <hr className="vk-hair" />
          <section className="vk-section"><div className="vk-wrap service-prose">
            <h2>Vilken del av verksamheten vill ni förbättra?</h2>
            <p>Om någon skriver av en beställning från mejl till ett kalkylark och sedan in i ekonomisystemet kan en liten integration göra stor skillnad. Börja med att visa var beställningen uppstår och vem som måste kontrollera den innan en faktura får skapas. Läs om <Link to="/fortnox-integration">hur vi planerar en Fortnox-integration</Link> om ni vill se skillnaden mellan ett underlag, ett utkast och en färdig överföring.</p>
            <p>Om kunderna i stället har svårt att hitta rätt tjänst kan det första steget vara en ny landningssida eller en förbättring av den sida ni redan har. Här kan ni se vad som ingår i varje tjänst, vilka uppgifter vi behöver från er och hur ni kan bedöma resultatet efter publicering.</p>
            <ul>{specialistServices.map(([slug, name]) => <li key={slug}><Link to={`/tjanster/${slug}`}>{name}</Link></li>)}</ul>
            <h2>Två exempel från våra egna verksamheter</h2>
            <p>På Bergs Slussar Glamping utanför Linköping går det att följa vad som händer efter en bokning. Vid avstämningen den 3 september 2026 fanns 156 bokningar och 138 digitala incheckningar i Stayboost. Det är två skilda steg. Att systemet har fått en bokning innebär inte att gästen redan har checkat in. I <Link to="/arbete/bergs-slussar-stayboost">projektbeskrivningen för Stayboost</Link> finns även underlagen för tillägg och gästinformation.</p>
            <p>För den som säljer tid eller transport ser överlämningen annorlunda ut. I <Link to="/arbete/aurora-transport">Aurora Transport</Link> börjar arbetet med en körorder och följs vidare till fakturaunderlaget. Första versionen tog under två veckor enligt projektredovisningen. Ett sådant försök blir enklare att beställa och jämföra om ni redan före start väljer vilken typ av order som måste fungera hela vägen.</p>
            <h2>Vanliga frågor om uppdrag och priser</h2>
            <dl>{questions.map(({ q, a }) => <div key={q}><dt><strong>{q}</strong></dt><dd>{a}</dd></div>)}</dl>
          </div></section>
          <AuroraPlattformen />



          {/* CTA */}
          <section className="vk-dark">
            <div className="vk-wrap">
              <Reveal><p className="vk-mono">Nästa steg</p></Reveal>
              <Reveal delay={0.05}>
                <h2 style={{ marginTop: 14 }}>
                  Har ni en idé eller en process som{" "}
                  <span style={{ color: "#F6F5F1", fontFamily: "'Fraunces', Georgia, serif", fontStyle: "italic", fontWeight: 500 }}>suger?</span>
                </h2>
              </Reveal>
              <Reveal delay={0.1}>
                <p style={{ marginTop: 20, fontSize: 18, maxWidth: "58ch" }}>Offert inom 24 timmar.</p>
              </Reveal>
              <Reveal delay={0.15}>
                <div style={{ marginTop: 28 }}>
                  <button onClick={() => open()} className="vk-btn vk-btn-primary">
                    Begär offert <ArrowRight size={16} />
                  </button>
                </div>
              </Reveal>
            </div>
          </section>
        </main>
        <VkFooter />
      </div>
      <style>{`@media (min-width: 900px) { .tjanst-grid { grid-template-columns: 5fr 7fr !important; } }`}</style>
    </>
  );
};

export default Tjanster;
