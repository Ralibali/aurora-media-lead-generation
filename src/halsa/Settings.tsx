// Goal, daily targets, Apple Health, looks and the owner's own data.
import { useState, type FormEvent, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { cleanProfile, makePlan, type Plan, type Profile, type State } from "../../supabase/functions/halsa/model.ts";
import { endpoint } from "./backend";
import { PasswordForm, PlanText, ProfileFields, useProfileForm } from "./Setup";
import { useStore, type Store } from "./store";
import { dayOf, fullDate, kilos, timeOf } from "./time";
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
  const { view } = useStore(store);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const { connected, last } = state.apple;
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); } catch (cause) { store.say((cause as Error).message); } finally { setBusy(false); }
  };
  const connect = () => run(async () => { setKey(await store.backend.appleKey()); });
  const disconnect = () => run(async () => { await store.backend.appleOff(view); setKey(""); await store.refresh(); store.say("Apple Hälsa är frånkopplad"); });
  return (
    <section className="card wide">
      <h2>Apple Hälsa och Apple Watch</h2>
      <p>{connected || key ? last ? `Senaste leveransen kom ${dayOf(new Date(last)) === dayOf() ? `idag ${timeOf(last)}` : fullDate(dayOf(new Date(last)))}.` : "Nyckeln är klar. Väntar på första leveransen."
        : "Steg, sömn, vikt, energi och träningspass från klockan kommer in av sig själva när du har kopplat telefonen."}</p>
      {!key && <button type="button" className={connected ? "secondary" : "primary"} disabled={busy} onClick={connect}>{connected ? "Gör en ny nyckel" : "Koppla Apple Hälsa"}</button>}
      {key && <div className="guide">
        <p>En webbapp får inte läsa Hälsa själv. Appen Health Auto Export skickar värdena hit. Automatisk sändning ingår i dess Premium, som går att prova gratis i sju dagar.</p>
        <ol>
          <li>Hämta <a href="https://apps.apple.com/se/app/id1115567069" target="_blank" rel="noreferrer">Health Auto Export</a> och ge den läsrätt till Hälsa.</li>
          <li>Skapa en ny automation. Välj <b>REST API</b> och formatet <b>JSON</b>.</li>
          <li>Klistra in adressen: <CopyRow label="URL" value={endpoint()} /></li>
          <li>Lägg till en HTTP-header med namnet <b>Authorization</b> och det här värdet: <CopyRow label="Värde" value={`Bearer ${key}`} /></li>
          <li>Välj datatypen <b>Health Metrics</b> och markera Step Count, Active Energy, Apple Exercise Time, Walking + Running Distance, Resting Heart Rate, Weight och Sleep Analysis.</li>
          <li>Välj datumintervall <b>Default</b>, slå på <b>Summarize Data</b> och gruppera per <b>dag</b>.</li>
          <li>Sätt synkningen till varje timme, spara och tryck <b>Run Now</b>.</li>
          <li>Gör en automation till med samma adress och header, men med datatypen <b>Workouts</b>. Låt Route Data vara av.</li>
        </ol>
        <p className="hint">Nyckeln visas bara nu. Den kan lämna värden men inte läsa dem. iPhone släpper ut hälsodata först när skärmen är upplåst, så värdena kommer när du använder telefonen.</p>
        <details><summary>Hellre en egen genväg i appen Genvägar</summary>
          <p>Skicka en POST till samma adress med samma header och en JSON-ordlista. Använd de fält du vill: <code>steps</code>, <code>active_kcal</code>, <code>exercise_min</code>, <code>resting_hr</code>, <code>weight</code>, <code>sleep_hours</code> och <code>day</code> (ÅÅÅÅ-MM-DD, annars gäller idag).</p>
        </details>
      </div>}
      {connected && <button type="button" className="quiet" disabled={busy} onClick={disconnect}>Koppla från</button>}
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
      {extra}
      <Goal key={`goal-${profile.goalWeight}-${profile.goalDate}`} store={store} profile={profile} weight={weight} />
      <Targets key={`targets-${profile.kcal}`} store={store} profile={profile} weight={weight} />
      <section className="card wide"><h2>Utseende</h2>
        <Choices hidden label="Utseende" options={[{ value: "skymning", label: "Skymning" }, { value: "skog", label: "Skog" }]} value={theme} onChange={onTheme} />
      </section>
      {features.account && <section className="card wide"><h2>Dina uppgifter</h2>
        <p>Loggen öppnas bara med ditt lösenord. Fotona du tar sparas inte, bara en liten miniatyr.</p>
        <details><summary>Byt lösenord</summary>
          <PasswordForm fresh label="Nytt lösenord" action="Spara lösenordet" busyText="Sparar…" onSend={password => store.setPassword(password)} />
        </details>
        <div className="stack">
          <button type="button" className="secondary" onClick={() => void download()}>Ladda ner allt</button>
          <button type="button" className="secondary" onClick={() => void others()}>Logga ut andra enheter</button>
          <button type="button" className="quiet" onClick={() => void store.logout()}>Logga ut</button>
        </div>
      </section>}
    </div>
  );
}
