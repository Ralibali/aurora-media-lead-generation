import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Copy, Search } from "lucide-react";
import { FilmHeader, FilmFooter } from "@/components/film/FilmChrome";
import { Binders } from "@/components/film/FilmProps";
import { useContactModal } from "@/components/ContactModal";
import { SEO } from "@/components/SEO";
import { PACKAGES } from "@/data/offers";
import examples from "@/data/automationExamples.json";
import NotFound from "./NotFound";
import "@/styles/automation-library.css";

type Example = (typeof examples)[number];
const sectors = [...new Set(examples.map(row => row.sector))];
const offer = PACKAGES.find(item => item.slug === "aurora-ai-ops")!;
const root = "/ai-bibliotek";
const number = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });
const normal = (text: string) => text.toLocaleLowerCase("sv").normalize("NFD").replace(/\p{M}/gu, "");
const indexOf = (item: Example) => String(examples.indexOf(item) + 1).padStart(2, "0");

function Directory() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const q = typeof state?.term === "string" ? state.term : "";
  const sector = sectors.includes(state?.sector) ? state.sector : "";
  // Preserve filters when going back, without putting search terms in URLs.
  const filter = (term: string, sector: string) =>
    navigate(root, { replace: true, state: { term, sector }, preventScrollReset: true });
  const terms = normal(q.trim()).split(/\s+/);
  const hits = examples.filter(item => {
    if (sector && item.sector !== sector) return false;
    const haystack = normal([item.title, item.summary, item.sector, ...item.steps].join(" "));
    return terms.every(term => haystack.includes(term));
  });
  return <>
    <header className="ab-hero">
      <div>
        <p className="ab-eyebrow">Verktyg / {examples.length} arbetsflöden</p>
        <h1>AI-biblioteket<span>.</span></h1>
        <p>Hitta en uppgift som tar tid hos er. Prova ett exempel, kopiera instruktionen och räkna på vad tiden är värd.</p>
      </div>
      <Binders className="ab-binders" />
    </header>
    <div className="ab-filter">
      <label className="ab-search"><Search aria-hidden="true" size={22} />
        <input type="search" aria-label="Sök arbetsflöden" maxLength={100} value={q}
          placeholder="Sök på t.ex. offert eller faktura" onChange={e => filter(e.target.value, sector)} />
      </label>
      <div role="group" aria-label="Bransch" className="ab-tabs">
        {["", ...sectors].map(s => <button key={s} type="button" aria-pressed={sector === s}
          onClick={() => filter(q, s)}>{s || "Alla"}</button>)}
      </div>
    </div>
    <div className="ab-count">
      <p className="ab-eyebrow" aria-live="polite">{hits.length} av {examples.length} exempel</p>
      {(q || sector) && <button type="button" onClick={() => filter("", "")}>Visa alla exempel</button>}
    </div>
    {hits.length === 0 && <p>Inga träffar. Prova ett annat ord eller välj en annan bransch.</p>}
    <ol className="ab-list">
      {hits.map(item => <li key={item.slug}>
        <Link to={root + "/" + item.slug} state={{ term: q, sector }}>
          <span className="ab-eyebrow">{indexOf(item)} / {item.sector}</span>
          <h2>{item.title}</h2><p>{item.summary}</p>
          <ArrowUpRight aria-hidden="true" size={23} />
        </Link>
      </li>)}
    </ol>
    <p className="ab-tail">Svårt att välja? <Link to="/ai-karta/start">Prioritera era egna uppgifter med AI-kartan</Link></p>
  </>;
}

function Calculator({ item }: { item: Example }) {
  const [values, set] = useState([String(item.volume), String(item.minutes), "450"]);
  const limits = [1000000, 1440, 100000];
  const valid = values.map((value, i) => /^\d+$/.test(value) && Number(value) <= limits[i]);
  const [count, minutes, rate] = values.map(Number);
  const hours = count * minutes / 60;
  return <section className="ab-calc">
    <h2>Vad är tiden värd?</h2>
    <p>Byt ut räkneexemplet mot era egna siffror. Räkna bort tiden som går åt till att kontrollera resultatet.</p>
    {["Antal per månad", "Sparade minuter per gång", "Timkostnad i kronor"].map((label, i) =>
      <div key={label}>
        <label>{label}<input type="text" inputMode="numeric" maxLength={9}
          aria-invalid={!valid[i]} value={values[i]} onChange={e => set(values.map((v, j) => i === j ? e.target.value : v))} />
        </label>
        {!valid[i] && <small>Ange ett heltal mellan 0 och {number.format(limits[i])}.</small>}
      </div>)}
    <output>{valid.every(Boolean) ? <>{number.format(hours)} tim / månad <strong>{number.format(Math.round(hours * rate))} kr</strong></> : "Kontrollera värdena ovan."}</output>
    <p>Beräknat tidsvärde före kostnader för införande och drift. Den faktiska besparingen beror på hur ni använder tiden.</p>
  </section>;
}

