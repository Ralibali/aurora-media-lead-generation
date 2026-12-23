// Goal, daily targets, Apple Health, looks and the owner's own data.
import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { cleanProfile, makePlan, type Plan, type Profile, type State } from "../../supabase/functions/halsa/model.ts";
import { endpoint } from "./backend";
import { contact } from "./daily";
import { DayPreferences } from "./DayStart";
import { exportLink, metricNames } from "./exportLinks";
import { PasswordForm, PlanText, ProfileFields, useProfileForm } from "./Setup";
import { useStore, type Store } from "./store";
import { dayOf, kilos, shortDate } from "./time";
import { Choices, parse } from "./ui";

export type Theme = "skymning" | "skog";

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 2000); }
    catch { /* The value can be selected by hand. */ }
  };
  return (
    <div className="copy"><span><small>{label}</small><code>{value}</code></span>
      <button type="button" className="round" onClick={copy} aria-label={`Kopiera ${label.toLowerCase()}`}>{done ? <Check size={18} /> : <Copy size={18} />}</button></div>
  );
}

function AppleHealth({ store, state }: { store: Store; state: State }) {
  const { view, today, loading, offline, now } = useStore(store);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const { connected, last } = state.apple;
  const [confirm, setConfirm] = useState<"new" | "off" | null>(null);
  const known = state.dayRow;
  const fromApple = state.entries.filter(e => e.source === "apple");
  const latest = last && Date.parse(last);
  const measurements = [
    ["Sömn", fromApple.some(e => e.kind === "sleep")],
    ["Steg¹", known?.steps != null], ["Vilopuls", known?.resting_hr != null],
    ["Energi", known?.active_kcal != null], ["Minuter", known?.exercise_min != null], ["Sträcka", known?.km != null],
    ["Vatten", fromApple.some(e => e.kind === "drink")], ["Vikt", fromApple.some(e => e.kind === "weight")], ["Pass", fromApple.some(e => e.kind === "workout")],
  ] as const;
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); } catch (cause) { store.say((cause as Error).message); } finally { setBusy(false); }
  };
  const connect = () => run(async () => {
    setKey(await store.backend.appleKey()); setConfirm(null); await store.refresh();
  });
  const disconnect = () => run(async () => { await store.backend.appleOff(view); setKey(""); setConfirm(null); await store.refresh(); store.say("Apple Hälsa är frånkopplad"); });
  return (
    <section className="card wide">
      <h2>Apple Hälsa och Apple Watch</h2>
      <p>{key && !connected ? "Nyckeln är skapad." : connected ? contact(state, new Date(now)) : "Hämta värden från iPhone och klockan utan att skriva in dem varje dag."}</p>
      {(connected || key) && <>
        <h3>Värden för {state.day === today ? "i dag" : shortDate(state.day)}</h3>
        <div className="import-check">
          {measurements.map(([title, has]) => <span key={title} className={has ? "received" : ""}>{has ? "✓" : "–"} {title}</span>)}
        </div>
        <p className="hint">¹ Steg kan också vara ifyllda för hand. Kontakt visar när nyckeln användes, även om telefonen skickade en tom leverans.</p>
        {offline ? <p role="status">Utan nät. Visar sparade värden.</p> :
          !!latest && now - latest > 86_400_000 && <p role="status">Mer än ett dygn sedan kontakt. Kontrollera automatiseringen i telefonen.</p>}
        <button type="button" className="secondary" disabled={loading || busy} onClick={() => void store.refresh()}>{loading ? "Hämtar…" : "Hämta senaste värden"}</button>
      </>}
      {!connected && !key && <>
        <p>Webbappen läser inte Hälsa direkt. Använd Health Auto Export på iPhone eller bygg en egen genväg. Tredjepartsappen kan kräva abonnemang. Du bestämmer vilka värden som skickas.</p>
        <button type="button" className="primary" disabled={busy || offline} onClick={connect}>Koppla Apple Hälsa</button>
      </>}
      {key && <div className="guide">
        <h3>Koppla telefonen</h3>
        <p>Öppna <a href="https://apps.apple.com/se/app/id1115567069" target="_blank" rel="noreferrer">Health Auto Export</a> en gång och tillåt de mätvärden du vill läsa. Tryck sedan på båda knapparna här på din iPhone. Varje knapp skapar en färdig export, och nyckeln följer med.</p>
        <div className="export-links">
          <a className="secondary" href={exportLink(endpoint(), false, key)}>1. Koppla hälsomått</a>
          <a className="secondary" href={exportLink(endpoint(), true, key)}>2. Koppla träningspass</a>
        </div>
        <p>Välj <b>Kör nu</b> i exporten om inget händer. Gå tillbaka hit och hämta senaste värden. Har du kvar exporter med en äldre nyckel tar du bort dem i Health Auto Export.</p>
        <h3>Eller fyll i själv</h3>
        <p>Lägg till HTTP-huvudet <b>Authorization</b> med värdet nedan.</p>
        <CopyRow label="URL" value={endpoint()} />
        <CopyRow label="Värde" value={`Bearer ${key}`} />
        <p className="hint">Nyckeln kan lämna värden men inte läsa dem. Den visas bara nu. Dela inte skärmbilder av den.</p>
      </div>}
      <details className="apple-help"><summary>Så får du värden varje morgon</summary>
        <ol>
          <li>Kontrollera att värdena finns i Hälsa på iPhone och att klockan registrerar sömn.</li>
          <li>Slå på bakgrundsuppdatering för Health Auto Export. Telefonen behöver vara upplåst när Hälsa läses. iOS kan skjuta upp en körning.</li>
          <li>För en extra körning efter uppvaknandet kan du i Genvägar välja Automatisering, Tid på dagen och <b>Run Custom Automation</b> för din sparade export. Välj en tid då du brukar ha låst upp telefonen.</li>
          <li>När du öppnar Hälsa här hämtas redan levererade värden. Medan appen är öppen uppdateras de ungefär varannan minut. Om något saknas, prova <b>Kör nu</b> i exportappen.</li>
        </ol>
        <a href="https://help.healthyapps.dev/en/health-auto-export/automations/schedule-automations-using-shortcuts/" target="_blank" rel="noreferrer">Guide till morgonkörningen</a>
      </details>
      <details className="apple-help"><summary>Manuell inställning av exporten</summary>
        <p>Välj REST API, JSON version 2 och datumvalet Standard. Använd adressen och Authorization från kopplingen. Kör varje timme.</p>
        <p>För hälsomått, välj Health Metrics, dagssummering och summerad sömn. Välj de här måtten som du vill använda.</p>
        <p>{metricNames.join(", ")}</p>
        <p>Välj Dietary Water om du redan sparar vatten i Hälsa. Använd helst en logg för all dryck. Om båda innehåller värden används den högsta dagssumman för att undvika dubbletter.</p>
        <p>Skapa en andra export för Workouts utan rutter eller extra metadata. Se till att samma pass inte också skrivs in för hand.</p>
        <a href="https://help.healthyapps.dev/sv/health-auto-export/automations/rest-api/" target="_blank" rel="noreferrer">Instruktioner från Health Auto Export</a>
      </details>
      <details className="apple-help"><summary>Utan exportapp via Genvägar</summary>
        <p>Hämta valda värden med Hitta hälsoprover. Använd en källa per mått för att undvika dubbletter. Summera från midnatt för steg, aktiv energi, träningsminuter och sträcka. Använd senaste mätningen för vikt och vilopuls.</p>
        <p>Skapa en ordlista med fälten du behöver. <code>steps</code>, <code>active_kcal</code>, <code>exercise_min</code>, <code>km</code>, <code>resting_hr</code>, <code>weight</code> (kg), <code>water_ml</code> (dagssumma) och <code>sleep_min</code> (sovtid utan vaken tid). Datum anges som <code>day</code> i formatet ÅÅÅÅ-MM-DD, annars används dagens datum i Sverige.</p>
        <p>Välj Hämta innehåll från URL. Använd samma URL och Authorization som ovan, metod POST och ordlistan som JSON. Kör när telefonen är upplåst.</p>
      </details>
      {connected && !confirm && <div className="key-actions">
        {!key && <button type="button" className="quiet" disabled={busy} onClick={() => setConfirm("new")}>Byt nyckel</button>}
        <button type="button" className="quiet" disabled={busy} onClick={() => setConfirm("off")}>Koppla från</button>
      </div>}
      {confirm && <div className="key-actions">
        <p>{confirm === "new" ? "Den gamla nyckeln slutar fungera direkt. Ta bort de gamla exporterna i Health Auto Export och tryck sedan på båda knapparna som visas här." : "Nya leveranser stoppas. Dina tidigare värden ligger kvar."}</p>
        <button type="button" className="secondary" disabled={busy} onClick={confirm === "new" ? connect : disconnect}>{confirm === "new" ? "Skapa ny nyckel" : "Stoppa leveranser"}</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => setConfirm(null)}>Avbryt</button>
      </div>}
    </section>
  );
}

