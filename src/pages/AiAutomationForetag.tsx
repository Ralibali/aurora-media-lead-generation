import AiProjectDetails from "@/components/AiProjectDetails";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import NordicLayout, { Reveal } from "@/components/nordic/NordicLayout";
import { useContactModal } from "@/components/ContactModal";

const PROBLEMS = [
  "Excel-filer som blivit affärskritiska men är svåra att lita på",
  "Kunddata utspridd i mejl, anteckningar, chattar och gamla system",
  "Leads som missas för att uppföljning sker manuellt",
  "Rapporter och administration som tar onödigt många timmar",
  "System som inte pratar med varandra och skapar dubbelarbete",
  "Intern kunskap som finns någonstans — men aldrig där ni behöver den",
];

const SERVICES = [
  { num: "01", name: "AI-genomlysning", desc: "Vi går igenom arbetsflöden, system och rutiner. Ni får en konkret lista på vad som kan automatiseras, vad som ger störst effekt och vad som bör byggas först." },
  { num: "02", name: "Automationer", desc: "Vi kopplar ihop formulär, mejl, CRM, kalkylblad och AI så att repetitiva moment sker automatiskt." },
  { num: "03", name: "Interna system", desc: "När Excel inte räcker bygger vi kundregister, dashboards, offertsystem och interna appar." },
  { num: "04", name: "AI-assistenter", desc: "Vi bygger assistenter för support, sälj och intern kunskap — tränade på företagets egna processer." },
  { num: "05", name: "Säljautomation", desc: "Leadflöden med kvalificering, CRM-koppling, automatiska uppföljningar och dashboards." },
  { num: "06", name: "SaaS och digitala produkter", desc: "Har ni en idé till en SaaS, kundportal eller MVP bygger vi lösningen från strategi till lansering." },
];

const PACKAGES = [
  { name: "AI Start", price: "offert", desc: "AI-genomlysning, 3–5 konkreta automationsmöjligheter, prioriterad färdplan." },
  { name: "Automation Sprint", price: "offert", desc: "Kartläggning, bygge av 1–2 arbetsflöden, integrationer, testning och överlämning." },
  { name: "AI Growth System", price: "offert", desc: "Leadflöde, CRM-koppling, AI-kvalificering och automatiska uppföljningar." },
];

const AiAutomationForetag = () => {
  const { open } = useContactModal();
  const discuss = (subject: string) => open({
    paket: "AI-automation",
    internalNote: `Sida: /ai-automation-foretag · Upplägg: ${subject}`,
  });

  return (
    <NordicLayout>
      <section className="page-hero">
        <div className="wrap">
          <Reveal><p className="mono">ai · automation · effektivisering</p></Reveal>
          <Reveal delay={0.1}>
            <h1 className="hero-line" style={{ marginTop: 18, fontSize: "clamp(2rem,5.4vw,4.4rem)", maxWidth: "18ch" }}>
              AI-automation och interna system för företag
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="lead" style={{ marginTop: 24 }}>
              Skriver ni in samma order i Excel och ekonomisystemet? Vi hjälper er avgöra om en koppling mellan systemen räcker, när ni behöver ett internt verktyg och var AI kan hjälpa till.
            </p>
          </Reveal>
          <Reveal delay={0.3}>
            <div style={{ marginTop: 28, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button onClick={() => discuss("AI-genomlysning")} className="btn btn-moss">
                Boka AI-genomlysning <span className="a"><ArrowRight size={14} /></span>
              </button>
              <Link to="/ai-bibliotek" className="btn btn-ghost">Prova ett exempel i AI-biblioteket</Link>
              <Link to="/kontakt" className="btn btn-ghost">Berätta vad ni vill effektivisera</Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <Reveal><div className="meta-label">Känner ni igen er?</div></Reveal>
            <Reveal delay={0.1}>
              <h2 className="h2">Var fastnar arbetet?</h2>
            </Reveal>
          </div>
          <div className="feat-list">
            {PROBLEMS.map((p, i) => (
              <Reveal key={p} delay={i * 0.04}>
                <div className="feat-row" style={{ gridTemplateColumns: "60px 1fr" }}>
                  <span className="feat-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="feat-body">{p}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <Reveal><div className="meta-label">Det vi bygger</div></Reveal>
            <Reveal delay={0.1}>
              <h2 className="h2">Vad kan ni automatisera?</h2>
            </Reveal>
          </div>
          <div className="svc-grid">
            {SERVICES.map((s) => (
              <div key={s.num} className="svc-cell">
                <span className="svc-num">{s.num}</span>
                <h3 className="svc-title">{s.name}</h3>
                <p className="body" style={{ marginTop: 8 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2 className="h2">När behöver ni ersätta Excel med ett internt system?</h2>
          <div className="service-prose">
            <p>Följ en order från första mejlet till fakturan. Var uppstår det första felet? Svaret hjälper er välja vad ni ska ändra.</p>
            <h3>Behåll Excel om det räcker med en bättre mall</h3>
            <p>Om en person sköter listan och oftast missar samma uppgift kan ni börja med en mall. Prova till exempel en rullista för leveranssätt och markera rader där kundnummer saknas. Kontrollera efter en vecka hur många order som behöver rättas.</p>
            <h3>Koppla ihop systemen om ni skriver in samma uppgifter två gånger</h3>
            <p>Om ordern redan är godkänd kan en koppling skapa ett fakturautkast. Bestäm vem som granskar utkastet och vad som händer om samma order skickas igen. Läs hur vi planerar en <Link to="/fortnox-integration">Fortnox-integration för order och fakturaunderlag</Link>.</p>
            <h3>Överväg ett internt system när flera personer delar på ansvaret</h3>
            <p>En säljare ändrar en leveranstid efter att planeraren har fördelat dagens jobb. Hur får föraren veta vad som gäller? Prova att låta planeraren se ändringen och föraren bekräfta den nya tiden innan ordern går vidare. Se hur vi arbetar med <Link to="/arbete/aurora-transport">körorder i Aurora Transport</Link>.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <Reveal><div className="meta-label">Upplägg</div></Reveal>
            <Reveal delay={0.1}>
              <h2 className="h2">Välj <span className="it">startpunkt.</span></h2>
            </Reveal>
          </div>
          <div className="price-grid">
            {PACKAGES.map((p) => (
              <div key={p.name} className="price-card">
                <h3>{p.name}</h3>
                <span className="meta-label">Pris på {p.price}</span>
                <p className="body" style={{ marginTop: 18, flex: 1 }}>{p.desc}</p>
                <button onClick={() => discuss(p.name)} aria-label={`Välj upplägg för ${p.name}`} className="btn btn-ghost" style={{ marginTop: 24 }}>
                  Välj upplägg <span className="a"><ArrowRight size={14} /></span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <AiProjectDetails kind="automation" />
      <section className="cta-band">
        <div className="wrap" style={{ position: "relative", zIndex: 1 }}>
          <div className="meta-label">Nästa steg</div>
          <h2 className="h2" style={{ marginTop: 18 }}>
            Berätta vad som <span className="it">tar för lång tid.</span>
          </h2>
          <p className="lead" style={{ marginTop: 22 }}>Beskriv vad ni gör i dag, vilka system ni använder och var arbetet brukar stanna upp. Utelämna kunduppgifter.</p>
          <button onClick={() => discuss("AI-genomlysning")} className="btn btn-moss" style={{ marginTop: 28 }}>
            Boka AI-genomlysning <span className="a"><ArrowRight size={14} /></span>
          </button>
        </div>
      </section>
    </NordicLayout>
  );
};

export default AiAutomationForetag;
