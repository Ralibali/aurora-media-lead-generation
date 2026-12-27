import { useState, type ReactNode } from "react";
import { ArrowRight, CalendarDays, Check, ChevronRight, Clock3, CloudOff, HeartHandshake, HeartPulse, Moon, Sunrise, Watch } from "lucide-react";
import { addDays, format, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { encouragement, steps as smallSteps, todaysChoice, type Choice } from "./companion";
import { MoodPicker } from "./Editor";
import { modes, type Override, type Rhythm } from "./rhythm";
import type { Slot, WorkDay } from "./roster";
import { signals } from "./signals";
import { SignalList } from "./SignalList";
import type { Slept } from "./sleepPlan";
import { appleSleep } from "./sleepImport";
import { SleepRow } from "./SleepView";
import { Support } from "./Support";
import { SyncSheet } from "./Sync";
import { contact, dayGuide, defaults, matchTopic, sources, topics, type Routine, type Topic } from "./daily";
import { recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { capital, duration, litres, shortDate, weekday } from "./time";
import { MOODS, Sheet, Weather } from "./ui";

export function DayPreferences() {
  const [routine, setRoutine] = useState(() => recall<Routine>("routine") ?? defaults);
  function set(patch: Partial<Routine>) {
    const next = { ...routine, ...patch };
    setRoutine(next); remember("routine", next);
  }
  return <section className="card wide routine">
    <h2>Din dygnsrytm</h2>
    <p>Din morgon börjar när du vaknar, även på eftermiddagen. Hälsa följer din sömn och dina bekräftade pass. Under Min rytm kan du ställa om när planerna ändras.</p>
    <label className="check-routine"><input type="checkbox" checked={!!routine.useClock} onChange={e => set({ useClock: e.target.checked })} /> Använd en vanlig starttid när sömn saknas</label>
    {routine.useClock && <label className="field">Vanlig tid att vakna<input type="time" value={routine.wake} onChange={e => { if (e.target.value) set({ wake: e.target.value }); }}/></label>}
    <label className="check-routine"><input type="checkbox" checked={routine.drinkTips} onChange={e => set({ drinkTips: e.target.checked })} /> Visa tips om dryck</label>
    <p className="hint">Inställningen sparas på den här enheten. Om du har en ordinerad vätskegräns, följ den och stäng av tips om dryck.</p>
  </section>;
}

function RhythmPicker({ timing, choose, close }: {
  timing: Rhythm; choose: (mode: Override["mode"] | null) => void; close: () => void;
}) {
  return <Sheet title="Min rytm" onClose={close}>
    <p className="care-greeting">{timing.explanation}</p>
    <div className="rhythm-choices">
      <button type="button" aria-pressed={!timing.mode} onClick={() => choose(null)}>Följ sömn och schema automatiskt
        {!timing.mode && <Check size={18}/>}</button>
      {(Object.keys(modes) as Override["mode"][]).map(mode => <button key={mode} type="button"
        aria-pressed={timing.mode === mode} onClick={() => choose(mode)}>
        {modes[mode]}{timing.mode === mode && <Check size={18}/>}
      </button>)}
    </div>
    <p className="hint">Valet gäller bara råden på den här enheten. Automatiken tar över när du börjar ett nytt pass eller en senare tid för uppvaknande registreras. Annars släpper valet efter 12 timmar, eller 20 timmar om du valde att du nyss vaknat.</p>
    <p className="hint">Du kan byta när du vill. Mätvärden och måltider ligger kvar på sina kalenderdatum.</p>
  </Sheet>;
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

/** What is needed first comes first: how it feels, then the day itself (`first`), the shifts, the cards (`children`) and advice last. */
export function DayStart({ state, store, plan, base, total, work, rows, onSchedule, onFeel, quiet, toggle, onSettings, onLog, onWater, first, children }: {
  first: ReactNode; children: ReactNode;
  base: Plan; work: WorkDay; rows: Slot[]; onSchedule: () => void; onFeel: (level: number) => void; quiet: boolean; toggle: () => void;
  state: State; store: Store; plan: Plan; total: Totals; onSettings: () => void; onLog: () => void; onWater: () => void;
}) {
  const { offline, now } = useStore(store);
  const [sync, setSync] = useState<"all" | "sleep" | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [question, setQuestion] = useState("");
  const [miss, setMiss] = useState(false);
  const [override, setOverride] = useState(() => recall<Override>("rhythm"));
  const [rhythmOpen, setRhythmOpen] = useState(false);
  const choose = (mode: Override["mode"] | null) => {
    const value = mode ? { mode, at: now } : null;
    setOverride(value); setRhythmOpen(false);
    if (!remember("rhythm", value)) store.say("Valet gäller tills du lämnar sidan.");
  };
  const guide = dayGuide(state, total, plan, new Date(now), recall<Routine>("routine") ?? defaults, work, override);
  const care = encouragement({ now: new Date(now), work, timing: guide.timing, morning: guide.morning, median: guide.median, today: total, history: state.totals });
  const [support, setSupport] = useState(false);
  const [choice, setChoice] = useState(() => todaysChoice(recall<Choice>("companion"), state.day));
  const save = (c: Choice | null) => {
    setChoice(c);
    if (!remember("companion", c)) store.say("Kunde bara spara valet för den här stunden.");
  };
  const { primary } = guide;
  const current = guide.cards[topic ?? primary.topic];
  const [name, url] = sources[current.source];
  const pick = (t: Topic | null) => { setTopic(t); setMiss(false); setQuestion(""); };
  const again = () => { pick(null); setSync("all"); };
  const showSleep = () => { pick(null); setSync("sleep"); };
  const slept: Slept[] = state.entries.filter(e => e.kind === "sleep" && e.body.to && e.body.minutes)
    .map(e => ({ to: +new Date(`${e.day}T${e.body.to}:00`), minutes: e.body.minutes! }));
  // A tap on "Jag vaknade nyss" changes the greeting. It never proves a full sleep.
  const steps = state.totals.find(t => t.day === addDays(state.day, -1))?.steps;
  const pulse = state.dayRow?.resting_hr;
  const TitleIcon = guide.morning ? Sunrise : HeartPulse;
  const link = contact(state, new Date(now));
  const felt = MOODS.find(({ level }) => level === total.mood), [asking, setAsking] = useState(false);
  // On a heavy day the way to support stands at the top. Otherwise it waits among the advice.
  const raised = care.low || quiet;
  const actions = <div className="care-actions">
    <button type="button" className="care-open" onClick={() => setSupport(true)}><HeartHandshake size={18}/> En stund för mig</button>
    <button type="button" className="quiet" aria-pressed={quiet} onClick={toggle}>{quiet ? "Visa mål" : "Lugn vy"}</button>
  </div>;
  return <>
    <section className="day-start" aria-label="Din dag">
      <header>
        <h2><TitleIcon size={21}/>{guide.greeting}</h2>
        {store.backend.features.apple && <button className="contact-chip" type="button" onClick={again} aria-label={offline ? "Utan kontakt" : link}>
          {offline ? <CloudOff size={16}/> : <Watch size={16}/>}{offline ? "Utan kontakt" : capital(link.replace("Kontakt ", "").replace("kl. ", ""))}<ChevronRight size={14}/>
        </button>}
      </header>
      <p className="care-greeting" aria-live="polite">{care.words}</p>
      <SignalList found={signals({ state, total, plan: base, rows, now: new Date(now) })} day={state.day} quiet={quiet} />
      <section id="feel-today" aria-label="Mående">
        {felt && !asking ? <button type="button" className="felt" onClick={() => setAsking(true)}><Weather level={felt.level} size={28}/><span>Det känns {felt.label.toLowerCase()}</span><small>Ändra</small></button>
          : <><h3>Hur mår du just nu?</h3><MoodPicker value={total.mood} onPick={level => { setAsking(false); onFeel(level); }} /></>}
      </section>
      {raised && actions}
      {choice && <div className="small-step" aria-live="polite">
        <button type="button" onClick={() => setSupport(true)}>
          <strong>{choice.done ? "Fint att du gav dig den stunden." : "Mitt lilla steg"}<ChevronRight size={16}/></strong>
          <span>{smallSteps[choice.step]}</span>
        </button>
        <button className="quiet" type="button" onClick={() => save({ ...choice, done: !choice.done })}>
          {choice.done ? "Ångra" : <><Check size={16}/> Det gjorde jag</>}
        </button>
      </div>}
    </section>
    {!quiet && first}
    <section className="day-start plain" aria-label="Schema och sömn">
      <button type="button" className="my-shift" onClick={onSchedule}>
        <CalendarDays size={21}/><span><strong>Mitt schema{guide.timing.mode && " · planerade tider"}</strong><b>{work.main}</b><small>{work.detail}</small></span><ChevronRight size={18}/>
      </button>
      {rows.length > 0 && <SleepRow store={store} profile={state.profile!} plan={base} rows={rows} slept={slept} now={now} onSchedule={onSchedule} />}
    </section>
    {!quiet && children}
    <section className="day-start plain" aria-label="Råd för dagen">
      <button type="button" className="rhythm-line" onClick={() => setRhythmOpen(true)}>
        <Clock3 size={17}/><b>Min rytm</b><span>{guide.timing.label}</span><ChevronRight size={16}/>
      </button>
      {quiet ? <p className="quiet-hint">Dagens siffror och mål är undanlagda. Du kan visa dem igen när du vill.</p> : <>
      <div className="reading-strip">
        <button type="button" aria-label="Visa registrerad sömn" onClick={() => state.apple.connected ? showSleep() : pick("sleep")}><span><Moon size={13}/> Sömn</span><strong>{total.sleep ? duration(total.sleep) : state.apple.connected ? "Väntar" : "Saknas"}</strong></button>
        <button type="button" onClick={() => pick("watch")}><span>Vilopuls</span><strong>{pulse ? `${pulse} bpm` : "Saknas"}</strong></button>
        <button type="button" onClick={() => pick(guide.morning ? "move" : "water")}><span>{guide.morning ? "Steg igår" : "Dryck i dag"}</span><strong>{guide.morning ? steps ? format(steps) : "Saknas" : total.fluid ? `${litres(total.fluid)} l` : "Ej loggat"}</strong></button>
      </div>
      <button type="button" className="daily-tip" onClick={() => pick(primary.topic)}>
        <b>{primary.title}</b><span>{primary.tip}</span>
        <strong>Min dag och fler råd <ArrowRight size={16}/></strong>
      </button>
      </>}
      {!raised && actions}
    </section>
    {sync && <SyncSheet store={store} state={state} sleepFirst={sync === "sleep"} onClose={() => setSync(null)} onSettings={() => { setSync(null); onSettings(); }} />}
    {rhythmOpen && <RhythmPicker timing={guide.timing} choose={choose} close={() => setRhythmOpen(false)}/>}
    {support && <Support day={state.day} guide={care} choice={choice} save={save} close={() => setSupport(false)}/>}
    {topic && <Sheet title="Min dag" onClose={() => pick(null)} tall>
      <div className="meal-chips choice-topics">{(Object.keys(topics) as Topic[]).map(t =>
        <button type="button" key={t} aria-pressed={t === topic} onClick={() => pick(t)}>{topics[t]}</button>)}</div>
      <form className="guide-search" onSubmit={event => {
        event.preventDefault();
        const match = matchTopic(question);
        if (match === "schedule") { pick(null); onSchedule(); }
        else if (match === "support") { pick(null); setSupport(true); }
        else if (match) pick(match);
        else setMiss(true);
      }}>
        <label className="field">Fråga din logg
          <span><input type="search" maxLength={140} value={question} placeholder="Hur sov jag i natt?" onChange={e => setQuestion(e.target.value)} />
            <button type="submit" className="round" disabled={!question.trim()} aria-label="Visa svar"><ArrowRight size={18}/></button></span>
        </label>
        <small>Du kan även fråga om schemat eller be om pepp. Inga uppgifter skickas till AI.</small>
      </form>
      {miss ? <p role="status">Jag kan bara visa vardagsråd utifrån loggen. Välj ett ämne ovan. Kontakta vården för en bedömning av symtom.</p> :
        <article className="reading" aria-live="polite">
          <h3>{current.title}</h3>
          <p>{current.why}</p>
          {topic === "sleep" && state.apple.connected && <button type="button" className="secondary" onClick={showSleep}>
            {appleSleep(state) ? "Visa sömnen från Apple Hälsa" : "Kontrollera sömn från iPhone"}
          </button>}
          <p className="next-action">{current.tip}</p>
          {topic === "water" && <p className="hint">Behovet varierar. Mat bidrar också med vätska. Följ alltid personliga råd från vården.</p>}
          <a target="_blank" rel="noreferrer" href={url}>{name}</a>
          <Recent state={state} topic={topic} />
          {topic === "meal" && <button type="button" className="primary" onClick={() => { pick(null); onLog(); }}>Beskriv en måltid</button>}
          {topic === "water" && <button type="button" className="secondary" onClick={() => { pick(null); onWater(); }}>Jag drack 2 dl vatten</button>}
          {topic === "mood" && <button type="button" className="secondary" onClick={() => { pick(null); document.getElementById("feel-today")?.scrollIntoView({ block: "center" }); }}>Markera hur jag mår</button>}
        </article>}
      {store.backend.features.apple && <div className="day-sync">
        <p>{link}.{offline ? " Visar den sparade kopian." : ""}</p>
        <button type="button" className="quiet" onClick={again}>Hämta och se alla värden från telefonen <ChevronRight size={16}/></button>
      </div>}
    </Sheet>}
  </>;
}