function Goal({ store, profile, weight }: { store: Store; profile: Profile; weight: number }) {
  const { today } = useStore(store);
  const { form, set, profile: next, error } = useProfileForm(today, profile);
  const submit = (event: FormEvent) => { event.preventDefault(); if (next) store.change({ type: "profile", profile: next }, "Målet är sparat"); };
  return (
    <section className="card wide"><h2>Mål och kropp</h2>
      <form onSubmit={submit}>
        <ProfileFields form={form} set={set} first={false} />
        {next ? <PlanText profile={next} weight={weight} today={today} /> : <p className="notice" role="alert">{error}</p>}
        <button className="primary" disabled={!next}>Spara målet</button>
      </form>
    </section>
  );
}

/** The last number turns what is typed into what is stored: litres to millilitres, hours to minutes. */
const TARGETS = [["kcal", "Energi", "kcal", 1], ["protein", "Protein", "g", 1], ["fluid", "Vätska", "liter", 1000], ["steps", "Steg", "steg", 1], ["sleep", "Sömn", "timmar", 60]] as const;
type Own = Record<(typeof TARGETS)[number][0], string>;
const typed = (profile: Profile) => Object.fromEntries(TARGETS.map(([key, , , factor]) => [key, profile[key] ? kilos(profile[key]! / factor).replace(/\u00a0/g, "") : ""])) as Own;
function Targets({ store, profile, weight }: { store: Store; profile: Profile; weight: number }) {
  const { today } = useStore(store);
  const auto: Plan = makePlan({ ...profile, kcal: null, protein: null, fluid: null, steps: null, sleep: null }, weight, today);
  const [own, setOwn] = useState<Own>(() => typed(profile));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const values = Object.fromEntries(TARGETS.map(([key, , , factor]) => { const value = parse(own[key]); return [key, value === null ? null : value * factor]; }));
    const next = cleanProfile({ ...profile, ...values }, today);
    setOwn(typed(next));
    store.change({ type: "profile", profile: next }, "Dagsmålen är sparade");
  };
  return (
    <section className="card wide"><h2>Egna dagsmål</h2>
      <p>Lämna tomt så räknar appen ut målet.</p>
      <form onSubmit={submit}>
        <div className="grid-2">{TARGETS.map(([key, label, unit, factor]) => (
          <label key={key} className="field">{label}<span className="with-unit"><input inputMode={factor > 1 ? "decimal" : "numeric"} autoComplete="off" value={own[key]} placeholder={kilos(auto[key] / factor)} onChange={event => setOwn({ ...own, [key]: event.target.value })} /><i>{unit}</i></span></label>
        ))}</div>
        <button className="secondary">Spara dagsmålen</button>
      </form>
    </section>
  );
}

