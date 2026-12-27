import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, CircleDot, Settings2, TrendingDown } from "lucide-react";
import { dayTotals, makePlan, weightTrend } from "../../supabase/functions/halsa/model.ts";
import { AddSheet } from "./Editor";
import { Interview } from "./Interview";
import { Journey } from "./Journey";
import { LogSheet, PhotoButton } from "./Log";
import { dayPlan, movement } from "./movement";
import { Settings, type Theme } from "./Settings";
import { ChoosePassword, Login, Welcome } from "./Setup";
import { recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { dayName, longDate } from "./time";
import { Today } from "./Today";
import { MessageBar } from "./ui";

type Tab = "today" | "journey" | "settings";
const THEME_COLOR: Record<Theme, string> = { skymning: "#2a0a1e", skog: "#0d1815" };

export function App({ store, extra }: { store: Store; extra?: ReactNode }) {
  const { state, view, today, signedIn, loading, offline, waiting } = useStore(store);
  const [tab, setTab] = useState<Tab>("today");
  const [log, setLog] = useState<{ file: File | null } | null>(null);
  const [manual, setManual] = useState<"food" | "workout" | "sleep" | null>(null);
  /** The words the interview begins with, or null when it is closed. */
  const [talk, setTalk] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => recall<Theme>("theme") === "skog" ? "skog" : "skymning");
  // A one-time link carries its key after the #, which browsers never send to a server.
  const [link, setLink] = useState(() => /^#valj=(hk_[0-9a-f]{32,64})$/.exec(window.location.hash)?.[1]);
  const dropLink = () => { window.history.replaceState(null, "", window.location.pathname); setLink(undefined); };
  const top = useRef<HTMLElement>(null);

  useEffect(() => store.start(), [store]);
  useEffect(() => {
    if (!signedIn) { setLog(null); setManual(null); setTalk(null); setTab("today"); }
  }, [signedIn]);
  useEffect(() => {
    document.documentElement.dataset.tema = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
    remember("theme", theme);
  }, [theme]);

  const go = (next: Tab) => { setTab(next); window.scrollTo(0, 0); };

  if (link && store.backend.features.account) return <ChoosePassword store={store} link={link} onDone={dropLink} />;
  if (!signedIn) return <><Login store={store} /><MessageBar store={store} /></>;
  if (!state) return (
    <main className="gate" aria-busy={loading}>
      <i className="thinking" aria-hidden="true"><b /><b /><b /></i>
      <p>{offline ? "Ingen kontakt med servern." : "Hämtar din dag…"}</p>
      {offline && <button type="button" className="secondary" onClick={() => void store.refresh()}>Försök igen</button>}
    </main>
  );
  if (store.backend.features.account && !state.hasPassword) return <><ChoosePassword store={store} /><MessageBar store={store} /></>;
  if (!state.profile) return <><Welcome store={store} /><MessageBar store={store} /></>;

  const weight = weightTrend(state.weights).at(-1)?.trend ?? state.profile.startWeight;
  const plan = makePlan(state.profile, weight, today);
  const total = dayTotals(state.day, state.entries, state.dayRow);
  const moved = movement(state.profile, plan, weight, state.entries, state.dayRow);
  const [title, detail] = tab === "today" ? [dayName(view.day, today), longDate(view.day)] : tab === "journey" ? ["Resan", ""] : ["Inställningar", ""];

  return <>
    <header className="top" ref={top}>
      <div><h1>{title}</h1>{detail && <p>{detail}</p>}</div>
      {(offline || waiting > 0) && <span className="status" role="status">{offline ? waiting ? `Utan nät, ${waiting} väntar` : "Utan nät" : "Sparar…"}</span>}
      <button type="button" className="round" aria-label="Inställningar" aria-pressed={tab === "settings"} onClick={() => go(tab === "settings" ? "today" : "settings")}><Settings2 size={21} /></button>
    </header>
    <main className={state.day !== view.day ? "dim" : undefined} aria-busy={state.day !== view.day}>
      {tab === "today" && <Today store={store} state={state} plan={dayPlan(plan, moved.extra)} base={plan} moved={moved} total={total} onSettings={() => go("settings")} onLog={() => setLog({ file: null })} onYear={() => go("journey")} onInterview={(letter = "") => setTalk(letter)} />}
      {tab === "journey" && <Journey store={store} state={state} plan={plan} onInterview={(letter = "") => setTalk(letter)} />}
      {tab === "settings" && <Settings store={store} state={state} weight={weight} theme={theme} onTheme={setTheme} extra={extra} />}
    </main>
    <nav className="dock" aria-label="Huvudmeny">
      <button type="button" className="tab" aria-current={tab === "today" ? "page" : undefined} onClick={() => { void store.open(tab === "today" ? today : view.day); go("today"); }}><CircleDot size={22} />Idag</button>
      <div className="ask">
        <button type="button" onClick={() => setLog({ file: null })}>Skriv här…</button>
        <PhotoButton className="shoot" onPhoto={file => setLog({ file })}><Camera size={22} /><span className="visually-hidden">Ta bild på maten</span></PhotoButton>
      </div>
      <button type="button" className="tab" aria-current={tab === "journey" ? "page" : undefined} onClick={() => go("journey")}><TrendingDown size={22} />Resan</button>
    </nav>
    {log && <LogSheet store={store} file={log.file} onClose={() => setLog(null)} onManual={kind => { setLog(null); setManual(kind); }} />}
    {talk !== null && <Interview store={store} state={state} letter={talk} onClose={() => setTalk(null)} onDone={() => { setTalk(null); go("journey"); }} />}
    {manual && <AddSheet kind={manual} store={store} onClose={() => setManual(null)} onEdit={() => setManual(null)} />}
    <MessageBar store={store} />
  </>;
}
