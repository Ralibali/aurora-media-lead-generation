// One day: the bead ring, then a card for each thing that is tracked.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { addDays, format, sessions, type Entry, type Kind, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { AddSheet, EditSheet, MoodPicker, Rows, toEntry } from "./Editor";
import { BodyCard } from "./BodyCard";
import { SyncSheet } from "./Sync";
import { DayStart } from "./DayStart";
import { DaySteps, YearInvite } from "./DaySteps";
import type { Movement } from "./movement";
import { cleanRoster, workDay, type Slot } from "./roster";
import { Schedule } from "./Schedule";
import { recall, remember } from "./storage";
import { Ring } from "./Ring";
import { useStore, type Store } from "./store";
import { TargetSheet } from "./Target";
import { dayName, duration, kilos, litres, longDate, monday, timeOf } from "./time";
import { parse, Sheet, Stepper } from "./ui";


function Week({ store, schedule, rows }: { store: Store; schedule: (day: string) => void; rows: Slot[] }) {
  const { state, view, today } = useStore(store);
  const start = monday(view.day);
  const nextWeek = addDays(start, 7), sameWeekday = addDays(view.day, 7);
  const nextDay = nextWeek > today ? nextWeek : sameWeekday > today ? today : sameWeekday;
  const logged = new Set(state?.totals.filter(day => day.logged).map(day => day.day));
  const go = (day: string) => day > today ? schedule(day) : void store.open(day);
  return (
    <nav className="week" aria-label="Välj dag">
      <button type="button" className="quiet" aria-label="Veckan före" onClick={() => go(addDays(view.day, -7))}><ChevronLeft size={20} /></button>
      {["M", "T", "O", "T", "F", "L", "S"].map((letter, i) => {
        const day = addDays(start, i);
        return (
          <button key={day} type="button" className={day > today ? "day future" : "day"} aria-current={day === view.day ? "date" : undefined}
            aria-label={`${dayName(day, today)} ${longDate(day)}${day > today ? ", öppna mitt schema" : logged.has(day) ? ", mat loggad" : ""}`} onClick={() => go(day)}>
            <span>{letter}</span><b>{Number(day.slice(8))}</b><i className={day > today && rows.some(s => s.day === day && !s.off) ? "planned" : logged.has(day) ? "on" : ""} />
          </button>
        );
      })}
      <button type="button" className="quiet" aria-label="Veckan efter" onClick={() => go(nextDay)}><ChevronRight size={20} /></button>
    </nav>
  );
}

function Meter({ value, goal, tone }: { value: number; goal: number; tone: string }) {
  return <span className={`meter tone-${tone}`}><i style={{ width: `${Math.min(100, goal ? value / goal * 100 : 0)}%` }} /></span>;
}

function Spark({ points }: { points: { day: string; kg: number }[] }) {
  if (points.length < 2) return null;
  const kilos = points.map(point => point.kg), low = Math.min(...kilos), reach = Math.max(0.6, Math.max(...kilos) - low);
  const path = points.map((point, i) => `${(i / (points.length - 1) * 138 + 3).toFixed(1)},${(30 - (point.kg - low) / reach * 24).toFixed(1)}`);
  const [x, y] = path[path.length - 1].split(",");
  return <svg className="spark" viewBox="0 0 146 36" aria-hidden="true"><polyline points={path.join(" ")} /><circle cx={x} cy={y} r="4" /></svg>;
}

function StepsSheet({ store, onClose, steps }: { store: Store; onClose: () => void; steps: number }) {
  const { view, state } = useStore(store);
  const [text, setText] = useState(String(steps || 5000));
  const value = parse(text);
  return (
    <Sheet title="Steg" onClose={onClose}>
      <div className="fields"><Stepper label="Antal steg" unit="steg" min={0} max={100000} step={500} value={text} onChange={setText} /></div>
      {!state?.apple.connected && store.backend.features.apple && <p className="hint">Koppla Apple Hälsa under Inställningar, så fylls stegen i av sig själva.</p>}
      <button type="button" className="primary" disabled={value === null || value < 0} onClick={() => { store.change({ type: "steps", day: view.day, steps: Math.round(value!) }, "Stegen sparade"); onClose(); }}>Spara stegen</button>
    </Sheet>
  );
}

const GLASSES = [{ ml: 200, label: "2 dl" }, { ml: 330, label: "33 cl" }, { ml: 500, label: "5 dl" }];