function ExamplePage({ item }: { item: Example }) {
  const { open } = useContactModal();
  const { state } = useLocation();
  const [shown, show] = useState(false);
  const [copied, setCopied] = useState("");
  const message = "Vi vill ha en offert på arbetsflödet ”" + item.title + "”. Vi vill börja med ett avgränsat test. Vilka system och exempel behöver ni från oss?";
  const updro = new URLSearchParams({ kategori: "AI-utveckling", beskrivning: message });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.prompt);
      setCopied("Instruktionen är kopierad.");
    } catch { setCopied("Markera instruktionen ovan och kopiera den manuellt."); }
  };
  return <>
    <SEO title={item.title} description={item.summary} canonical={root + "/" + item.slug} />
    <Link className="ab-back" to={root} state={state}><ArrowLeft size={17} /> AI-biblioteket</Link>
    <div className="ab-split">
      <article>
        <p className="ab-eyebrow">{indexOf(item)} / {item.sector}</p>
        <h1>{item.title}<span>.</span></h1>
        <p className="ab-intro">{item.summary}</p>
        <section className="ab-demo">
          <h2>Så kan det se ut</h2>
          <p className="ab-eyebrow">Påhittat underlag</p><p>{item.input}</p>
          <button type="button" className="ab-button" aria-expanded={shown} aria-controls="ab-result"
            onClick={() => show(!shown)}>{shown ? "Dölj resultat" : "Visa resultat"} <ArrowDown size={16} aria-hidden="true" /></button>
          <div className="ab-output" id="ab-result" hidden={!shown}>
            <p className="ab-eyebrow">Exempel på resultat</p><p>{item.output}</p>
          </div>
        </section>
        <h2>Gör ett första test</h2>
        <ol className="ab-steps">{item.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <h3>Kontrollera innan ni går vidare</h3><p>{item.stop}</p>
        <h3>Följ upp effekten</h3><p>{item.metric}</p>
        <section className="ab-prompt">
          <h2>Instruktion till AI-assistenten</h2>
          <p>Byt ut hakparenteserna mot fiktiva uppgifter. Lämna personuppgifter och företagshemligheter utanför testet.</p>
          <blockquote>{item.prompt}</blockquote>
          <button type="button" className="ab-button" onClick={copy}><Copy size={16} /> Kopiera instruktion</button>
          <p aria-live="polite">{copied}</p>
        </section>
      </article>
      <aside>
        <Calculator item={item} />
        <section className="ab-offer">
          <h2>Vill ni ha hjälp?</h2>
          <p>{offer.name} kostar {offer.price} exkl. moms. Vi anger omfattning, drift och pris i en skriftlig offert innan ni bestämmer er.</p>
          <button className="ab-button" type="button" onClick={() => open({
            paket: offer.modalValue, message, internalNote: "AI-biblioteket · " + item.title,
          })}>Be om offert <ArrowRight size={17} aria-hidden="true" /></button>
          <p>Vill ni jämföra flera byråer? Updro drivs också av Aurora Media. Länken fyller i exempeltexten. Era kalkylvärden stannar här.</p>
          <a href={"https://updro.se/publicera?" + updro.toString()} rel="noreferrer">Jämför offerter på Updro <ArrowUpRight size={16} aria-hidden="true" /></a>
        </section>
      </aside>
    </div>
    <p className="ab-tail"><Link to={root} state={state}>Tillbaka till alla arbetsflöden</Link></p>
  </>;
}

export default function AutomationLibrary() {
  const { slug } = useParams();
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, [slug]);
  const item = examples.find(row => row.slug === slug);
  if (slug && !item) return <NotFound />;
  return <>
    <FilmHeader />
    <main id="main" className="ab-library">
      <div className="ab-wrap">{item ? <ExamplePage key={item.slug} item={item} /> : <Directory />}</div>
    </main>
    <FilmFooter cta={false} />
  </>;
}
