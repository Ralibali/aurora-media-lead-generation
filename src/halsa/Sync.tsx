// What the phone has sent, and a clear answer when the owner asks for the latest.
import { useEffect, useRef, useState } from "react";
import { Check, CloudOff, RefreshCw, Smartphone } from "lucide-react";
import type { State } from "../../supabase/functions/halsa/model.ts";
import { contact } from "./daily";
import { EXPORT_APP } from "./exportLinks";
import { GROUP_NAMES, markSeen, missing, newsSince, readings, seenBefore, type News, type Reading } from "./readings";
import { useStore, type Store } from "./store";
import { dayName, duration, longDate, timeOf } from "./time";
import { appleSleep } from "./sleepImport";
import { Sheet } from "./ui";

export function ReadingList({ known }: { known: Reading[] }) {
  const groups = (Object.keys(GROUP_NAMES) as Reading["group"][]).map(group => [group, known.filter(reading => reading.group === group)] as const).filter(([, rows]) => rows.length > 0);
  return <>{groups.map(([group, rows]) => (
    <section key={group} className="reading-group">
      <h3>{GROUP_NAMES[group]}</h3>
      <dl>{rows.map(({ key, label, value }) => <div key={key}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  ))}</>;
}

function SleepReceipt({ state, focus, offline }: { state: State; focus: boolean; offline: boolean }) {
  const sleep = appleSleep(state);
  const own = state.entries.some(e => e.kind === "sleep" && e.source !== "apple");
  const others = state.entries.some(e => e.source === "apple") || !!state.dayRow;
  if (sleep) {
    const details = [sleep.core && `Bassömn ${duration(sleep.core)}`, sleep.deep && `Djup ${duration(sleep.deep)}`,
      sleep.rem && `REM ${duration(sleep.rem)}`, sleep.awake && `Vaken ${duration(sleep.awake)}`].filter(Boolean);
    return <section className="sync-answer sleep-receipt" role="status">
      <strong><Check size={19}/> Sömn sparad från Apple Hälsa</strong>
      <b>{longDate(state.day)} · {duration(sleep.minutes!)}</b>
      {sleep.to && <p>{sleep.from ? `${sleep.from}–${sleep.to}` : `Slutade ${sleep.to}`}</p>}
      {details.length > 0 && <p>{details.join(" · ")}</p>}
      {offline && <small>Visar den sparade kopian.</small>}
    </section>;
  }
  return <section className="sync-help sleep-receipt">
    <strong role="status">Väntar på sömn för {longDate(state.day)}</strong>
    <p>{offline ? "Du är offline. Jag hämtar igen när du får kontakt." :
      own ? "Du har en egen sömnpost. Ingen sömn från Apple Hälsa finns sparad för dagen." :
      others ? "Andra värden finns i loggen. Sömnen sparas automatiskt när den kommer från iPhone." :
      "Sömnen sparas automatiskt när iPhone skickar den. Du behöver inte fylla i några tider."}</p>
    <details open={focus}>
      <summary>Kontrollera sömn på iPhone</summary>
      <ol>
        <li>Öppna <b>Hälsa → Sömn</b>. Om tiden saknas där, kontrollera <b>Watch → Sömn → Spåra sömnen med Apple Watch</b>.</li>
        <li>I Hälsa, tryck på profilbilden och välj <b>Appar → Health Auto Export</b>. Tillåt läsning av <b>Sömn</b>.</li>
        <li>Öppna <b>Hälsa · Min dag</b> eller <b>Hälsa · Sömn</b> i Health Auto Export. Kontrollera att <b>Sleep Analysis</b> ingår, att sömnen summeras per dag och att klockan är tillåten som källa.</li>
        <li>Spara med automatiken på. Tryck <b>Kör nu</b> en gång med telefonen upplåst och gå tillbaka hit. Behåll nyckeln.</li>
      </ol>
      <a className="secondary" href={EXPORT_APP}>Öppna Health Auto Export</a>
      <p className="hint">För äldre sömn kan du välja Manuell uppladdning i samma export och ange perioden. iOS styr när nästa körning blir av.</p>
    </details>
  </section>;
}

interface Answer { at: number; ok: boolean; news: News[]; first: boolean }
/** The answer names these first. The whole list lies below it. */
const LEAD = 6;
/** Older than this, the phone has probably more to give than it has sent. */
const FRESH = 45 * 60_000;

export function SyncPanel({ store, state, sleepFirst = false }: { store: Store; state: State; sleepFirst?: boolean }) {
  const { today, now, offline } = useStore(store);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const known = readings(state), gone = missing(known), last = state.apple.last ? Date.parse(state.apple.last) : null;
  const day = dayName(state.day, today).toLowerCase();
  const fetchNow = async () => {
    setBusy(true); setAnswer(null);
    const seen = seenBefore(state);
    // Half a second at least, so that the press is seen to do something.
    const [ok] = await Promise.all([store.fetchNow(), new Promise(done => setTimeout(done, 500))]);
    const fresh = store.get().state;
    if (!alive.current) return;
    setBusy(false);
    if (!fresh) return;
    setAnswer({ at: Date.now(), ok, news: ok ? newsSince(seen, fresh) : [], first: !Object.keys(seen.values).length });
    if (ok) markSeen(fresh);
  };
  const old = last === null || now - last > FRESH;

  const receipt = <SleepReceipt state={state} focus={sleepFirst} offline={offline} />;
  return <div className="sync">
    {sleepFirst && receipt}
    <button type="button" className="primary" disabled={busy} onClick={() => void fetchNow()}>
      {busy ? <><i className="thinking" aria-hidden="true"><b /><b /><b /></i> Hämtar…</> : <><RefreshCw size={18} /> Hämta senaste värden</>}
    </button>
    <div role="status">
      {answer && <div className={answer.ok ? "sync-answer" : "sync-answer failed"}>
        <strong>{answer.ok ? <Check size={20} /> : <CloudOff size={20} />}{answer.ok ? `Hämtat kl. ${timeOf(new Date(answer.at))}` : "Fick ingen kontakt med servern"}</strong>
        {!answer.ok ? <p>Du ser det som sparades senast. Kontrollera nätet och försök igen.</p>
          : !answer.news.length ? <p>Inget nytt från telefonen sedan du tittade förra gången.</p>
          : <>
            <p>{answer.first ? `${answer.news.length} värden har kommit in för ${day}.` : answer.news.length === 1 ? `Ett nytt värde för ${day}.` : `${answer.news.length} nya värden för ${day}.`}</p>
            <ul>{answer.news.slice(0, LEAD).map(({ key, label, value, before }) => <li key={key}><span>{label}</span><b>{value}</b>{before && <small>förut {before}</small>}</li>)}</ul>
            {answer.news.length > LEAD && <p>Alla finns i listan längre ner.</p>}
          </>}
      </div>}
    </div>
    <p className="sync-last"><Smartphone size={17} />{last === null ? contact(state, new Date(now)) : `Telefonen skickade senast ${dayName(dayFrom(last), today).toLowerCase()} kl. ${timeOf(new Date(last))}${now - last > 60_000 ? `, för ${ago(now - last)} sedan` : ""}.`}</p>
    {!sleepFirst && receipt}
    {old && !sleepFirst && appleSleep(state) && <div className="sync-help">
      <p>Appen visar det som telefonen redan har skickat. Så skickar du nya värden nu:</p>
      <ol><li>Öppna Health Auto Export.</li><li>Välj <b>Hälsa · Min dag</b> och tryck <b>Kör nu</b>.</li><li>Gå tillbaka hit och hämta igen.</li></ol>
      <a className="secondary" href={EXPORT_APP}>Öppna Health Auto Export</a>
    </div>}
    {gone.length > 0 && <p className="hint">Saknas för {day}: {gone.join(", ")}. Saknade värden räknas inte som noll.</p>}
    {known.length > 0 && <details className="sync-all" open={known.length < 7}><summary>Alla värden för {day} ({known.length})</summary><ReadingList known={known} /></details>}
  </div>;
}
const dayFrom = (ms: number) => { const date = new Date(ms); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
const ago = (ms: number) => ms > 48 * 3_600_000 ? `${Math.floor(ms / 86_400_000)} dagar` : ms > 3_600_000 ? duration(Math.round(ms / 3_600_000) * 60) : duration(ms / 60_000);

export function SyncSheet({ store, state, onClose, onSettings, sleepFirst = false, onManual }: {
  store: Store; state: State; onClose: () => void; onSettings: () => void; sleepFirst?: boolean; onManual?: () => void;
}) {
  useEffect(() => {
    if (sleepFirst && store.get().signedIn && !store.get().loading) void store.refresh();
  }, [store, sleepFirst]);
  return <Sheet title={sleepFirst ? "Sömn från iPhone" : "Från iPhone och klockan"} onClose={onClose} tall>
    {state.apple.connected ? <SyncPanel store={store} state={state} sleepFirst={sleepFirst} /> : <p>Koppla Apple Hälsa, så fylls sömn, puls, steg och träning i av sig själva.</p>}
    <button type="button" className={state.apple.connected ? "quiet" : "primary"} onClick={onSettings}>{state.apple.connected ? "Inställningar för Apple Hälsa" : "Koppla Apple Hälsa"}</button>
    {onManual && !appleSleep(state) && <button type="button" className="quiet" onClick={onManual}>Skriv in sömn själv</button>}
  </Sheet>;
}
