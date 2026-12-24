// What the phone has sent, and a clear answer when the owner asks for the latest.
import { useEffect, useRef, useState } from "react";
import { Check, CloudOff, RefreshCw, Smartphone } from "lucide-react";
import type { State } from "../../supabase/functions/halsa/model.ts";
import { contact } from "./daily";
import { EXPORT_APP } from "./exportLinks";
import { GROUP_NAMES, markSeen, missing, newsSince, readings, seenBefore, type News, type Reading } from "./readings";
import { useStore, type Store } from "./store";
import { dayName, duration, timeOf } from "./time";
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

interface Answer { at: number; ok: boolean; news: News[]; first: boolean }
/** The answer names these first. The whole list lies below it. */
const LEAD = 6;
/** Older than this, the phone has probably more to give than it has sent. */
const FRESH = 45 * 60_000;

export function SyncPanel({ store, state }: { store: Store; state: State }) {
  const { today, now } = useStore(store);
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

  return <div className="sync">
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
    {(answer || old) && old && <div className="sync-help">
      <p>Appen visar det som telefonen redan har skickat. Så skickar du nya värden nu:</p>
      <ol><li>Öppna Health Auto Export.</li><li>Välj <b>Hälsa · Min dag</b> och tryck <b>Kör nu</b>.</li><li>Gå tillbaka hit och hämta igen.</li></ol>
      <a className="secondary" href={EXPORT_APP}>Öppna Health Auto Export</a>
    </div>}
    {gone.length > 0 && <p className="hint">Saknas för {day}: {gone.join(", ")}. Sömn, HRV och vilopuls kräver att klockan är på, också när du sover.</p>}
    {known.length > 0 && <details className="sync-all" open={known.length < 7}><summary>Alla värden för {day} ({known.length})</summary><ReadingList known={known} /></details>}
  </div>;
}
const dayFrom = (ms: number) => { const date = new Date(ms); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
const ago = (ms: number) => ms > 48 * 3_600_000 ? `${Math.floor(ms / 86_400_000)} dagar` : ms > 3_600_000 ? duration(Math.round(ms / 3_600_000) * 60) : duration(ms / 60_000);

export function SyncSheet({ store, state, onClose, onSettings }: { store: Store; state: State; onClose: () => void; onSettings: () => void }) {
  return <Sheet title="Från iPhone och klockan" onClose={onClose} tall>
    {state.apple.connected ? <SyncPanel store={store} state={state} /> : <p>Koppla Apple Hälsa, så fylls sömn, puls, steg och träning i av sig själva.</p>}
    <button type="button" className={state.apple.connected ? "quiet" : "primary"} onClick={onSettings}>{state.apple.connected ? "Inställningar för Apple Hälsa" : "Koppla Apple Hälsa"}</button>
  </Sheet>;
}
