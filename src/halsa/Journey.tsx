// The way to the goal: weight, pace and how the days have been.
import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, advise, daysBetween, forecast, format, weightTrend, type Plan, type State, type Totals } from "../../supabase/functions/halsa/model.ts";
import { BarChart, WeightChart, type Bar } from "./Charts";
import { useStore, type Store } from "./store";
import { clock, dayOf, duration, fullDate, kilos, litres, longDate, shortDate } from "./time";
import { Choices, MOODS } from "./ui";
import { BODY, readBody } from "./vitals";
import { planYear } from "./Interview";
import { YearView } from "./YearView";

const RANGES = [{ value: 29, label: "30 dagar" }, { value: 90, label: "90 dagar" }, { value: 364, label: "1 år" }];

/** Days as they are for a month, whole weeks for 90 days and whole months for a year. */
function group(totals: Totals[], range: number): { label: string; days: Totals[] }[] {
  if (range < 40) return totals.map(day => ({ label: shortDate(day.day), days: [day] }));
  if (range < 100) {
    const weeks: Totals[][] = [];
    for (let end = totals.length; end > 0; end -= 7) weeks.unshift(totals.slice(Math.max(0, end - 7), end));
    return weeks.map(days => ({ label: `v. ${shortDate(days[0].day)}`, days }));
  }
  const months = new Map<string, Totals[]>();
  for (const day of totals) months.set(day.day.slice(0, 7), [...(months.get(day.day.slice(0, 7)) ?? []), day]);
  return [...months].map(([month, days]) => ({ label: new Intl.DateTimeFormat("sv-SE", { month: "short" }).format(new Date(`${month}-15T12:00:00`)).replace(".", ""), days }));
}
const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

function Path({ start, now, goal }: { start: number; now: number; goal: number }) {
  const whole = Math.max(0.1, start - goal), done = Math.max(0, Math.min(whole, start - now));
  const size = [0.1, 0.2, 0.25, 0.5, 1].find(kg => whole / kg <= 40) ?? Math.ceil(whole / 40);
  const count = Math.max(1, Math.round(whole / size)), filled = Math.floor(done / size + 0.001);
  return (
    <div className="path">
      <div className="path-beads" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} className={i < filled ? "on" : ""} />)}</div>
      <p><b>{kilos(done)} av {kilos(whole)} kg.</b> En pärla är {size < 1 ? `${format(size * 1000)} gram` : `${format(size)} kg`}.</p>
    </div>
  );
}

const COLUMNS: { title: string; value: (day: Totals) => string }[] = [
  { title: "Vikt", value: day => day.weight ? format(day.weight, 1) : "" }, { title: "Kcal", value: day => day.logged ? format(day.kcal) : "" },
  { title: "Protein", value: day => day.logged ? `${format(day.protein)} g` : "" }, { title: "Vätska", value: day => day.fluid ? `${format(day.fluid / 1000, 1)} l` : "" },
  { title: "Sömn", value: day => day.sleep ? clock(day.sleep) : "" }, { title: "Steg", value: day => day.steps ? format(day.steps) : "" },
  { title: "Vilopuls", value: day => day.resting ? `${day.resting} bpm` : "" }, { title: "HRV", value: day => day.vitals?.hrv ? `${format(day.vitals.hrv)} ms` : "" },
  { title: "Aktivitet", value: day => day.workout ? `${format(day.workout)} min` : "" }, { title: "Mående", value: day => MOODS.find(mood => mood.level === day.mood)?.label ?? "" },
];

