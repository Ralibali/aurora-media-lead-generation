// A goal with its milestones and steps: how it reads, and how it is changed by hand.
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AREAS, shortId, type Goal, type Milestone, type Task } from "../../supabase/functions/halsa/year.ts";
import { format } from "../../supabase/functions/halsa/model.ts";
import { duration, longDate } from "./time";

/** "varje dag" or "2 dagar i veckan" */
export const often = (times: number) => times >= 7 ? "varje dag" : times === 1 ? "en dag i veckan" : `${times} dagar i veckan`;
const amount = (value: number) => format(value, value % 1 ? 1 : 0);
/** What there is to measure, before anything has happened. */
export function aim({ measure, due }: Pick<Goal, "measure" | "due">): string {
  const to = !measure ? "" : measure.kind === "count" ? `${measure.from ? `Från ${amount(measure.from)} till` : "Mål"} ${amount(measure.to)}${measure.unit ? ` ${measure.unit}` : ""}`
    : measure.kind === "ticked" ? `Mål ${amount(measure.to)} ${measure.unit}` : measure.kind === "trained" ? `${amount(measure.to)} dagar med träning` : measure.kind === "sleep" ? `${duration(measure.to)} sömn` : measure.kind === "steps" ? `${amount(measure.to)} steg om dagen`
    : measure.kind === "pulse" ? `Vilopuls ${amount(measure.to)}` : measure.kind === "weight" ? "Följer din vikt" : "Följer hur du mår";
  return [to, due && `klart ${longDate(due)}`].filter(Boolean).join(" · ");
}

export const Weekly = ({ tasks, small = false }: { tasks: Task[]; small?: boolean }) => (
  <ul className="weekly">{tasks.map(task => <li key={task.id}><b>{task.title}{small && task.small && <small>När orken är låg: {task.small}</small>}</b><span>{often(task.times)}</span></li>)}</ul>
);

export function GoalCard({ goal, onEdit }: { goal: Goal; onEdit?: () => void }) {
  const text = aim(goal);
  return (
    <section className="plan-goal" aria-label={goal.title}>
      <header><div><small>{AREAS[goal.area]}</small><h3>{goal.title}</h3></div>
        {onEdit && <button type="button" className="round" aria-label={`Ändra ${goal.title}`} onClick={onEdit}><Pencil size={17} /></button>}</header>
      {text && <p className="hint">{text}</p>}
      <Weekly tasks={goal.tasks} />
      {goal.milestones.length > 0 && <ol className="way">{goal.milestones.map(row => <li key={row.id} className={row.done ? "done" : undefined}><span>{row.title}</span>{row.due && <time>{longDate(row.due)}</time>}</li>)}</ol>}
    </section>
  );
}

const replace = <T,>(rows: T[], index: number, part: Partial<T>) => rows.map((row, i) => i === index ? { ...row, ...part } : row);

export function GoalForm({ goal, year, onSave, onRemove, onCancel }: { goal: Goal; year: number; onSave: (goal: Goal) => void; onRemove?: () => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(goal);
  const [sure, setSure] = useState(false);
  const { tasks, milestones } = draft, own = goal.measure?.kind === "weight";
  const task = (i: number, part: Partial<Task>) => setDraft({ ...draft, tasks: replace(tasks, i, part) });
  const row = (i: number, part: Partial<Milestone>) => setDraft({ ...draft, milestones: replace(milestones, i, part) });
  const ready = draft.title.trim() && tasks.every(({ title }) => title.trim());
  return (
    <form className="goal-form" onSubmit={event => { event.preventDefault(); if (ready) onSave({ ...draft, title: draft.title.trim(), milestones: milestones.filter(({ title }) => title.trim()) }); }}>
      <label className="field">Mål<input value={draft.title} maxLength={80} disabled={own} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
      {own && <p className="hint">Målvikten ändrar du under Inställningar.</p>}
      <fieldset><legend>Varje vecka</legend>
        {tasks.map(({ id, title, small, times, auto }, i) => (
          <div key={id} className="form-row">
            <div className="form-line"><input aria-label={`Att göra ${i + 1}`} value={title} maxLength={70} placeholder="Läs 20 min" onChange={event => task(i, { title: event.target.value })} />
              <button type="button" className="quiet" aria-label={`Ta bort ${title || `att göra ${i + 1}`}`} onClick={() => setDraft({ ...draft, tasks: tasks.filter((_, j) => j !== i) })}><Trash2 size={17} /></button></div>
            {(!auto || auto === "workout") && <label className="field">När orken är låg<input value={small ?? ""} maxLength={70} onChange={event => task(i, { small: event.target.value })} /></label>}
            <div className="days" role="group" aria-label={`Dagar i veckan för ${title}`}>{[1, 2, 3, 4, 5, 6, 7].map(n => <button key={n} type="button" aria-pressed={times === n} onClick={() => task(i, { times: n })}>{n}</button>)}<span>{times === 1 ? "dag" : "dagar"}</span></div>
          </div>
        ))}
        {tasks.length < 4 && <button type="button" className="quiet" onClick={() => setDraft({ ...draft, tasks: [...tasks, { id: shortId(), title: "", times: 2 }] })}><Plus size={17} /> Lägg till något att göra</button>}
      </fieldset>
      {!own && <fieldset><legend>Delmål</legend>
        {milestones.map(({ id, title, due }, i) => (
          <div key={id} className="form-row">
            <div className="form-line"><input aria-label={`Delmål ${i + 1}`} value={title} maxLength={80} onChange={event => row(i, { title: event.target.value })} />
              <button type="button" className="quiet" aria-label={`Ta bort delmålet ${title || i + 1}`} onClick={() => setDraft({ ...draft, milestones: milestones.filter((_, j) => j !== i) })}><Trash2 size={17} /></button></div>
            <input type="date" min={`${year - 1}-12-01`} max={`${year}-12-31`} aria-label={`Klart till, ${title || `delmål ${i + 1}`}`} value={due ?? ""} onChange={event => row(i, { due: event.target.value || undefined })} />
          </div>
        ))}
        {milestones.length < 6 && <button type="button" className="quiet" onClick={() => setDraft({ ...draft, milestones: [...milestones, { id: shortId(), title: "" }] })}><Plus size={17} /> Lägg till ett delmål</button>}
      </fieldset>}
      <div className="actions"><button type="button" className="secondary" onClick={onCancel}>Avbryt</button><button className="primary" disabled={!ready}>Klart</button></div>
      {onRemove && <button type="button" className="quiet" onClick={() => sure ? onRemove() : setSure(true)}><Trash2 size={17} /> {sure ? "Ja, ta bort målet" : "Ta bort målet"}</button>}
    </form>
  );
}
