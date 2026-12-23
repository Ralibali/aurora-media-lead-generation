// One day: the bead ring, then a card for each thing that is tracked.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { addDays, format, type Entry, type Kind, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { AddSheet, EditSheet, MoodPicker, Rows, toEntry } from "./Editor";
import { DayStart } from "./DayStart";
import { Ring } from "./Ring";
import { useStore, type Store } from "./store";
import { dayName, duration, kilos, litres, longDate, monday, timeOf } from "./time";
import { parse, Sheet, Stepper } from "./ui";


function Week({ store }: { store: Store }) {
  const { state, view, today } = useStore(store);
  const start = monday(view.day);
  const logged = new Set(state?.totals.filter(day => day.logged).map(day => day.day));
  const go = (day: string) => void store.open(day > today ? today : day);
  return (
    <nav className="week" aria-label="Välj dag">
      <button type="button" className="quiet" aria-label="Veckan före" onClick={() => go(addDays(view.day, -7))}><ChevronLeft size={20} /></button>
      {["M", "T", "O", "T", "F", "L", "S"].map((letter, i) => {
        const day = addDays(start, i);
        return (
          <button key={day} type="button" className="day" disabled={day > today} aria-current={day === view.day ? "date" : undefined}
            aria-label={`${dayName(day, today)} ${longDate(day)}${logged.has(day) ? ", mat loggad" : ""}`} onClick={() => go(day)}>
            <span>{letter}</span><b>{Number(day.slice(8))}</b><i className={logged.has(day) ? "on" : ""} />
          </button>
        );
      })}
      <button type="button" className="quiet" aria-label="Veckan efter" disabled={addDays(start, 7) > today} onClick={() => go(addDays(view.day, 7))}><ChevronRight size={20} /></button>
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

export function Today({ store, state, plan, total, onSettings, onLog }: { store: Store; state: State; plan: Plan; total: Totals; onSettings: () => void; onLog: () => void }) {
  const { view, today } = useStore(store);
  const [adding, setAdding] = useState<Kind | "steps" | null>(null);
  const [editing, setEditing] = useState<Entry | null>(null);
  const of = (kind: Kind) => state.entries.filter(entry => entry.kind === kind);
  const left = plan.kcal - total.kcal;
  const meals = state.entries.filter(entry => entry.kind === "food" || (entry.kind === "drink" && entry.body.kcal));
  const night = of("sleep").find(entry => entry.body.minutes === total.sleep && entry.source === "apple") ??
    of("sleep").find(entry => entry.body.minutes === total.sleep) ?? of("sleep")[0];
  const phases = night && (["deep", "rem", "core"] as const).filter(phase => night.body[phase]);
  const known = state.weights.filter(point => point.day <= view.day), weight = known.at(-1);
  const water = (ml: number) => store.save([toEntry({ kind: "drink", body: { title: "Vatten", ml, kcal: 0 }, time: view.day === today ? timeOf() : undefined }, view.day, today)], `${GLASSES.find(glass => glass.ml === ml)!.label} vatten`);
  const feel = (level: number) => {
    const known = of("mood").at(-1);
    const entry = known ? { ...known, body: { ...known.body, level }, source: "manual" as const } : toEntry({ kind: "mood", body: { level } }, view.day, today);
    store.change({ type: "save", entries: [entry] });
  };

  return <>
    <Week store={store} />
    {view.day === today && state.day === today && <DayStart state={state} store={store} plan={plan} total={total}
      onSettings={onSettings} onLog={onLog} onWater={() => water(200)} />}
    <Ring
      label={`Mat ${format(total.kcal)} av ${format(plan.kcal)} kcal. Vätska ${litres(total.fluid)} av ${litres(plan.fluid)} liter. ${format(total.steps)} av ${format(plan.steps)} steg. Sömn ${duration(total.sleep)} av ${duration(plan.sleep)}.`}
      values={[
        { tone: "food", value: total.kcal / plan.kcal }, { tone: "fluid", value: total.fluid / plan.fluid },
        { tone: "steps", value: total.steps / plan.steps }, { tone: "sleep", value: total.sleep / plan.sleep },
      ]}>
      <b className="dots">{format(Math.abs(left))}</b>
      <span>{left < 0 ? "kcal över dagsmålet" : "kcal kvar"}</span>
    </Ring>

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

      <button type="button" className="card" onClick={() => night ? setEditing(night) : setAdding("sleep")}>
        <span className="card-name tone-sleep">Sömn</span>
        {total.sleep ? <><span className="hours"><b className="dots">{Math.floor(total.sleep / 60)}</b>h<b className="dots">{total.sleep % 60}</b>min</span>
          <span className="card-goal">{night?.body.from && night.body.to && night.body.minutes === total.sleep ? `${night.body.from} till ${night.body.to}` : `av ${duration(plan.sleep)}`}</span>
          {!!phases?.length && <span className="phases" aria-label={`Djup ${duration(night.body.deep ?? 0)}, REM ${duration(night.body.rem ?? 0)}, kärna ${duration(night.body.core ?? 0)}`}>{phases.map(phase => <i key={phase} className={phase} style={{ flexGrow: night.body[phase] }} />)}</span>}
        </> : <span className="card-empty">{state.apple.connected ? "Inväntar sömn" : "Lägg in natten"}</span>}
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

      <button type="button" className="card" onClick={() => setAdding("weight")}>
        <span className="card-name">Vikt</span>
        {weight ? <><b className="dots">{format(weight.kg, 1)}</b>
          <span className="card-goal">{state.profile && weight.kg > state.profile.goalWeight ? `${kilos(weight.kg - state.profile.goalWeight)} kg kvar` : "Målet är nått"}</span>
          <Spark points={known.slice(-14)} />
        </> : <span className="card-empty">Väg dig</span>}
      </button>

      <section className="card" aria-label="Träning">
        <span className="card-name">Träning</span>
        <ul className="sessions">
          {of("workout").map(entry => <li key={entry.id}><button type="button" onClick={() => setEditing(entry)}>{entry.body.title}<small>{format(entry.body.minutes ?? 0)} min{entry.body.km ? `, ${format(entry.body.km, 1)} km` : ""}</small></button></li>)}
        </ul>
        <button type="button" className="add" onClick={() => setAdding("workout")}><Plus size={18} /> Lägg till pass</button>
      </section>

      <section id="feel-today" className="card wide" aria-label="Mående">
        <span className="card-name">Hur mår du{view.day === today ? " idag" : ""}?</span>
        <MoodPicker value={total.mood} onPick={feel} />
      </section>
    </div>

    {!!of("drink").length && <section className="drink-history">
      <h2>Dagens dryck</h2>
      {of("drink").some(e => e.source === "apple") && <p className="hint">Vatten från Apple Hälsa är en dagssumma. Den jämförs med alkoholfri dryck loggad här. Den högsta summan räknas. Logga helst i en och samma app.</p>}
      <Rows entries={of("drink")} onOpen={setEditing} />
    </section>}
    {adding === "steps" && <StepsSheet store={store} steps={total.steps} onClose={() => setAdding(null)} />}
    {adding && adding !== "steps" && <AddSheet kind={adding} store={store} onClose={() => setAdding(null)} onEdit={entry => { setAdding(null); setEditing(entry); }} />}
    {editing && <EditSheet key={editing.id} entry={editing} store={store} onClose={() => setEditing(null)} />}
  </>;
}
