// The day's part of the year plan. Tick it, take the smaller version or leave it for another day.
// What the log or the watch already knows is ticked by itself.
import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronRight, Moon } from "lucide-react";
import { addDays, type Plan, type State } from "../../supabase/functions/halsa/model.ts";
import { mondayOf, type Task, type YearPlan } from "../../supabase/functions/halsa/year.ts";
import { often } from "./GoalForm";
import { planYear } from "./Interview";
import type { Slot } from "./roster";
import { forget, recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { Sheet } from "./ui";
import { changesFor, closeWeeks, doneOn, factsOf, layWeek, weekScore, weekToReview, type Score, type Skips, type Step } from "./yearDay";
import { fromFirstVersion, tickEntry } from "./yearLocal";

/** One bead for each step of the week. */
export function Beads({ score: { done, of } }: { score: Score }) {
  return <span className="string" role="img" aria-label={`${done} av ${of} klara`}>{Array.from({ length: Math.min(of, 28) }, (_, i) => <i key={i} className={i < Math.round(done * Math.min(of, 28) / of) ? "on" : undefined} />)}</span>;
}

function StepRow({ step, onTick, onOpen }: { step: Step; onTick: () => void; onOpen: () => void }) {
  const { task, goal, done, light } = step, small = done ? done === "small" : light;
  const title = small && task.small || task.title;
  return (
    <li className={done ? "done" : undefined}>
      <button type="button" className="tick" role="checkbox" aria-checked={!!done} aria-label={title} disabled={done === "auto"} onClick={onTick}><i>{done && <Check size={17} strokeWidth={3} />}</i></button>
      <button type="button" className="step-open" onClick={onOpen}><span><b>{title}</b><small>{done === "auto" ? `Klart enligt ${task.auto === "workout" || task.auto === "weigh" || task.auto === "food" ? "loggen" : "dagens värden"}` : goal.title}</small></span><ChevronRight size={16} /></button>
    </li>
  );
}

function StepSheet({ step, onTick, onSkip, onYear, onClose }: { step: Step; onTick: (small: boolean) => void; onSkip?: () => void; onYear: () => void; onClose: () => void }) {
  const { task, goal, done } = step;
  return (
    <Sheet title={task.title} onClose={onClose}>
      <p className="hint">{goal.title}. {often(task.times).replace(/^./, letter => letter.toUpperCase())}{task.minutes ? `, ungefär ${task.minutes} minuter` : ""}.</p>
      {done === "auto" ? <p className="notice">Loggen visar att det är gjort. Ändrar du raden i loggen följer det här med.</p>
        : done ? <button type="button" className="secondary" onClick={() => onTick(done === "small")}>Ångra</button>
        : <div className="stack">
          <button type="button" className="primary" onClick={() => onTick(false)}><Check size={19} /> Det har jag gjort</button>
          {task.small && <button type="button" className="secondary" onClick={() => onTick(true)}>Jag gjorde det lilla: {task.small}</button>}
          {onSkip && <button type="button" className="quiet" onClick={onSkip}><Moon size={17} /> Inte i dag</button>}
        </div>}
      <button type="button" className="quiet" onClick={onYear}>Visa mina mål <ArrowRight size={16} /></button>
    </Sheet>
  );
}

function ReviewSheet({ store, year, week, score, changes, onClose }: { store: Store; year: YearPlan; week: string; score: Score; changes: ReturnType<typeof changesFor>; onClose: () => void }) {
  const [good, setGood] = useState(""), [hard, setHard] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const save = () => {
    const goals = year.goals.map(goal => ({ ...goal, tasks: goal.tasks.map(task => { const change = picked.includes(task.id) && changes.find(row => row.task.id === task.id); return change ? { ...task, times: change.times } : task; }) }));
    store.change({ type: "year", year: year.year, plan: { ...year, goals, weeks: { ...year.weeks, [week]: { ...score, ...(good.trim() && { good: good.trim() }), ...(hard.trim() && { hard: hard.trim() }) } } } }, "Veckan är sparad");
    onClose();
  };
  return (
    <Sheet title="Veckan som gick" onClose={onClose} tall>
      <div className="week-result"><p><b className="dots">{score.done}</b> av {score.of} klara</p><Beads score={score} />
        <p>{score.done === 0 ? "Det blev inget den här veckan. Så är det ibland. Nu börjar en ny." : score.done >= score.of ? "Du gjorde allt du hade tänkt." : score.done * 2 >= score.of ? "Mer än hälften. Det är så det byggs." : "Allt räknas, och du behöver inte ta igen något."}</p></div>
      <label className="field">Vad gick bra?<textarea rows={2} maxLength={240} value={good} onChange={event => setGood(event.target.value)} /></label>
      <label className="field">Vad tog emot?<textarea rows={2} maxLength={240} value={hard} onChange={event => setHard(event.target.value)} /></label>
      {changes.length > 0 && <div className="stack"><h3>Vill du ändra något till nästa vecka?</h3>{changes.map(({ task, text }) =>
        <label key={task.id} className="check-routine"><input type="checkbox" checked={picked.includes(task.id)} onChange={event => setPicked(event.target.checked ? [...picked, task.id] : picked.filter(id => id !== task.id))} /> {text}</label>)}</div>}
      <div className="sheet-foot"><button type="button" className="primary" onClick={save}>Spara och börja en ny vecka</button></div>
    </Sheet>
  );
}

export function DaySteps({ store, state, year, plan, rows, onYear }: { store: Store; state: State; year: YearPlan; plan: Plan; rows: Slot[]; onYear: () => void }) {
  const { today, now, view } = useStore(store);
  const [skips, setSkips] = useState(() => recall<Skips>("skips"));
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const { day } = view, live = day === today, ready = state.day === day;
  const facts = factsOf(state, plan), total = facts.totals.get(day), clock = new Date(now);

  // Finished weeks are written down while their days are still loaded.
  useEffect(() => {
    const closed = live && ready && closeWeeks(year, facts, new Date(now), today, state.from);
    if (closed) store.change({ type: "year", year: closed.year, plan: closed });
  });

  const low = total?.mood != null && total.mood <= 2, short = !!total?.sleep && total.sleep + 60 <= plan.sleep, monday = mondayOf(day), score = weekScore(year, monday, facts);
  const planned = live ? layWeek(year, today, rows, facts, skips).find(row => row.day === today)! : null;
  const ticked = doneOn(year, day, facts);
  // On another day the list holds what was done, and the rest can be ticked afterwards.
  const every: Step[] = year.goals.filter(goal => !goal.done).flatMap(goal => goal.tasks.filter(task => !task.auto || task.auto === "workout" || task.auto === "weigh").map(task => ({ goal, task, done: ticked.get(task.id) ?? null, light: false })));
  const steps = planned ? planned.steps.map(step => ({ ...step, light: step.light || low || short })) : every.filter(step => step.done || all);
  const waiting = steps.filter(step => !step.done), done = steps.length - waiting.length;
  const shown = live && low && !all ? [...steps.filter(step => step.done), ...waiting.slice(0, 1)] : steps;
  const kind = planned?.look.kind;
  const note = !live ? "" : low ? "En tung dag räcker det med något litet. Eller ingenting alls."
    : kind === "after" ? "Du kommer av natten. Den lilla varianten räcker." : kind === "between" ? "Mellan två nätter räcker den lilla varianten."
    : short ? "Du har sovit lite. Den lilla varianten räcker i dag." : "";
  const tick = ({ task, goal, done: was, light }: Step, small = light && !!task.small) => {
    const entry = tickEntry(task, goal.id, day, today, was ? was === "small" : small);
    store.change(was ? { type: "remove", entry, restore: false } : { type: "save", entries: [entry] });
  };
  const skip = (task: Task) => { const next = { day: today, tasks: [...(skips?.day === today ? skips.tasks : []), task.id] }; setSkips(next); remember("skips", next); setOpen(null); };
  const week = live ? weekToReview(year, clock, today) : null;
  const opened = (planned ? steps : every).find(step => step.task.id === open);
  if (!ready) return null;
  return (
    <section className="day-steps card wide" aria-label={live ? "Dagens plan" : "Planen den dagen"}>
      {week && <button type="button" className="look-back" onClick={() => setReviewing(true)}><span><b>Veckan som gick</b><small>{weekScore(year, week, facts).done} av {weekScore(year, week, facts).of} klara. Se tillbaka en minut.</small></span><ChevronRight size={17} /></button>}
      <header><h2>{live ? steps.length && !waiting.length ? "Klart för i dag" : "Dagens plan" : "Planen den dagen"}</h2>{steps.length > 0 && !low && <span className="card-goal">{done} av {steps.length}</span>}</header>
      {note && <p className="hint">{note}</p>}
      {shown.length > 0 ? <ul className="steps">{shown.map(step => <StepRow key={step.task.id} step={step} onTick={() => tick(step)} onOpen={() => setOpen(step.task.id)} />)}</ul>
        : <p className="hint">{live ? "Inget på planen i dag. Vila hör också till." : "Inget är bockat den här dagen."}</p>}
      {shown.length < (live ? steps : every).length && <button type="button" className="quiet" onClick={() => setAll(true)}>{live ? "Visa fler" : "Bocka av i efterhand"}</button>}
      {score.of > 0 && !low && <button type="button" className="week-line" onClick={onYear}><span>Veckan</span><span>{score.done} av {score.of} klara</span><Beads score={score} /></button>}
      {opened && <StepSheet step={opened} onTick={small => { tick(opened, small); setOpen(null); }} onSkip={live ? () => skip(opened.task) : undefined} onYear={() => { setOpen(null); onYear(); }} onClose={() => setOpen(null)} />}
      {reviewing && week && <ReviewSheet store={store} year={year} week={week} score={weekScore(year, week, facts)} changes={changesFor(year, week, facts)} onClose={() => setReviewing(false)} />}
    </section>
  );
}

/** Before there is a plan. A plan from the first version can come along, but only when the owner says so. */
export function YearInvite({ store, onStart, always = false }: { store: Store; onStart: (letter?: string) => void; always?: boolean }) {
  const { today } = useStore(store);
  const [later, setLater] = useState(() => recall<string>("year-later"));
  const [old] = useState(() => fromFirstVersion(recall("year-2027"), today));
  const year = planYear(today), begun = !!recall<{ page: number }>("interview")?.page;
  if (!always && later && later > today) return null;
  const bring = () => {
    if (old!.entries.length) store.change({ type: "save", entries: old!.entries });
    store.change({ type: "year", year: old!.plan.year, plan: old!.plan }, "Din plan är med");
    forget("year-2027");
  };
  return (
    <section className="invite card wide" aria-label={`Mitt ${year}`}>
      <h2>Mitt {year}</h2>
      {old ? <>
        <p>Du har redan en plan på den här telefonen med {old.plan.goals.length === 1 ? "ett mål" : `${old.plan.goals.length} mål`}. Vill du bygga vidare på den? Då sparas den i din logg.</p>
        <button type="button" className="primary" onClick={() => onStart([...old.plan.goals.map(goal => goal.title), old.plan.vision].filter(Boolean).join(", "))}>Gör den bättre med några frågor</button>
        <button type="button" className="quiet" onClick={bring}>Ta med den som den är</button>
      </> : <>
        <p>Berätta vad du vill med året. Jag ställer några frågor och gör en plan som får plats runt dina pass, en liten bit om dagen.</p>
        <button type="button" className="primary" onClick={() => onStart()}>{begun ? "Fortsätt där du var" : "Börja"} <ArrowRight size={18} /></button>
        {!always && <button type="button" className="quiet" onClick={() => { const day = addDays(today, 7); remember("year-later", day); setLater(day); }}>Inte nu</button>}
      </>}
    </section>
  );
}
