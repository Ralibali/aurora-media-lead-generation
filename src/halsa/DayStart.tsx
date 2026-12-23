import { useState } from "react";
import { ArrowRight, ChevronRight, CloudOff, HeartPulse, Moon, RefreshCw, Sunrise, Watch } from "lucide-react";
import { addDays, format, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { contact, dayGuide, defaults, matchTopic, sources, topics, type Routine, type Topic } from "./daily";
import { recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { duration, litres, shortDate, weekday } from "./time";
import { Sheet } from "./ui";

export function DayPreferences() {
  const [routine, setRoutine] = useState(() => recall<Routine>("routine") ?? defaults);
  function set(patch: Partial<Routine>) {
    const next = { ...routine, ...patch };
    setRoutine(next); remember("routine", next);
  }
  return <section className="card wide routine">
    <h2>Din dygnsrytm</h2>
    <p>Morgonvyn utgår från när du vaknade enligt Apple Hälsa. Annars används tiden nedan. Du kan ändra den inför ett nattpass.</p>
    <label className="field">Vanlig tid att vakna<input type="time" value={routine.wake} onChange={e => { if (e.target.value) set({ wake: e.target.value }); }}/></label>
    <label className="check-routine"><input type="checkbox" checked={routine.drinkTips} onChange={e => set({ drinkTips: e.target.checked })} /> Visa tips om dryck</label>
    <p className="hint">Inställningen sparas på den här enheten. Om du har en ordinerad vätskegräns, följ den och stäng av tips om dryck.</p>
  </section>;
}

function Recent({ state, topic }: { state: State; topic: Topic }) {
  const metric = {
    sleep: ["Sömn", (d: Totals) => d.sleep, duration],
    move: ["Steg", (d: Totals) => d.steps, (n: number) => format(n)],
    water: ["Dryck", (d: Totals) => d.fluid, (n: number) => `${litres(n)} l`],
    meal: ["Protein", (d: Totals) => d.logged ? d.protein : 0, (n: number) => `${format(n)} g`],
    mood: ["Mående", (d: Totals) => d.mood ?? 0, (n: number) => `${n}/5`],
    watch: ["Vilopuls", (d: Totals) => d.resting ?? 0, (n: number) => `${n} bpm`],
  } as const;
  const [label, read, show] = metric[topic];
  const days = state.totals.filter(d => d.day < state.day && d.day >= addDays(state.day, -7));
  const values = days.map(read);
  const max = Math.max(...values);
  if (!max) return null;
  return <details className="recent">
    <summary>{label} de senaste sju avslutade dagarna</summary>
    {days.map((d, i) => <div key={d.day}>
      <span>{weekday(d.day).slice(0, 3)} {shortDate(d.day)}</span>
      <span className="spark-line"><i style={{ width: `${values[i] * 100 / max}%` }}/></span>
      <span>{values[i] ? show(values[i]) : "–"}</span>
    </div>)}
    <p className="hint">Streck betyder att inget positivt värde finns i loggen. Dagar kan sakna registreringar.</p>
  </details>;
}

export function DayStart({ state, store, plan, total, onSettings, onLog, onWater }: {
  state: State; store: Store; plan: Plan; total: Totals; onSettings: () => void; onLog: () => void; onWater: () => void;
}) {
  const { loading, offline, now } = useStore(store);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [question, setQuestion] = useState("");
  const [miss, setMiss] = useState(false);
  const guide = dayGuide(state, total, plan, new Date(now), recall<Routine>("routine") ?? defaults);
  const { primary } = guide;
  const current = guide.cards[topic ?? primary.topic];
  const [name, url] = sources[current.source];
  const pick = (t: Topic | null) => { setTopic(t); setMiss(false); setQuestion(""); };
  const again = () => { pick(null); onSettings(); };
  const steps = state.totals.find(t => t.day === addDays(state.day, -1))?.steps;
  const pulse = state.dayRow?.resting_hr;
  const TitleIcon = guide.morning ? Sunrise : HeartPulse;
  const link = contact(state, new Date(now));
  return <>
    <section className="day-start" aria-label="Din dag">
      <header>
        <h2><TitleIcon size={21}/>{guide.greeting}</h2>
        {store.backend.features.apple && <button className="contact-chip" type="button" onClick={again}>
          {offline ? <CloudOff size={16}/> : <Watch size={16}/>}{offline ? "Utan kontakt" : link}<ChevronRight size={14}/>
        </button>}
      </header>
      <div className="reading-strip">
        <button type="button" onClick={() => pick("sleep")}><span><Moon size={13}/> I natt</span><strong>{total.sleep ? duration(total.sleep) : "Saknas"}</strong></button>
        <button type="button" onClick={() => pick("watch")}><span>Vilopuls</span><strong>{pulse ? `${pulse} bpm` : "Saknas"}</strong></button>
        <button type="button" onClick={() => pick(guide.morning ? "move" : "water")}><span>{guide.morning ? "Steg igår" : "Dryck i dag"}</span><strong>{guide.morning ? steps ? format(steps) : "Saknas" : total.fluid ? `${litres(total.fluid)} l` : "Ej loggat"}</strong></button>
      </div>
      <button type="button" className="daily-tip" onClick={() => pick(primary.topic)}>
        <b>{primary.title}</b><span>{primary.tip}</span>
        <strong>Min dag och fler råd <ArrowRight size={16}/></strong>
      </button>
    </section>
    {topic && <Sheet title="Min dag" onClose={() => pick(null)} tall>
      <div className="meal-chips choice-topics">{(Object.keys(topics) as Topic[]).map(t =>
        <button type="button" key={t} aria-pressed={t === topic} onClick={() => pick(t)}>{topics[t]}</button>)}</div>
      <form className="guide-search" onSubmit={event => {
        event.preventDefault();
        const match = matchTopic(question);
        if (match) pick(match);
        else setMiss(true);
      }}>
        <label className="field">Fråga din logg
          <span><input type="search" maxLength={140} value={question} placeholder="Hur sov jag i natt?" onChange={e => setQuestion(e.target.value)} />
            <button type="submit" className="round" disabled={!question.trim()} aria-label="Visa svar"><ArrowRight size={18}/></button></span>
        </label>
        <small>Lokala svar om de sex ämnena ovan. Inga uppgifter skickas till AI.</small>
      </form>
      {miss ? <p role="status">Jag kan bara visa vardagsråd utifrån loggen. Välj ett ämne ovan. Kontakta vården för en bedömning av symtom.</p> :
        <article className="reading" aria-live="polite">
          <h3>{current.title}</h3>
          <p>{current.why}</p>
          <p className="next-action">{current.tip}</p>
          {topic === "water" && <p className="hint">Behovet varierar. Mat bidrar också med vätska. Följ alltid personliga råd från vården.</p>}
          <a target="_blank" rel="noreferrer" href={url}>{name}</a>
          <Recent state={state} topic={topic} />
          {topic === "meal" && <button type="button" className="primary" onClick={() => { pick(null); onLog(); }}>Beskriv en måltid</button>}
          {topic === "water" && <button type="button" className="secondary" onClick={() => { pick(null); onWater(); }}>Jag drack 2 dl vatten</button>}
          {topic === "mood" && <button type="button" className="secondary" onClick={() => { pick(null); document.getElementById("feel-today")?.scrollIntoView({ block: "center" }); }}>Markera hur jag mår</button>}
        </article>}
      {store.backend.features.apple && <div className="day-sync">
        <p>{link}. {offline ? "Visar den sparade kopian." : "Kontakt betyder att telefonen hört av sig. Enskilda värden kan dröja."}</p>
        <button type="button" className="quiet" onClick={again}>Apple Hälsa och synkning <ChevronRight size={16}/></button>
        <button type="button" className="quiet" disabled={loading} onClick={() => void store.refresh()}><RefreshCw size={15}/> Hämta senaste</button>
      </div>}
    </Sheet>}
  </>;
}
