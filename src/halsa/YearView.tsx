// Mitt 2027: the weeks of the year as beads, the goals, the wheel of life and the way there.
import { useRef, useState } from "react";
import { Check, ChevronRight, Pencil, RotateCcw, Trash2 } from "lucide-react";
import type { Plan, State } from "../../supabase/functions/halsa/model.ts";
import { AREA_KEYS, AREAS, mondayOf, mondaysOf, stageOf, type Goal, type Scores, type YearPlan } from "../../supabase/functions/halsa/year.ts";
import { Beads, YearInvite } from "./DaySteps";
import { aim, GoalCard, GoalForm, Weekly } from "./GoalForm";
import { Shine } from "./Ring";
import { cleanRoster, type Slot } from "./roster";
import { recall } from "./storage";
import { useStore, type Store } from "./store";
import { capital, longDate, weekday } from "./time";
import { Choices, parse, Sheet, Stepper } from "./ui";
import { LifeWheel, WheelScales } from "./Wheel";
import { factsOf, layWeek, nextMilestone, placeInYear, progressOf, shareOf, weekScore, type Facts, type Progress } from "./yearDay";
import { dueText, mergePlan } from "./yearLocal";

const MONTHS = ["januari till mars", "april till juni", "juli till september", "oktober till december"];

/** Four strings with the weeks of the year. The bead grows with the week's result. The dots outside are milestones. */
function YearRing({ year, today, facts }: { year: YearPlan; today: string; facts: Facts }) {
  const mondays = mondaysOf(year.year), now = mondays.indexOf(mondayOf(today));
  const spot = (index: number, radius: number) => {
    const stage = Math.min(3, Math.floor(index / 13)), count = stage === 3 ? mondays.length - 39 : 13;
    const angle = (stage * 90 + 4 + (index - stage * 13 + 0.5) * 82 / count - 90) * Math.PI / 180;
    return [160 + Math.cos(angle) * radius, 160 + Math.sin(angle) * radius].map(value => Math.round(value * 10) / 10);
  };
  const due = year.goals.flatMap(goal => goal.milestones).filter(row => row.due).map(row => ({ done: !!row.done, week: mondays.indexOf(mondayOf(row.due!)) })).filter(({ week }) => week >= 0);
  const score = weekScore(year, mondayOf(today), facts), left = now < 0 && today < mondays[0];
  const days = left ? Math.round((Date.parse(mondays[0]) - Date.parse(today)) / 86_400_000) : 0;
  return (
    <div className="ring year-ring">
      <svg viewBox="0 0 320 320" role="img" aria-label={left ? `Året börjar om ${days} dagar` : `Vecka ${now + 1} av ${mondays.length}`}>
        <defs><Shine tone="goal" /></defs>
        {mondays.map((monday, i) => {
          const [x, y] = spot(i, 134), rest = i % 13 === 12 || i === mondays.length - 1, share = monday <= mondayOf(today) ? shareOf(weekScore(year, monday, facts)) : 0;
          return <g key={monday}>
            <circle cx={x} cy={y} r={rest ? 4 : 6.3} className="bead-empty" />
            {share > 0 && <circle cx={x} cy={y} r={(rest ? 4 : 6.3) * (0.45 + 0.55 * share)} className="week-bead" />}
            {i === now && <circle cx={x} cy={y} r="9.4" className="this-week" />}
          </g>;
        })}
        {due.map(({ week, done }, i) => { const [x, y] = spot(week, 151 + 9 * due.slice(0, i).filter(other => other.week === week).length); return <circle key={i} cx={x} cy={y} r="2.6" className={done ? "mark on" : "mark"} />; })}
      </svg>
      <div className="ring-center">{left ? <><b className="dots">{days}</b><span>{days === 1 ? "dag kvar till start" : "dagar kvar till start"}</span></>
        : now < 0 ? <><b className="dots">{year.goals.filter(goal => goal.done).length}</b><span>{year.goals.filter(goal => goal.done).length === 1 ? "mål klart" : "mål klara"}</span></>
        : <><p><b className="dots">{Math.round(shareOf(score) * 100)}</b> %</p><span>av veckans plan</span><small>Vecka {now + 1} av {mondays.length}</small></>}</div>
    </div>
  );
}

function GoalRow({ goal, progress, onOpen }: { goal: Goal; progress: Progress; onOpen: () => void }) {
  return (
    <button type="button" className="goal-row" onClick={onOpen}>
      <span><small>{AREAS[goal.area]}</small><b>{goal.title}</b></span>{progress.reached ? <Check size={19} /> : <ChevronRight size={17} />}
      {progress.share !== null && <span className="meter tone-goal"><i style={{ width: `${Math.round(progress.share * 100)}%` }} /></span>}
      {progress.text && <small className="goal-text">{progress.text}</small>}
    </button>
  );
}