function Curves({ store, state, plan }: { store: Store; state: State; plan: Plan }) {
  const { today, loading } = useStore(store);
  const [range, setRange] = useState(29), [more, setMore] = useState(false);
  const profile = state.profile!;
  useEffect(() => { void store.open(store.get().view.day, Math.max(34, range)); }, [store, range]);

  const from = addDays(today, -range);
  const trend = useMemo(() => weightTrend(state.weights), [state.weights]);
  const shown = trend.filter(point => point.day >= from);
  const now = trend.at(-1);
  const pace = forecast(state.weights, profile.goalWeight, today);
  const advice = advise(profile, plan, state.weights, state.totals, today);
  const totals = state.totals.filter(day => day.day >= from);
  const groups = group(totals, range);

  const chart = (pick: (day: Totals) => number | null) => {
    const bars: Bar[] = groups.map(({ label, days }) => ({ label, value: mean(days.map(pick).filter((value): value is number => !!value)) }));
    return { bars, average: mean(totals.map(pick).filter((value): value is number => !!value)) };
  };
  const reached = now && now.kg <= profile.goalWeight;
  const line = !now ? "Väg dig så börjar kurvan."
    : reached ? "Du är framme. Nu gäller det att ligga kvar."
    : pace?.date ? `I den takt du har nu är du framme omkring ${daysBetween(today, pace.date) > 300 ? fullDate(pace.date) : longDate(pace.date)}. Målet är ${longDate(profile.goalDate)}.`
    : pace ? "Vikten rör sig inte mot målet just nu. Titta på dagsmålet och vad du loggar."
    : "Väg dig några gånger i veckan i ett par veckor, så räknar appen ut när du är framme.";

  return (
    <div className="journey">
      <section className="card wide goal">
        <h2>{now ? reached ? `${kilos(now.kg)} kg` : `${kilos(now.kg - profile.goalWeight)} kg kvar till ${kilos(profile.goalWeight)}` : "Vägen till målet"}</h2>
        {now && profile.startWeight > profile.goalWeight && <Path start={profile.startWeight} now={now.kg} goal={profile.goalWeight} />}
        <p>{line}</p>
      </section>

      {advice && <section className="card wide advice">
        <p>{advice.text}</p>
        {advice.kcal && <button type="button" className="secondary" onClick={() => store.change({ type: "profile", profile: { ...profile, kcal: advice.kcal } }, `Dagsmålet är nu ${format(advice.kcal!)} kcal`, () => store.change({ type: "profile", profile }))}>Ändra dagsmålet till {format(advice.kcal)} kcal</button>}
      </section>}

      <Choices hidden label="Period" options={RANGES} value={range} onChange={value => setRange(value)} />
      <div className={loading && state.from > from ? "charts dim" : "charts"}>
        <section className="card wide"><WeightChart points={shown} goal={profile.goalWeight} from={from} to={today} /></section>
        <section className="card wide"><BarChart title="Mat" tone="food" goal={plan.kcal} show={value => `${format(value)} kcal`} {...chart(day => day.logged ? day.kcal : null)} /><p className="hint">Linjen är ditt grundmål. Rörelse läggs till dag för dag under Idag.</p></section>
        <section className="card wide"><BarChart title="Sömn" tone="sleep" goal={plan.sleep} show={duration} {...chart(day => day.sleep)} /></section>
        <section className="card wide"><BarChart title="Steg" tone="steps" goal={plan.steps} show={value => format(value)} {...chart(day => day.steps)} /></section>
        <section className="card wide"><BarChart title="Mående" tone="mood" show={value => MOODS[Math.round(value) - 1]?.label ?? ""} {...chart(day => day.mood)} /></section>
        {more ? <>
          <section className="card wide"><BarChart title="Protein" tone="food" goal={plan.protein} show={value => `${format(value)} g`} {...chart(day => day.logged ? day.protein : null)} /></section>
          <section className="card wide"><BarChart title="Vätska" tone="fluid" goal={plan.fluid} show={value => `${litres(Math.round(value / 100) * 100)} l`} {...chart(day => day.fluid)} /></section>
          {state.totals.some(d => d.resting) && <section className="card wide"><BarChart title="Vilopuls" tone="sleep" show={value => `${format(value)} slag/min`} {...chart(day => day.resting ?? 0)} /></section>}
          {BODY.filter(({ key }) => key !== "resting" && key !== "walkPulse" && totals.some(day => readBody(day, key))).map(({ key, label, unit, decimals }) =>
            <section key={key} className="card wide"><BarChart title={label} tone={key === "daylight" ? "steps" : "sleep"} show={value => `${format(value, decimals)} ${unit}`} {...chart(day => readBody(day, key) ?? null)} /></section>)}
          <section className="card wide"><BarChart title="Aktivitet" tone="steps" show={value => `${format(value)} min`} {...chart(day => day.workout)} /></section>
        </> : <button type="button" className="secondary" onClick={() => setMore(true)}>Visa fler kurvor</button>}
      </div>
      <details className="card wide">
        <summary>Visa dagarna som tabell</summary>
        <div className="scroll" tabIndex={0} role="region" aria-label="Dagarna som tabell">
          <table>
            <thead><tr><th scope="col">Dag</th>{COLUMNS.map(column => <th key={column.title} scope="col">{column.title}</th>)}</tr></thead>
            <tbody>{[...totals].reverse().filter(day => COLUMNS.some(column => column.value(day))).map(day => <tr key={day.day}><th scope="row">{day.day === dayOf() ? "Idag" : shortDate(day.day)}</th>{COLUMNS.map(column => <td key={column.title}>{column.value(day)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** The year with its goals, and the curves with everything that has been logged. */
export function Journey({ store, state, plan, onInterview }: { store: Store; state: State; plan: Plan; onInterview: (letter?: string) => void }) {
  const { today } = useStore(store);
  const [page, setPage] = useState<"year" | "curves">(state.year ? "year" : "curves");
  // A plan that has just been made is what the owner wants to see.
  const had = useRef(!!state.year);
  useEffect(() => { if (state.year && !had.current) setPage("year"); had.current = !!state.year; }, [state.year]);
  return <>
    <div className="journey-tabs"><Choices<"year" | "curves"> hidden label="Resan" options={[{ value: "year", label: `Mitt ${state.year?.year ?? planYear(today)}` }, { value: "curves", label: "Kurvor" }]} value={page} onChange={setPage} /></div>
    {page === "year" ? <YearView store={store} state={state} plan={plan} onInterview={onInterview} /> : <Curves store={store} state={state} plan={plan} />}
  </>;
}