export function Settings({ store, state, weight, theme, onTheme, extra }: { store: Store; state: State; weight: number; theme: Theme; onTheme: (theme: Theme) => void; extra?: ReactNode }) {
  const { features } = store.backend;
  const profile = state.profile!;
  const download = async () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await store.backend.export(), null, 2)], { type: "application/json" }));
      Object.assign(document.createElement("a"), { href: url, download: `halsa-${dayOf()}.json` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (cause) { store.say((cause as Error).message); }
  };
  const others = async () => {
    try { await store.backend.logout(true); store.say("Andra enheter är utloggade"); } catch (cause) { store.say((cause as Error).message); }
  };
  return (
    <div className="settings">
      {features.apple && <AppleHealth store={store} state={state} />}
      <DayPreferences />
      {extra}
      <Goal key={`goal-${profile.goalWeight}-${profile.goalDate}`} store={store} profile={profile} weight={weight} />
      <Targets key={`targets-${profile.kcal}`} store={store} profile={profile} weight={weight} />
      <section className="card wide"><h2>Utseende</h2>
        <Choices hidden label="Utseende" options={[{ value: "skymning", label: "Skymning" }, { value: "skog", label: "Skog" }]} value={theme} onChange={onTheme} />
      </section>
      {features.account && <section className="card wide"><h2>Dina uppgifter</h2>
        <p>När AI behövs skickas text eller bild via Lovable till Google. Vid vissa träningsfrågor ingår vikt. Loggen sparar en miniatyr av en godkänd matbild. Snabbval och egna portioner tas bort på enheten när du loggar ut.</p>
        <p>Schemat och ditt lilla steg sparas bara här och rensas vid utloggning. Spara en separat kopia av tiderna i Mitt schema innan du loggar ut eller byter telefon. Ditt mående sparas i din privata hälsologg.</p>
        <details><summary>Byt lösenord</summary>
          <PasswordForm fresh label="Nytt lösenord" action="Spara lösenordet" busyText="Sparar…" onSend={password => store.setPassword(password)} />
        </details>
        <div className="stack">
          <button type="button" className="secondary" onClick={() => void download()}>Ladda ner hälsologgen</button>
          <button type="button" className="secondary" onClick={() => void others()}>Logga ut andra enheter</button>
          <button type="button" className="quiet" onClick={() => void store.logout()}>Logga ut</button>
        </div>
      </section>}
    </div>
  );
}