function GoalSheet({ goal, year, progress, today, onSave, onRemove, onClose }: { goal: Goal; year: number; progress: Progress; today: string; onSave: (goal: Goal, text?: string) => void; onRemove?: () => void; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  const count = goal.measure?.kind === "count" ? goal.measure : null, step = !count ? 1 : Math.max(1, 10 ** Math.floor(Math.log10(Math.abs(count.to - count.from) / 10 || 1)));
  const [now, setNow] = useState(() => count ? String(count.now).replace(".", ",") : "");
  const value = parse(now);
  if (editing) return <Sheet key="edit" title="Ändra målet" onClose={onClose} tall><GoalForm goal={goal} year={year} onSave={next => { onSave(next, "Målet är ändrat"); setEditing(false); }} onRemove={onRemove} onCancel={() => setEditing(false)} /></Sheet>;
  return (
    <Sheet title={goal.title} onClose={onClose} tall>
      <p className="hint">{[AREAS[goal.area], aim(goal)].filter(Boolean).join(" · ")}</p>
      {progress.share !== null && <div className="goal-now"><span className="meter tone-goal"><i style={{ width: `${Math.round(progress.share * 100)}%` }} /></span><p>{progress.text}</p></div>}
      {count && !goal.done && <>
        <Stepper label="Hur långt har du kommit?" unit={count.unit} min={0} max={1e8} step={step} decimals={count.now % 1 ? 1 : 0} value={now} onChange={setNow} />
        {value !== null && value !== count.now && <button type="button" className="primary" onClick={() => onSave({ ...goal, measure: { ...count, now: value } }, "Sparat")}>Spara</button>}
      </>}
      {goal.milestones.length > 0 && <section className="sheet-list"><h3>Delmål</h3><ul className="steps">{goal.milestones.map(row => (
        <li key={row.id} className={row.done ? "done" : undefined}>
          <button type="button" className="tick" role="checkbox" aria-checked={!!row.done} aria-label={row.title} onClick={() => onSave({ ...goal, milestones: goal.milestones.map(other => other.id === row.id ? { ...other, done: row.done ? undefined : today } : other) }, row.done ? undefined : "Ett delmål klart. Bra jobbat.")}><i>{row.done && <Check size={17} strokeWidth={3} />}</i></button>
          <span className="step-open"><span><b>{row.title}</b>{(row.done || row.due) && <small>{row.done ? `Klart ${longDate(row.done)}` : `Till ${dueText(row.due, today)}`}</small>}</span></span>
        </li>))}</ul></section>}
      {goal.tasks.length > 0 && <section className="sheet-list"><h3>Varje vecka</h3><Weekly tasks={goal.tasks} small /></section>}
      <div className="stack">
        <button type="button" className="secondary" onClick={() => setEditing(true)}><Pencil size={17} /> Ändra målet</button>
        {goal.measure?.kind !== "weight" && <button type="button" className={progress.reached && !goal.done ? "primary" : "quiet"} onClick={() => { onSave({ ...goal, done: goal.done ? undefined : today }, goal.done ? undefined : "Målet är nått. Bra jobbat."); onClose(); }}>{goal.done ? <><RotateCcw size={17} /> Öppna målet igen</> : <><Check size={18} /> Målet är nått</>}</button>}
      </div>
    </Sheet>
  );
}

function WheelSheet({ year, month, onSave, onClose }: { year: YearPlan; month: string; onSave: (wheel: YearPlan["wheel"]) => void; onClose: () => void }) {
  const latest = Object.keys(year.wheel.months).sort().at(-1);
  const [now, setNow] = useState<Scores>(year.wheel.months[month] ?? (latest ? year.wheel.months[latest] : {}));
  const [want, setWant] = useState<Scores>(year.wheel.want), [side, setSide] = useState<"now" | "want">("now");
  return (
    <Sheet title="Hur känns livet nu?" onClose={onClose} tall>
      <LifeWheel now={now} want={want} />
      <Choices<"now" | "want"> hidden label="Vad du svarar på" options={[{ value: "now", label: "Så är det nu" }, { value: "want", label: "Dit vill jag" }]} value={side} onChange={setSide} />
      <WheelScales scores={side === "now" ? now : want} onChange={side === "now" ? setNow : setWant} />
      <div className="sheet-foot"><button type="button" className="primary" disabled={!Object.keys(now).length} onClick={() => { onSave({ want, months: { ...year.wheel.months, [month]: now } }); onClose(); }}>Spara</button></div>
    </Sheet>
  );
}

/** The owner says what should be different. The AI writes a new plan, and nothing is changed until it is approved. */
function ChangeSheet({ store, year, onClose }: { store: Store; year: YearPlan; onClose: () => void }) {
  const [wish, setWish] = useState(""), [next, setNext] = useState<YearPlan | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const run = useRef<AbortController | null>(null), allowAI = recall<boolean>("allow-ai") ?? true;
  const ask = async () => {
    run.current?.abort();
    const { signal } = run.current = new AbortController();
    setBusy(true); setError("");
    const months = Object.keys(year.wheel.months).sort(), now = months.length ? year.wheel.months[months.at(-1)!] : {};
    const told = { letter: year.letter || year.vision || year.goals.map(goal => goal.title).join(", "), now, lift: AREA_KEYS.filter(area => (year.wheel.want[area] ?? 0) > (now[area] ?? 10)).slice(0, 3), time: 3, hinders: [], shift: cleanRoster(recall<Slot[]>("roster")).length > 0, replies: [] };
    try {
      const answer = await store.backend.coach({ year: year.year, told, step: "change", wish: wish.trim(), plan: { vision: year.vision, stages: year.stages, goals: year.goals.filter(goal => goal.measure?.kind !== "weight") } }, signal);
      if (signal.aborted) return;
      if (answer.plan) setNext(mergePlan(year, answer.plan)); else setError(answer.message ?? "Det blev inget förslag. Försök med andra ord.");
    } catch (cause) { if (!signal.aborted) setError((cause as Error).message); }
    if (!signal.aborted) setBusy(false);
  };
  const close = () => { run.current?.abort(); onClose(); };
  if (next) return (
    <Sheet key="next" title="Blir det bra så här?" onClose={close} tall>
      {next.vision && <p className="vision">{next.vision}</p>}
      {next.goals.map(goal => <GoalCard key={goal.id} goal={goal} />)}
      <div className="sheet-foot actions"><button type="button" className="secondary" onClick={() => setNext(null)}>Behåll min</button>
        <button type="button" className="primary" onClick={() => { store.change({ type: "year", year: next.year, plan: next }, "Planen är ändrad", () => store.change({ type: "year", year: year.year, plan: year })); close(); }}>Använd</button></div>
    </Sheet>
  );
  return (
    <Sheet title="Vad vill du ändra?" onClose={close} tall>
      <textarea data-autofocus="" aria-label="Vad vill du ändra?" rows={4} maxLength={500} value={wish} disabled={busy} placeholder="Mindre löpning och mer styrka. Flytta milen till hösten." onChange={event => setWish(event.target.value)} />
      <p className="hint">{allowAI ? "Dina mål och det du skriver går till Googles AI via Lovable. Du får ett förslag att godkänna. Det du redan har gjort ligger kvar." : "Du har stängt av AI under Skriv här. Tryck på ett mål för att ändra det för hand."}</p>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="sheet-foot"><button type="button" className="primary" disabled={!wish.trim() || busy || !allowAI} onClick={() => void ask()}>{busy ? <><i className="thinking" aria-hidden="true"><b /><b /><b /></i> Gör ett förslag…</> : "Gör ett förslag"}</button></div>
    </Sheet>
  );
}

export function YearView({ store, state, plan, onInterview }: { store: Store; state: State; plan: Plan; onInterview: (letter?: string) => void }) {
  const { today } = useStore(store);
  const [open, setOpen] = useState<string | null>(null), [sheet, setSheet] = useState<"wheel" | "change" | null>(null), [sure, setSure] = useState(false);
  const { year } = state, profile = state.profile!;
  if (!year) return <div className="journey"><YearInvite store={store} onStart={onInterview} always /></div>;

  const save = (part: Partial<YearPlan>, text?: string) => store.change({ type: "year", year: year.year, plan: { ...year, ...part } }, text);
  const change = (goal: Goal, text?: string) => save({ goals: year.goals.map(row => row.id === goal.id ? goal : row) }, text);
  const facts = factsOf(state, plan), place = placeInYear(year, today), at = stageOf(year.year, today), next = nextMilestone(year), month = today.slice(0, 7);
  const months = Object.keys(year.wheel.months).sort(), latest = months.at(-1), opened = year.goals.find(goal => goal.id === open);
  const week = layWeek(year, today, cleanRoster(recall<Slot[]>("roster")), facts, recall("skips")).filter(({ day }) => day >= today);
  const thisWeek = weekScore(year, mondayOf(today), facts);
  return (
    <div className="journey year-page">
      <section className="year-top">
        {year.vision && <p className="vision">{year.vision}</p>}
        <YearRing year={year} today={today} facts={facts} />
        <p><b>{place.title}</b>{place.detail}</p>
      </section>

      {next && <section className="card wide next-goal">
        <small>Nästa delmål</small><h2>{next.row.title}</h2>
        <p>{next.goal.title}{next.row.due ? `, till ${dueText(next.row.due, today)}` : ""}</p>
        <button type="button" className="secondary" onClick={() => change({ ...next.goal, milestones: next.goal.milestones.map(row => row.id === next.row.id ? { ...row, done: today } : row) }, "Ett delmål klart. Bra jobbat.")}><Check size={18} /> Det är klart</button>
      </section>}

      <section className="card wide"><h2>Mina mål</h2>{year.goals.map(goal => <GoalRow key={goal.id} goal={goal} progress={progressOf(goal, state, profile)} onOpen={() => setOpen(goal.id)} />)}</section>

      <section className="card wide week-ahead"><h2>Veckan</h2><Beads score={thisWeek} /><p className="hint">{thisWeek.done} av {thisWeek.of} är klara. Så här ligger resten, runt dina pass.</p>
        <ol>{week.map(({ day, look, steps }) => <li key={day}><b>{day === today ? "Idag" : weekday(day).slice(0, 3)}</b><span>{steps.length ? steps.map(({ task, light }) => light && task.small || task.title).join(", ") : "Vila"}</span>{look.label && <small>{look.label}</small>}</li>)}</ol>
      </section>

      <section className="card wide"><h2>Livet just nu</h2>
        {latest ? <><LifeWheel now={year.wheel.months[latest]} want={year.wheel.want} /><p className="hint">{latest === month ? "Fyllda pärlor är nu. Ringen är dit du vill." : `Senast i ${new Intl.DateTimeFormat("sv-SE", { month: "long" }).format(new Date(`${latest}-15T12:00:00`))}. Har något flyttat sig?`}</p></> : <p className="hint">Sätt en siffra på åtta delar av livet, så ser du vad som behöver mer plats.</p>}
        <button type="button" className="secondary" onClick={() => setSheet("wheel")}>{latest === month ? "Ändra" : "Stäm av"}</button>
      </section>

      <section className="card wide stages"><h2>Året</h2>{year.stages.map((stage, i) => {
        const from = `${year.year}-${String(i * 3 + 1).padStart(2, "0")}`, to = `${year.year}-${String(i * 3 + 3).padStart(2, "0")}`;
        const rows = year.goals.flatMap(goal => goal.milestones.filter(({ due }) => due && (due.slice(0, 7) >= from || i === 0) && due.slice(0, 7) <= to).map(row => ({ goal, row }))).sort((a, b) => a.row.due!.localeCompare(b.row.due!));
        return <details key={i} open={at ? at.stage === i : i === 0}><summary><span><b>{stage}</b><small>{capital(MONTHS[i])}</small></span></summary>
          {rows.length ? <ol className="way">{rows.map(({ goal, row }) => <li key={row.id} className={row.done ? "done" : undefined}><button type="button" onClick={() => setOpen(goal.id)}>{row.title}<small>{goal.title}</small></button><time>{longDate(row.due!)}</time></li>)}</ol> : <p className="hint">Inga delmål här. Fortsätt med veckans plan.</p>}</details>;
      })}</section>

      <section className="card wide stack"><h2>Planen</h2>
        <button type="button" className="secondary" onClick={() => setSheet("change")}><Pencil size={17} /> Ändra med egna ord</button>
        <button type="button" className="quiet" onClick={() => onInterview(year.letter)}><RotateCcw size={17} /> Gör om intervjun</button>
        <button type="button" className="quiet" onClick={() => { if (!sure) return setSure(true); setSure(false); store.change({ type: "year", year: year.year, plan: null }, "Planen är borttagen", () => store.change({ type: "year", year: year.year, plan: year })); }}><Trash2 size={17} /> {sure ? "Ja, ta bort planen" : "Ta bort planen"}</button>
      </section>

      {opened && <GoalSheet key={opened.id} goal={opened} year={year.year} progress={progressOf(opened, state, profile)} today={today} onSave={change} onClose={() => setOpen(null)}
        onRemove={year.goals.length > 1 ? () => { setOpen(null); save({ goals: year.goals.filter(goal => goal.id !== opened.id) }, "Målet är borttaget"); } : undefined} />}
      {sheet === "wheel" && <WheelSheet year={year} month={month} onSave={wheel => save({ wheel }, "Livshjulet är sparat")} onClose={() => setSheet(null)} />}
      {sheet === "change" && <ChangeSheet store={store} year={year} onClose={() => setSheet(null)} />}
    </div>
  );
}