/** `plan` is for this day, with movement. `base` is the same every day. */
export function Today({ store, state, plan, base, moved, total, onSettings, onLog, onYear, onInterview }: {
  store: Store; state: State; plan: Plan; base: Plan; moved: Movement; total: Totals; onSettings: () => void; onLog: () => void; onYear: () => void; onInterview: (letter?: string) => void;
}) {
  const [sleepSync, setSleepSync] = useState(false);
  const [target, setTarget] = useState(false);
  const { view, today, now } = useStore(store);
  const [roster, setRoster] = useState(() => cleanRoster(recall<Slot[]>("roster")));
  const [scheduleDay, schedule] = useState<string | null>(null);
  const [quietDay, setQuietDay] = useState(() => recall<string>("quiet-day"));
  const current = view.day === today && state.day === today;
  const quiet = current && quietDay === today;
  const toggle = () => {
    const next = quiet ? null : today;
    setQuietDay(next);
    if (!remember("quiet-day", next)) store.say("Vyn gäller tills du lämnar sidan.");
  };
  const save = (next: Slot[]) => {
    if (!remember("roster", next)) return false;
    setRoster(next); return true;
  };
  const [adding, setAdding] = useState<Exclude<Kind, "task"> | "steps" | null>(null);
  const [editing, setEditing] = useState<Entry | null>(null);
  const of = (kind: Kind) => state.entries.filter(entry => entry.kind === kind);
  const left = plan.kcal - total.kcal, counted = new Set(sessions(state.entries).map(entry => entry.id));
  const meals = state.entries.filter(entry => entry.kind === "food" || (entry.kind === "drink" && entry.body.kcal));
  const night = of("sleep").find(entry => entry.body.minutes === total.sleep && entry.source === "apple") ??
    of("sleep").find(entry => entry.body.minutes === total.sleep) ?? of("sleep")[0];
  const phases = night && (["deep", "rem", "core"] as const).filter(phase => night.body[phase]);
  const known = state.weights.filter(point => point.day <= view.day), weight = known.at(-1);
  const water = (ml: number) => store.save([toEntry({ kind: "drink", body: { title: "Vatten", ml, kcal: 0 }, time: view.day === today ? timeOf() : undefined }, view.day, today)], `${GLASSES.find(glass => glass.ml === ml)!.label} vatten`);
  const feel = (level: number) => {
    const known = of("mood").at(-1);
    // The words the owner wrote stay. A note from the watch or the AI was about the earlier answer.
    const entry = known ? { ...known, body: { ...known.body, note: undefined, level }, source: "manual" as const } : toEntry({ kind: "mood", body: { level } }, view.day, today);
    store.change({ type: "save", entries: [entry] });
  };

  const ring = (
    <Ring
      label={`Mat ${format(total.kcal)} av ${format(plan.kcal)} kcal. Vätska ${litres(total.fluid)} av ${litres(plan.fluid)} liter. ${format(total.steps)} av ${format(plan.steps)} steg. Sömn ${duration(total.sleep)} av ${duration(plan.sleep)}.`}
      values={[
        { tone: "food", value: total.kcal / plan.kcal }, { tone: "fluid", value: total.fluid / plan.fluid },
        { tone: "steps", value: total.steps / plan.steps }, { tone: "sleep", value: total.sleep / plan.sleep },
      ]}>
      <button type="button" className="ring-target" onClick={() => setTarget(true)} aria-label={`${format(Math.abs(left))} kcal ${left < 0 ? "över dagsmålet" : "kvar"}${moved.extra ? `, med ${format(moved.extra)} för rörelse` : ""}. Visa hur målet räknas`}>
        <b className="dots">{format(Math.abs(left))}</b>
        <span>{left < 0 ? "kcal över dagsmålet" : "kcal kvar"}</span>
        <small>{moved.extra ? `+${format(moved.extra)} rörelse` : "Så räknas det"}</small>
      </button>
    </Ring>
  );
  const steps = state.year ? <DaySteps store={store} state={state} year={state.year} plan={base} rows={roster} onYear={onYear} />
    : current && <YearInvite store={store} onStart={onInterview} />;
  const cards = <>
    <div className="cards">
      <section className="card water" aria-label="Vätska">
        <i className="level" style={{ height: `${Math.min(100, total.fluid / plan.fluid * 100)}%` }} aria-hidden="true" />
        <button type="button" className="card-open" onClick={() => setAdding("drink")}>
          <span className="card-name tone-fluid">Vätska</span>
          <b className="dots">{litres(total.fluid)}</b>
          <span className="card-goal">av {litres(plan.fluid)} liter</span>
        </button>
        <div className="glasses">
          {GLASSES.map(({ ml, label }) => <button key={ml} type="button" onClick={() => water(ml)} aria-label={`Lägg till ${label} vatten`}><Plus size={15} />{label}</button>)}
        </div>
      </section>

      <button type="button" className="card" onClick={() => night ? setEditing(night) : state.apple.connected ? setSleepSync(true) : onLog()}>
        <span className="card-name tone-sleep">Sömn</span>
        {total.sleep ? <><span className="hours"><b className="dots">{Math.floor(total.sleep / 60)}</b>h<b className="dots">{total.sleep % 60}</b>min</span>
          <span className="card-goal">{night?.body.from && night.body.to && night.body.minutes === total.sleep ? `${night.body.from} till ${night.body.to}` : `av ${duration(plan.sleep)}`}</span>
          {night?.source === "apple" && <span className="card-goal">Från Apple Hälsa</span>}
          {!!phases?.length && <span className="phases" aria-label={`Djup ${duration(night.body.deep ?? 0)}, REM ${duration(night.body.rem ?? 0)}, kärna ${duration(night.body.core ?? 0)}`}>{phases.map(phase => <i key={phase} className={phase} style={{ flexGrow: night.body[phase] }} />)}</span>}
        </> : <span className="card-empty">{state.apple.connected ? "Kontrollera Apple Hälsa" : "Skriv när du sov"}</span>}
      </button>

      <button type="button" className="card" onClick={() => setAdding("steps")}>
        <span className="card-name tone-steps">Steg</span>
        {total.steps ? <><b className="dots">{format(total.steps)}</b><span className="card-goal">av {format(plan.steps)}</span></> : <span className="card-empty">{state.apple.connected ? "Inga steg ännu" : "Lägg in stegen"}</span>}
      </button>

      <section className="card wide" aria-label="Mat">
        <header><span className="card-name tone-food">Mat</span><span className="card-goal">{format(total.kcal)} av {format(plan.kcal)} kcal</span></header>
        <dl className="macros">
          {([["Protein", total.protein, plan.protein], ["Kolhydrater", total.carbs, plan.carbs], ["Fett", total.fat, plan.fat]] as const).map(([name, value, goal]) => (
            <div key={name}><dt>{name}</dt><dd>{format(value)} <small>av {format(goal)} g</small></dd><Meter value={value} goal={goal} tone="food" /></div>
          ))}
        </dl>
        <Rows entries={meals} onOpen={setEditing} energy />
        <button type="button" className="add" onClick={onLog}><Plus size={18} /> {meals.length ? "Lägg till mer" : "Lägg till dagens första mål"}</button>
      </section>

      <BodyCard state={state} total={total} />

      <button type="button" className="card" onClick={() => setAdding("weight")}>
        <span className="card-name">Vikt</span>
        {weight ? <><b className="dots">{format(weight.kg, 1)}</b>
          <span className="card-goal">{state.profile && weight.kg > state.profile.goalWeight ? `${kilos(weight.kg - state.profile.goalWeight)} kg kvar` : "Målet är nått"}</span>
          <Spark points={known.slice(-14)} />
        </> : <span className="card-empty">Väg dig</span>}
      </button>

      <section className="card" aria-label="Aktivitet">
        <span className="card-name">Aktivitet</span>
        <ul className="sessions">
          {of("workout").map(entry => <li key={entry.id}><button type="button" onClick={() => setEditing(entry)}>{entry.body.title}<small>{format(entry.body.minutes ?? 0)} min{entry.body.km ? `, ${format(entry.body.km, 1)} km` : ""}{counted.has(entry.id) ? entry.body.kcal ? `, ${format(entry.body.kcal)} kcal` : "" : ", räknas från klockan"}</small></button></li>)}
        </ul>
        <button type="button" className="add" onClick={onLog}><Plus size={18} /> Lägg till</button>
      </section>

      {!current && <section className="card wide" aria-label="Mående">
        <span className="card-name">Hur mådde du den dagen?</span>
        <MoodPicker value={total.mood} onPick={feel} />
      </section>}
    </div>
    {!!of("drink").length && <section className="drink-history">
      <h2>Dagens dryck</h2>
      {of("drink").some(e => e.source === "apple") && <p className="hint">Vatten från Apple Hälsa är en dagssumma. Den jämförs med alkoholfri dryck loggad här. Den högsta summan räknas. Logga helst i en och samma app.</p>}
      <Rows entries={of("drink")} onOpen={setEditing} />
    </section>}
  </>;
  const first = <>{ring}{steps && <div className="cards">{steps}</div>}</>;

  return <>
    <Week store={store} rows={roster} schedule={schedule} />
    {scheduleDay && <Schedule initial={scheduleDay} rows={roster} totals={quiet ? [] : state.totals} now={new Date(now)} save={save} close={() => schedule(null)}
      shifts={state.profile?.shifts} onShifts={shifts => store.change({ type: "profile", profile: { ...state.profile!, shifts } })} />}
    {current ? <DayStart key={today} state={state} store={store} plan={plan} base={base} total={total} rows={roster}
      work={workDay(roster, new Date(now))} onSchedule={() => schedule(today)} onFeel={feel} quiet={quiet} toggle={toggle}
      onSettings={onSettings} onLog={onLog} onWater={() => water(200)} first={first}>{cards}</DayStart> : <>{first}{cards}</>}
    {target && <TargetSheet store={store} profile={state.profile!} base={base} moved={moved} eaten={total.kcal} onClose={() => setTarget(false)} />}
    {sleepSync && <SyncSheet store={store} state={state} sleepFirst onClose={() => setSleepSync(false)}
      onSettings={() => { setSleepSync(false); onSettings(); }} onManual={() => { setSleepSync(false); setAdding("sleep"); }} />}
    {adding === "steps" && <StepsSheet store={store} steps={total.steps} onClose={() => setAdding(null)} />}
    {adding && adding !== "steps" && <AddSheet kind={adding} store={store} onClose={() => setAdding(null)} onEdit={entry => { setAdding(null); setEditing(entry); }} />}
    {editing && <EditSheet key={editing.id} entry={editing} store={store} onClose={() => setEditing(null)} />}
  </>;
}
