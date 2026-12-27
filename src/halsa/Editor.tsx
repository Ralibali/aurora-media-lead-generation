// Fields for one row of the log, whatever its kind. Used for new rows, for the AI's suggestions and for changes.
import { useEffect, useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { activeEnergy, addDays, format, scaleItem, span, sumItems, type Body, type Draft, type Entry, type FoodItem, type Kind } from "../../supabase/functions/halsa/model.ts";
import { effortOf, efforts } from "./activities";
import type { Store } from "./store";
import { useStore } from "./store";
import { dayOf, duration, instant, timeOf } from "./time";
import { Choices, MOODS, parse, Sheet, Stepper, Weather } from "./ui";

const show = (value: number | undefined, decimals: number) =>
  value === undefined ? "" : String(Math.round(value * 10 ** decimals) / 10 ** decimals).replace(".", ",");

/** Keeps what is typed as text, so "87," can become "87,4". */
export function NumberField({ label, value, onValue, unit, decimals = 0, compact = false }: {
  label: string; value: number | undefined; onValue: (value: number) => void; unit: string; decimals?: number; compact?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(show(value, decimals));
  const typing = useRef(false);
  useEffect(() => { if (!typing.current) setText(show(value, decimals)); }, [value, decimals]);
  return (
    <div className={compact ? "number compact" : "number"}>
      <label htmlFor={id} className={compact ? "visually-hidden" : undefined}>{label}</label>
      <span>
        <input id={id} inputMode={decimals ? "decimal" : "numeric"} autoComplete="off" value={text}
          onFocus={() => { typing.current = true; }}
          onBlur={() => { typing.current = false; setText(show(value, decimals)); }}
          onChange={event => { setText(event.target.value); const next = parse(event.target.value); if (next !== null && next >= 0) onValue(next); }} />
        {unit}
      </span>
    </div>
  );
}

const PORTIONS = [{ value: 0.5, label: "½" }, { value: 1, label: "1" }, { value: 1.5, label: "1½" }, { value: 2, label: "2" }];
const times = (body: Body, factor: number): Body => {
  const scaled: Body = { ...body };
  for (const key of ["kcal", "ml"] as const) if (body[key] !== undefined) scaled[key] = Math.round(body[key]! * factor);
  for (const key of ["protein", "carbs", "fat", "fiber"] as const) if (body[key] !== undefined) scaled[key] = Math.round(body[key]! * factor * 10) / 10;
  return scaled;
};

type Edit = { draft: Draft; onChange: (draft: Draft) => void };

function MealFields({ draft, onChange }: Edit) {
  // Portions always count from the first amounts, so going back to 1 gives them back exactly.
  const [base, setBase] = useState<Body>(draft.body);
  const [portion, setPortion] = useState(1);
  const initial = useRef(draft.body.items);
  const apply = (next: Body, factor: number) => {
    setBase(next); setPortion(factor);
    const items = next.items?.map(item => scaleItem(item, item.grams * factor));
    onChange({ ...draft, body: { ...draft.body, ...(items ? { items, ...sumItems(items) } : times(next, factor)) } });
  };
  const setItems = (items: FoodItem[]) => apply({ ...base, items }, portion);
  const { body } = draft;
  return <>
    <Choices label="Portion" options={PORTIONS} value={portion} onChange={value => apply(base, value)} />
    {body.items?.length ? (
      <ul className="items">
        {body.items.map((item, i) => (
          <li key={i}>
            <span className="item-name">{item.name}</span>
            <NumberField compact label={`Gram ${item.name}`} unit="g" value={item.grams}
              onValue={grams => {
                if (grams < 1 || grams > 5000) return;
                const reference = initial.current?.[i];
                setItems(base.items!.map((row, j) => j === i ? scaleItem(reference?.name === row.name ? reference : row, grams / portion) : row));
              }} />
            <span className="item-kcal">{format(item.kcal)} kcal</span>
            {body.items!.length > 1 && <button type="button" className="quiet" aria-label={`Ta bort ${item.name}`} onClick={() => { initial.current = initial.current?.filter((_, j) => j !== i); setItems(base.items!.filter((_, j) => j !== i)); }}><Trash2 size={17} /></button>}
          </li>
        ))}
      </ul>
    ) : (
      <div className="numbers">
        {([["kcal", "Energi", "kcal", 0], ["protein", "Protein", "g", 1], ["carbs", "Kolhydrater", "g", 1], ["fat", "Fett", "g", 1]] as const).map(([key, label, unit, decimals]) => (
          <NumberField key={key} label={label} unit={unit} decimals={decimals} value={body[key]} onValue={value => apply({ ...base, [key]: value / portion }, portion)} />
        ))}
      </div>
    )}
  </>;
}

function DrinkFields({ draft, onChange }: Edit) {
  const [base] = useState(draft.body);
  const [amount, setAmount] = useState(String(draft.body.ml ?? 250));
  return <>
    <Stepper label="Mängd" unit="ml" min={10} max={3000} step={50} value={amount} onChange={value => {
      setAmount(value);
      const ml = parse(value);
      if (ml) onChange({ ...draft, body: { ...draft.body, ...times(base, ml / (base.ml || ml)), ml: Math.round(ml) } });
    }} />
    {!!draft.body.kcal && <p className="hint">{format(draft.body.kcal)} kcal{draft.body.alcohol ? ". Alkohol räknas inte som vätska." : ""}</p>}
  </>;
}

/** A few to pick from by hand. Everything else is written in the owner's own words. */
const SPORTS = ["Styrketräning", "Löpning", "Promenad", "Cykling", "Fotboll", "Simning", "Racketsport", "Annat"];

/** Light, medium or hard. The energy follows at once. */
export function EffortPicker({ body, weight, onChange }: { body: Body; weight: number; onChange: (body: Body) => void }) {
  const levels = efforts(body.title ?? "", body.met!);
  const chosen = levels.reduce((best, met, i) => Math.abs(met - body.met!) < Math.abs(levels[best] - body.met!) ? i : best, 0);
  return <Choices label="Hur hårt var det?" options={[{ value: 0, label: "Lätt" }, { value: 1, label: "Medel" }, { value: 2, label: "Hårt" }]} value={chosen}
    onChange={value => onChange({ ...body, met: levels[value], kcal: activeEnergy(levels[value], weight, body.minutes ?? 0) })} />;
}

function WorkoutFields({ draft, onChange, weight, fresh }: Edit & { weight: number; fresh: boolean }) {
  const { body } = draft, { met } = body;
  const [minutes, setMinutes] = useState(String(body.minutes ?? 45));
  const change = (next: Body) => onChange({ ...draft, body: next.met ? { ...next, kcal: activeEnergy(next.met, weight, next.minutes ?? 0) } : next });
  return <>
    {fresh && <Choices label="Aktivitet" options={SPORTS.map(sport => ({ value: sport, label: sport }))} value={body.title ?? SPORTS[0]} onChange={title => change({ ...body, title, met: effortOf(title)[1] })} />}
    <Stepper label="Längd" unit="min" min={5} max={600} step={5} value={minutes} onChange={value => {
      setMinutes(value);
      const time = Math.round(parse(value) ?? 0);
      // A measured value from the watch follows the length. The app's own estimates are worked out again.
      change({ ...body, minutes: time, ...(!met && { kcal: Math.round((body.kcal ?? 0) * (time / (body.minutes || time || 1))) }) });
    }} />
    {!!met && <EffortPicker body={body} weight={weight} onChange={change} />}
    <p className="hint">{body.kcal ? `Ungefär ${format(body.kcal)} kcal utöver vila${body.km ? `, ${format(body.km, 1)} km` : ""}` : "Räknas som vila och ger ingen extra energi."}</p>
  </>;
}

function SleepFields({ draft, onChange }: Edit) {
  const { from, to, minutes, deep, rem } = draft.body;
  const [text, setText] = useState(() => show((minutes ?? 0) / 60, 1));
  const set = (part: { from?: string; to?: string }) => {
    const next = { from: from ?? "23:00", to: to ?? "07:00", ...part };
    onChange({ ...draft, time: next.to, body: { ...draft.body, ...next, minutes: span(next.from, next.to) || 1440, deep: undefined, rem: undefined, core: undefined } });
  };
  if (minutes && !from) {
    return <Stepper label="Sömn" unit="timmar" min={0.5} max={16} step={0.5} decimals={1} value={text} onChange={value => {
      setText(value);
      const hours = parse(value);
      if (hours) onChange({ ...draft, body: { ...draft.body, minutes: Math.round(hours * 60) } });
    }} />;
  }
  return <>
    <div className="pair">
      <label>Somnade<input type="time" value={from ?? "23:00"} onChange={event => event.target.value && set({ from: event.target.value })} /></label>
      <label>Vaknade<input type="time" value={to ?? "07:00"} onChange={event => event.target.value && set({ to: event.target.value })} /></label>
    </div>
    <p className="hint">{duration(minutes ?? 0)} sömn{deep && rem ? `, varav ${duration(deep)} djup och ${duration(rem)} REM` : ""}</p>
  </>;
}

function WeightFields({ draft, onChange }: Edit) {
  const [text, setText] = useState(() => (draft.body.kg ?? 80).toFixed(1).replace(".", ","));
  return <Stepper label="Vikt" unit="kg" min={35} max={300} step={0.1} decimals={1} value={text} onChange={value => {
    setText(value);
    const kg = parse(value);
    if (kg) onChange({ ...draft, body: { ...draft.body, kg } });
  }} />;
}

export function MoodPicker({ value, onPick }: { value: number | null; onPick: (level: number) => void }) {
  return (
    <div className="moods" role="group" aria-label="Hur mår du?">
      {MOODS.map(({ level, label }) => (
        <button key={level} type="button" aria-pressed={value === level} onClick={() => onPick(level)}><Weather level={level} />{label}</button>
      ))}
    </div>
  );
}

export function DraftFields({ draft, onChange, weight, fresh = false }: Edit & { weight: number; fresh?: boolean }) {
  const { kind, body } = draft;
  const named = kind === "food" || kind === "drink" || (kind === "workout" && !fresh);
  return (
    <div className="fields">
      {named && <label className="field">{kind === "workout" ? "Aktivitet" : "Namn"}<input value={body.title ?? ""} maxLength={90} onChange={event => onChange({ ...draft, body: { ...body, title: event.target.value } })} /></label>}
      {kind === "food" && <MealFields draft={draft} onChange={onChange} />}
      {kind === "drink" && <DrinkFields draft={draft} onChange={onChange} />}
      {kind === "workout" && <WorkoutFields draft={draft} onChange={onChange} weight={weight} fresh={fresh} />}
      {kind === "sleep" && <SleepFields draft={draft} onChange={onChange} />}
      {kind === "weight" && <WeightFields draft={draft} onChange={onChange} />}
      {kind === "mood" && <MoodPicker value={body.level ?? null} onPick={level => onChange({ ...draft, body: { ...body, level } })} />}
      {kind !== "sleep" && <label className="field inline">Tid<input type="time" value={draft.time ?? "12:00"} onChange={event => event.target.value && onChange({ ...draft, time: event.target.value })} /></label>}
    </div>
  );
}

// ---------- rows ----------

/** Turn a draft into a row on the right day. */
export function toEntry(draft: Draft, day: string, today: string, thumb?: string | null, source: Entry["source"] = "manual"): Entry {
  const target = draft.daysAgo ? addDays(today, -draft.daysAgo) : day;
  const time = draft.time ?? (draft.kind === "sleep" ? draft.body.to ?? "07:00" : target === dayOf() ? timeOf() : "12:00");
  return { id: crypto.randomUUID(), day: target, at: instant(target, time), kind: draft.kind, source, body: draft.body, thumb: thumb ?? null };
}

export function rowText({ kind, body }: Pick<Entry, "kind" | "body">): { title: string; value: string } {
  if (kind === "weight") return { title: "Vikt", value: `${format(body.kg ?? 0, 1)} kg` };
  if (kind === "sleep") return { title: `${body.nap ? "Tupplur" : "Sömn"}${body.from && body.to ? ` ${body.from} till ${body.to}` : ""}`, value: duration(body.minutes ?? 0) };
  if (kind === "workout") return { title: body.title ?? "Aktivitet", value: `${format(body.minutes ?? 0)} min` };
  if (kind === "mood") return { title: MOODS.find(mood => mood.level === body.level)?.label ?? "Mående", value: "" };
  if (kind === "drink") return { title: body.title ?? "Dryck", value: `${format(body.ml ?? 0)} ml` };
  if (kind === "task") return { title: body.title ?? "På planen", value: "Klart" };
  return { title: body.title ?? "Mat", value: `${format(body.kcal ?? 0)} kcal` };
}

/** What a suggestion holds, short enough to approve at a glance. */
export function draftText(draft: Draft) {
  const parts = draft.kind === "food" ? draft.body.items?.map(item => `${item.name} ${format(item.grams)} g`).join(", ")
    : draft.kind === "drink" && draft.body.kcal ? `${format(draft.body.kcal)} kcal`
    : draft.kind === "workout" ? [draft.body.km && `${format(draft.body.km, 1)} km`, draft.body.kcal && `${format(draft.body.kcal)} kcal`].filter(Boolean).join(", ") : "";
  return { ...rowText(draft), parts };
}

/** In the food card a drink counts by its energy, in the drink list by its volume. */
export function Rows({ entries, onOpen, energy = false }: { entries: Entry[]; onOpen: (entry: Entry) => void; energy?: boolean }) {
  if (!entries.length) return null;
  return (
    <ul className="rows">
      {entries.map(entry => {
        const { title, value } = rowText(entry);
        return (
          <li key={entry.id}>
            <button type="button" onClick={() => onOpen(entry)}>
              {entry.thumb ? <img src={entry.thumb} alt="" width={44} height={44} /> : <time>{entry.kind === "drink" && entry.source === "apple" ? "Dag" : timeOf(entry.at)}</time>}
              <span className="row-title">{title}{entry.thumb && <small>{timeOf(entry.at)}</small>}{entry.source === "apple" && <small>Från Apple Hälsa</small>}</span>
              <span className="row-value">{energy ? `${format(entry.body.kcal ?? 0)} kcal` : value}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** A step from the year plan is ticked where it stands, never typed in here. */
type Typed = Exclude<Kind, "task">;
const NEW: Record<Typed, { title: string; button: string }> = {
  food: { title: "Lägg in mat för hand", button: "Spara maten" }, drink: { title: "Dryck", button: "Lägg till" },
  workout: { title: "Aktivitet", button: "Spara aktiviteten" }, weight: { title: "Vikt", button: "Spara vikten" },
  sleep: { title: "Sömn", button: "Spara sömnen" }, mood: { title: "Mående", button: "Spara" },
};

/** Add a row by hand, with the day's other rows of the same kind underneath. */
export function AddSheet({ kind, store, onClose, onEdit }: { kind: Typed; store: Store; onClose: () => void; onEdit: (entry: Entry) => void }) {
  const { state, view, today } = useStore(store);
  const weight = state?.weights.at(-1)?.kg ?? state?.profile?.startWeight ?? 80;
  const [draft, setDraft] = useState<Draft>(() => {
    const time = view.day === today ? timeOf() : "12:00";
    if (kind === "food") return { kind, time, body: { title: "", kcal: 0, protein: 0, carbs: 0, fat: 0 } };
    if (kind === "drink") return { kind, time, body: { title: "Vatten", ml: 250, kcal: 0 } };
    if (kind === "workout") return { kind, time, body: { title: "Styrketräning", minutes: 45, met: 5, kcal: activeEnergy(5, weight, 45) } };
    if (kind === "weight") return { kind, time: view.day === today ? time : "07:00", body: { kg: weight } };
    if (kind === "sleep") return { kind, time: "06:30", body: { from: "23:00", to: "06:30", minutes: 450 } };
    return { kind, time, body: { level: 3 } };
  });
  const rows = state?.entries.filter(entry => entry.kind === kind) ?? [];
  const ready = kind !== "food" || (!!draft.body.title?.trim() && !!draft.body.kcal);
  return (
    <Sheet title={NEW[kind].title} onClose={onClose}>
      <DraftFields draft={draft} onChange={setDraft} weight={weight} fresh />
      <button type="button" className="primary" disabled={!ready} onClick={() => { store.save([toEntry(draft, view.day, today)]); onClose(); }}>{NEW[kind].button}</button>
      {rows.length > 0 && <section className="sheet-list"><h3>Redan loggat</h3><Rows entries={rows} onOpen={onEdit} /></section>}
    </Sheet>
  );
}

export function EditSheet({ entry, store, onClose }: { entry: Entry; store: Store; onClose: () => void }) {
  const { state } = useStore(store);
  const [draft, setDraft] = useState<Draft>({ kind: entry.kind, body: entry.body, time: timeOf(entry.at) });
  const weight = state?.weights.at(-1)?.kg ?? 80;
  const save = () => {
    const time = entry.kind === "sleep" ? draft.body.to ?? draft.time! : draft.time!;
    const changed: Entry = { ...entry, at: instant(entry.day, time), body: draft.body, source: entry.source === "ai" ? "ai" : "manual" };
    store.change({ type: "save", entries: [changed] }, "Ändrat", () => store.change({ type: "save", entries: [entry] }));
    onClose();
  };
  return (
    <Sheet title="Ändra" onClose={onClose}>
      {entry.body.note && <p className="hint">{entry.body.note}</p>}
      <DraftFields draft={draft} onChange={setDraft} weight={weight} />
      <div className="actions">
        <button type="button" className="secondary" onClick={() => { store.remove(entry); onClose(); }}><Trash2 size={18} /> Ta bort</button>
        <button type="button" className="primary" onClick={save}>Spara</button>
      </div>
    </Sheet>
  );
}
