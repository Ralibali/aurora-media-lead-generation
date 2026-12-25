import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowRight, Check, ChevronDown, FileCheck2, Loader2 } from "lucide-react";
import { FilmHeader, FilmFooter } from "@/components/film/FilmChrome";
import { Binders, Paper, Stamp } from "@/components/film/FilmProps";
import { SEO } from "@/components/SEO";
import { trackEvent } from "@/lib/analytics";
import { getSupabase } from "@/lib/getSupabase";
import { asRequest, chosenPackage, validReceipt } from "@/lib/aiPackageRequest";
import { aiPackages, packagePrice, type AiPackage } from "../../supabase/functions/_shared/aiPackages";
import "@/styles/ai-paket.css";

const productOptions = aiPackages.filter(p => p.count);
const otherOptions = aiPackages.filter(p => !p.count);
const primary = "produkter-75";

export default function AiPaket() {
  const [query, changeQuery] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const selected = chosenPackage(query.get("paket"));
  const item = selected ?? chosenPackage(primary)!;
  const active = item.count ? "produkter" : item.id;
  const returned = query.get("retur");
  const invalid = query.has("paket") && !selected;
  const choose = (id: string) => {
    if (busy || !chosenPackage(id)) return;
    changeQuery({ paket: id }, { replace: true, preventScrollReset: true });
    trackEvent("ai_paket_val", { paket: id });
  };

  return <>
    <SEO title="AI-paket för företag – priser och exempel" canonical="/ai-paket"
      description="Välj produkttexter, SEO-koll eller löpande bevakning. Se vad som ingår, jämför priser och be Aurora Media om en offert för ditt företag." />
    <FilmHeader />
    <main id="main" className="apk">
      <section className="apk-hero">
        <div className="apk-wrap">
          <div>
            <p className="apk-eyebrow">Aurora Media / Företagstjänster</p>
            <h1>AI-paket för<br/><em>vardagsjobben.</em></h1>
            <p className="apk-intro">Från leverantörens artikelrader till färdiga produkttexter. Välj ett jobb, se ett exempel och få ett pris innan vi börjar.</p>
            <a className="apk-button" href="#valj">Välj paket <ArrowDown size={18}/></a>
          </div>
          <div className="apk-stage" aria-hidden="true">
            <Binders className="apk-files"/><Paper className="apk-paper"/><Stamp className="apk-stamp"/>
          </div>
        </div>
      </section>
      <section className="apk-wrap apk-layout" id="valj" aria-label="Välj tjänst och lämna underlag">
        <div className="apk-choice">
          <p className="apk-eyebrow">01 / Tjänst</p>
          <h2>Vad behöver ni?</h2>
          {returned === "kontroll" && <p role="status">Du har återvänt från testkassan. Ingen riktig beställning har lagts.</p>}
          {returned === "avbruten" && <p role="status">Testkassan avbröts. Du kan fortsätta här.</p>}
          {invalid && <p role="alert">Länken anger ett okänt paket. Välj ett giltigt alternativ.</p>}
          <div className="apk-select">
            <select aria-label="Tjänst" value={invalid ? "" : active} disabled={busy}
              onChange={e => choose(e.target.value === "produkter" ? primary : e.target.value)}>
              {invalid && <option value="" disabled>Välj en tjänst</option>}
              <option value="produkter">Produkttexter</option>
              {otherOptions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <ChevronDown size={20} aria-hidden="true"/>
          </div>
          {!invalid && <>
            {item.count && <fieldset disabled={busy}>
              <legend>Antal artiklar</legend>
              <div className="apk-sizes">{productOptions.map(p =>
                <button key={p.id} type="button" onClick={() => choose(p.id)} aria-pressed={p.id === item.id}>
                  <b>{p.count}</b><span>{packagePrice(p)}</span>
                </button>)}</div>
            </fieldset>}
            <div className="apk-summary" aria-live="polite">
              <h3>{item.name}</h3>
              <p>{item.scope}</p>
              <p className="apk-price">{packagePrice(item)}</p>
              <p className="apk-note">Exkl. moms{item.count ? " · " + (item.price / item.count).toLocaleString("sv-SE", { maximumFractionDigits: 2 }) + " kr per artikel vid fullt paket" : ""}</p>
            </div>
            <a href="#underlag" className="apk-button">Be om offert <ArrowRight size={18}/></a>
            <div className="apk-example">
              <p className="apk-eyebrow">Fiktivt exempel</p>
              <p>{item.example}</p><ArrowDown size={18} aria-hidden="true"/>
              <p className="apk-result">{item.sample}</p>
            </div>
            {item.id === "seo" && <Link className="apk-link" to="/tjanster/seo">Se även vår tekniska SEO-granskning</Link>}
          </>}
        </div>
        {invalid ? <p>Välj tjänst för att se innehåll, pris och exempel.</p> :
          <RequestForm key={item.id} item={item} onBusy={setBusy}/>}
      </section>
      <section className="apk-all"><div className="apk-wrap">
        <p className="apk-eyebrow">Prislista / Exkl. moms</p>
        <h2>Alla AI-paket</h2>
        <ul>{aiPackages.map(p => <li key={p.id}>
          <button type="button" disabled={busy} onClick={() => {
            choose(p.id);
            document.querySelector<HTMLElement>("#valj")?.scrollIntoView();
            document.querySelector<HTMLSelectElement>(".apk-select select")?.focus({preventScroll: true});
          }}><span>{p.name}</span><b>{packagePrice(p)}</b><ArrowRight aria-hidden="true" size={18}/></button>
        </li>)}</ul>
      </div></section>
    </main>
    <FilmFooter/>
  </>;
}

function RequestForm({ item, onBusy }: { item: AiPackage; onBusy: (busy: boolean) => void }) {
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const started = useRef(Date.now());
  const receipt = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (sent) receipt.current?.focus(); }, [sent]);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending.current) return;
    setError("");
    let body;
    try {
      body = asRequest(item, new FormData(e.currentTarget), started.current);
    } catch (err) {
      setError((err as Error).message); return;
    }
    sending.current = true;
    setPending(true); onBusy(true);
    try {
      const client = await getSupabase();
      const { data, error } = await client.functions.invoke("send-contact-email", {
        body, signal: AbortSignal.timeout(30000),
      });
      if (error || !validReceipt(data)) throw new Error();
      setSent(data.leadId.slice(0, 8).toUpperCase());
      if (!data.deduplicated) trackEvent("lead_conversion", { source: "ai_paket", paket: item.id });
    } catch {
      setError("Vi kunde inte bekräfta att förfrågan sparats. Dina uppgifter finns kvar här. Försök igen eller mejla info@auroramedia.se.");
    } finally {
      sending.current = false;
      setPending(false); onBusy(false);
    }
  };
  return <section id="underlag" className="apk-card" aria-label="Offertförfrågan">
    {sent ? <div className="apk-done" role="status">
      <FileCheck2 size={40}/><h2 tabIndex={-1} ref={receipt}>Förfrågan mottagen</h2>
      <p>{item.name} · {packagePrice(item)} exkl. moms</p>
      <p>Referens {sent}</p>
      <p>Vi går igenom underlaget och återkommer med omfattning, leveranstid och pris för godkännande. Du har inte betalat eller startat ett abonnemang.</p>
    </div> : <>
      <p className="apk-eyebrow">02 / Underlag</p>
      <h2>Berätta om jobbet</h2>
      <p>{item.input}</p>
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset disabled={pending}>
          <label>Beskriv uppdraget<textarea required name="brief" minLength={20} maxLength={1200} rows={4} aria-describedby="apk-hint"/></label>
          <p id="apk-hint" className="apk-note">Minst 20 tecken. Utelämna kunduppgifter, lösenord och privata länkar. Vi kommer överens om hur eventuella filer ska delas.</p>
          <div className="apk-fields">
            <label>Ditt namn<input required name="name" autoComplete="name" minLength={2} maxLength={80}/></label>
            <label>Företag<input required name="company" autoComplete="organization" minLength={2} maxLength={120}/></label>
          </div>
          <label>E-post i arbetet<input required type="email" name="email" autoComplete="email" maxLength={160}/></label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" hidden aria-hidden="true" />
          <label className="apk-consent"><input required type="checkbox" name="consent"/><span>Jag godkänner att Aurora Media hanterar uppgifterna enligt <a href="/integritetspolicy" target="_blank" rel="noopener noreferrer">integritetspolicyn</a>.</span></label>
          <p className="apk-total">{item.name} · {packagePrice(item)} exkl. moms</p>
          <button type="submit" className="apk-button">{pending ? <>Skickar <Loader2 className="animate-spin"/></> : <>Skicka förfrågan <ArrowRight size={18}/></>}</button>
        </fieldset>
        {error && <p className="apk-error" role="alert">{error}</p>}
        <p className="apk-small"><Check size={17} aria-hidden="true"/>Ingen betalning eller bindning. Ni godkänner offerten före start. Vi granskar leveransen innan ni får den.</p>
      </form>
    </>}
  </section>;
}
