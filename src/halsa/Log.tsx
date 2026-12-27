// Write a sentence or take a photo, check what the AI made of it, save.
import { useEffect, useRef, useState } from "react";
import { Camera, Pencil, Plus, Trash2 } from "lucide-react";
import { addDays, format, type Draft, type Repeat } from "../../supabase/functions/halsa/model.ts";
import { halfNight, momentOf, onRightDay, parseLog, wholeNight } from "./activities";
import type { Portions } from "./foodBank";
import { FoodPicker } from "./FoodPicker";
import { BackendError } from "./backend";
import { needsHelp } from "./companion";
import { DraftFields, draftText, EffortPicker, toEntry } from "./Editor";
import { preparePhoto, type Photo } from "./photo";
import { forget, recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { HelpNote } from "./Support";
import { dayName, longDate, timeOf } from "./time";
import { Sheet } from "./ui";
import { tickEntry } from "./yearLocal";

const CERTAINTY = { hög: "Beräknat från mängden.", medel: "Uppskattning.", låg: "Osäker mängd eller näring." } as const;
/** Each tells what it can do. Tapping one fills the field. */
const EXAMPLES = ["La mig 22, vaknade 06", "Två ägg och en banan", "30 min promenad"];
const BOTH_TIMES = "När la du dig? Skriv båda tiderna, till exempel: la mig 23 och vaknade 06:30.";
interface QuickMeal { name: string; meals: Draft[] }
const isMeal = (draft: Draft) => draft.kind === "food" || draft.kind === "drink";

export function PhotoButton({ onPhoto, className, children }: { onPhoto: (file: File) => void; className: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <input type="file" accept="image/*" className="visually-hidden" onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) onPhoto(file);
      }} />
      {children}
    </label>
  );
}

export function LogSheet({ store, file, onClose, onManual }: { store: Store; file: File | null; onClose: () => void; onManual: (kind: "food" | "workout" | "sleep") => void }) {
  const { state, view, today } = useStore(store);
  const [allowAI, setAllowAI] = useState(() => recall<boolean>("allow-ai") ?? true);
  const [bank, setBank] = useState(false);
  const [origin, setOrigin] = useState<"local" | "ai" | "quick" | "mixed">("ai");
  const [quick, setQuick] = useState(() => recall<QuickMeal[]>("meals") ?? []);
  const [shortcut, setShortcut] = useState("");
  const updateQuick = (next: QuickMeal[]) => { setQuick(next); remember("meals", next); };
  const [text, setText] = useState(() => file ? "" : recall<string>("draft") ?? "");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [aiRows, setAiRows] = useState<boolean[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [fix, setFix] = useState("");
  const [fixes, setFixes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const weight = state?.weights.at(-1)?.kg ?? state?.profile?.startWeight ?? 80;
  // Steps that the log ticks by itself need no words of their own.
  const steps = state?.year?.goals.filter(goal => !goal.done).flatMap(goal => goal.tasks.filter(task => !task.auto).map(task => ({ ...task, goal: goal.id }))) ?? [];
  // A bedtime from last night waits here until the owner writes when he woke up.
  const [bed] = useState(() => { const kept = recall<number>("bed"); return kept && Date.now() - kept < 16 * 3_600_000 ? kept : null; });

  useEffect(() => () => running.current?.abort(), []);
  // The field is in the page before the tap is over, so the phone lets it take focus.
  useEffect(() => { if (!file) field.current?.focus(); }, [file]);

  function showLocal(rows: Draft[], kind: "local" | "quick" = "local") {
    setAiRows(rows.map(() => false));
    setOpen(null); setFix(""); setFixes([]); setError(""); setDrafts(rows); setOrigin(kind); setBank(false);
  }
  async function ask(words: string, picture: Photo | null) {
    if (!picture) {
      const match = quick.find(q => q.name.toLowerCase() === words.toLowerCase());
      if (match) return showLocal(match.meals, "quick");
      const now = new Date(), live = view.day === today, local = parseLog(words, recall<Portions>("portions") ?? {}, weight, now, steps);
      // A correction goes to the AI, which reads it together with what was first written.
      if (local && !/^rättelse:/im.test(words)) return showLocal(live ? onRightDay(local, now) : local);
      const half = halfNight(words, now);
      if (half) {
        if (!live) return setError(BOTH_TIMES);
        const moment = momentOf(half, now);
        if (half.side === "bed") {
          remember("bed", moment); remember("draft", "");
          store.say(`Läggdags ${timeOf(new Date(moment))}. Skriv när du vaknar, så räknas sömnen ut.`);
          return onClose();
        }
        const night = bed && wholeNight(bed, moment);
        return night ? showLocal(onRightDay([night], now)) : setError(BOTH_TIMES);
      }
    }
    if (!allowAI) {
      setError(picture ? "Bilder kräver AI. Ta bort bilden eller aktivera AI nedan." : "Hela texten gick inte att tolka lokalt. Skriv om, sök i matbanken eller aktivera AI nedan.");
      return;
    }
    running.current?.abort();
    const run = running.current = new AbortController();
    setBusy(true); setError("");
    const time = view.day === today ? timeOf() : "12:00";
    try {
      // The weight goes to the owner's own server, which works out the energy. The AI never sees it.
      const answer = await store.backend.ask({ text: words, image: picture?.image, day: view.day, time, weight }, run.signal);
      if (run.signal.aborted) return;
      if (answer.drafts.length) {
        setOrigin("ai");
        setAiRows(answer.drafts.map(() => true));
        const rows = view.day === today ? onRightDay(answer.drafts, new Date()) : answer.drafts;
        setDrafts(rows.map(draft => ({ ...draft, time: draft.time ?? (draft.kind === "sleep" ? undefined : time) })));
        setOpen(null); setFix("");
      }
      if (answer.message) setError(answer.message);
      else if (!answer.drafts.length) setError("Hittade inget att logga. Skriv vad det var och ungefär hur mycket eller hur länge.");
    } catch (cause) {
      if (run.signal.aborted) return;
      setError(cause instanceof BackendError && cause.status === 0 ? "AI kräver nät. Texten ligger kvar. Du kan också söka i matbanken." : (cause as Error).message);
    } finally { if (running.current === run) setBusy(false); }
  }
  async function take(next: File) {
    setError("");
    try {
      const prepared = await preparePhoto(next);
      setPhoto(prepared);
      return prepared;
    } catch (cause) { setError((cause as Error).message); return null; }
  }
  // Show a local preview first. Only the explicit submit can send the image.
  const started = useRef(false);
  useEffect(() => {
    if (!file || started.current) return;
    started.current = true;
    void take(file);
  });

  const write = (value: string) => { setText(value); remember("draft", value); };
  const save = () => {
    if (busy || !drafts?.length) return;
    if (shortcut.trim() && drafts.every(isMeal)) {
      const name = shortcut.trim();
      updateQuick([{ name, meals: drafts.map(({ kind, body }) => ({ kind, body })) }, ...quick.filter(q => q.name.toLowerCase() !== name.toLowerCase())].slice(0, 20));
    }
    const firstMeal = drafts!.findIndex(isMeal);
    const rows = drafts!.map((draft, i) => draft.kind === "task" ? tickEntry({ id: draft.body.task!, title: draft.body.title! }, draft.body.goal!, view.day, today) : toEntry(draft, view.day, today, i === firstMeal ? photo?.thumb : null, aiRows[i] ? "ai" : "manual"));
    const elsewhere = [...new Set(rows.map(row => row.day))].filter(day => day !== view.day);
    const heavy = drafts!.some(({ kind, body }) => kind === "mood" && body.level! <= 2);
    store.save(rows, heavy ? "Sparat. Fint att du skrev det." : elsewhere.length ? `Sparat på ${dayName(elsewhere[0], today).toLowerCase()}` : undefined);
    if (drafts!.some(draft => draft.kind === "sleep" && !draft.body.nap)) forget("bed");
    remember("draft", "");
    onClose();
  };
  const again = (repeat: Repeat) => {
    store.save([toEntry({ kind: repeat.kind, body: repeat.body }, view.day, today)], `${repeat.body.title} loggat`);
    onClose();
  };
  const when = view.day === today ? "" : `, ${dayName(view.day, today).toLowerCase()}`;

  if (bank) return <FoodPicker onBack={() => setBank(false)} onChoose={row => {
    showLocal([...(drafts ?? []), row]);
    if (drafts && aiRows.some(Boolean)) { setOrigin("mixed"); setAiRows([...aiRows, false]); }
  }} />;

  if (drafts) {
    const change = (i: number, next: Draft) => setDrafts(rows => rows!.map((row, j) => j === i ? next : row));
    const meals = drafts.filter(isMeal), active = drafts.filter(draft => draft.kind === "workout");
    const burned = active.reduce((total, { body }) => total + (body.kcal ?? 0), 0);
    const sum = (key: "kcal" | "protein") => meals.reduce((total, draft) => total + (draft.body[key] ?? 0), 0);
    return (
      <Sheet key="review" title={`Stämmer det här${when}?`} onClose={onClose} tall>
        <div className={busy ? "review dim" : "review"} aria-busy={busy}>
          {(photo || meals.length > 0 || burned > 0) && <div className="review-top">
            {photo && <img src={photo.image} alt="Bilden du tog" />}
            {meals.length > 0 && <p><b className="dots">{format(sum("kcal"))}</b> kcal<br />{format(sum("protein"))} g protein</p>}
            {burned > 0 && <p className="burned"><b className="dots">+{format(burned)}</b> kcal<br />för rörelse</p>}
          </div>}
          <p className="hint">{origin === "quick" ? "Ditt snabbval" : origin === "local" ? meals.length ? "Matbanken · uppskattade mängder" : "Uträknat på din telefon" : origin === "mixed" ? "AI och matbanken" : "AI-förslag"} · kontrollera innan du sparar.</p>
          {error && <p className="notice" role="alert">{error}</p>}
          {drafts.map((draft, i) => {
            const { title, value, parts } = draftText(draft);
            return (
              <section key={i} className="draft" aria-label={title}>
                {open === i
                  ? <DraftFields draft={draft} weight={weight} onChange={next => change(i, { ...next, body: { ...next.body,
                    note: next.body.note?.replace(/^(?:[\d,]+ × \d+ (?:g|ml) (?:som förslag|från din portion)|Räknat på \d+ minuter)\.\s*(?:Ändra om det var längre eller kortare\.)?/, "") || undefined } })} />
                  : <div className="draft-sum"><h3>{title}</h3><b>{value}</b>{parts && <p>{parts}</p>}</div>}
                {open !== i && draft.kind === "workout" && !!draft.body.met && draft.body.met > 1 && <EffortPicker body={draft.body} weight={weight} onChange={body => change(i, { ...draft, body })} />}
                {!!draft.daysAgo && <p className="hint">Sparas på {dayName(addDays(today, -draft.daysAgo), today).toLowerCase()}, {longDate(addDays(today, -draft.daysAgo))}.</p>}
                {(draft.body.note || draft.body.certainty) && <p className="hint">{draft.body.certainty && `${CERTAINTY[draft.body.certainty]} `}{draft.body.note}</p>}
                <div className="draft-tools">
                  {open !== i && draft.kind !== "task" && <button type="button" className="quiet" onClick={() => setOpen(i)}><Pencil size={17} /> Ändra</button>}
                  {drafts.length > 1 && <button type="button" className="quiet" aria-label={`Ta bort ${title}`} onClick={() => { setOpen(null); setAiRows(rows => rows.filter((_, j) => j !== i)); setDrafts(rows => rows!.filter((_, j) => j !== i)); }}><Trash2 size={17} /> Ta bort</button>}
                </div>
              </section>
            );
          })}
          {meals.length === drafts.length && <>
            {drafts.length < 12 && <button type="button" className="secondary" disabled={busy} onClick={() => setBank(true)}><Plus size={16}/> Lägg till från matbanken</button>}
            <details className="quick-save">
              <summary>Spara som snabbval</summary>
              <label className="field">Namn på måltiden
                <input placeholder="Min frukost" maxLength={40} value={shortcut} onChange={e => setShortcut(e.target.value)} />
              </label>
              <p className="hint">Sparas med måltiden på den här enheten tills du loggar ut. Samma namn ersätter ett tidigare snabbval.</p>
            </details>
          </>}
          {(origin === "ai" || active.length > 0) && allowAI && <form className="fix" onSubmit={event => {
            event.preventDefault();
            if (!fix.trim()) return;
            // Every correction so far goes along: the AI does not remember the last round.
            const all = [...fixes, fix.trim()];
            setFixes(all);
            void ask([text.trim(), ...all.map(line => `Rättelse: ${line}`)].filter(Boolean).join("\n"), photo);
          }}>
            <label className="field">Stämmer inte? Skriv vad som är fel
              <input value={fix} onChange={event => setFix(event.target.value)} placeholder={active.length && !meals.length ? "Det var längdskidor i lugn takt" : "Det var laxfilé, inte kyckling"} enterKeyHint="send" />
            </label>
            <button className="secondary" disabled={busy || !fix.trim()}>{busy ? "Räknar…" : origin === "ai" ? "Räkna om" : "Räkna om med AI"}</button>
          </form>}
          <button type="button" className="quiet" disabled={busy} onClick={() => { setDrafts(null); setError(""); setFixes([]); setShortcut(""); }}>Tillbaka till beskrivningen</button>
        </div>
        <div className="sheet-foot"><button type="button" className="primary" onClick={save} disabled={busy}>Spara</button></div>
      </Sheet>
    );
  }

  return (
    <Sheet title={when ? `Vad hände ${dayName(view.day, today).toLowerCase()}?` : "Skriv som du pratar"} onClose={onClose} tall>
      <form onSubmit={event => { event.preventDefault(); if (text.trim() || photo) void ask(text.trim(), photo); }}>
        <div className="compose">
          {photo && <span className="compose-photo"><img src={photo.image} alt="Bilden du tog" /><button type="button" className="round" aria-label="Ta bort bilden" onClick={() => { running.current?.abort(); setBusy(false); setPhoto(null); }}><Trash2 size={17} /></button></span>}
          <textarea ref={field} data-autofocus={file ? undefined : ""} aria-label="Beskriv med egna ord" rows={photo ? 2 : 3} disabled={busy} value={text} maxLength={1500} onChange={event => write(event.target.value)}
            placeholder={photo ? "Lägg till något som inte syns, till exempel stekt i smör" : "La mig 21 och vaknade 07. Åt två ägg och gick 30 min"} />
        </div>
        {!photo && !text.trim() && !busy && <div className="meal-chips examples" aria-label="Exempel">{(bed ? ["Vaknade nu", ...EXAMPLES.slice(1)] : EXAMPLES).map(example =>
          <button key={example} type="button" onClick={() => { write(example); field.current?.focus(); }}>{example}</button>)}</div>}
        {needsHelp(text) && <HelpNote />}
        {error && <p className="notice" role="alert">{error}</p>}
        <div className="actions">
          <PhotoButton className="secondary" onPhoto={next => void take(next)}><Camera size={19} /> {photo ? "Byt bild" : "Ta bild"}</PhotoButton>
          <button className="primary" disabled={busy || (!text.trim() && !photo)}>{busy ? <><i className="thinking" aria-hidden="true"><b /><b /><b /></i> Räknar…</> : "Räkna ut"}</button>
        </div>
      </form>
      <p className="hint">{allowAI ? `Mat, rörelse, sömn${steps.length ? ", vikt och det du har på planen" : " och vikt"} i samma fält. Telefonen tolkar först. Bilder och det den inte förstår går till Googles AI.` : `Mat, rörelse, sömn${steps.length ? ", vikt och det du har på planen" : " och vikt"} i samma fält. Allt tolkas på telefonen.`}</p>
      {!photo && !busy && <>
        {quick.length > 0 && <section><h3>Mina snabbval</h3>{quick.map(q => <div className="quick-line" key={q.name}>
          <button type="button" onClick={() => showLocal(q.meals, "quick")}>{q.name}</button>
          <button className="round" type="button" aria-label={`Ta bort snabbval ${q.name}`} onClick={() => updateQuick(quick.filter(x => x !== q))}><Trash2 size={16}/></button>
        </div>)}</section>}
      </>}
      {!photo && <section className="sheet-list">
        {!!state?.repeats.length && <>
          <h3>Logga igen</h3>
          <ul className="repeats">
            {state.repeats.map(repeat => (
              <li key={repeat.key}><button type="button" onClick={() => again(repeat)}><Plus size={18} /><span>{repeat.body.title}</span><small>{repeat.kind === "workout" ? `${format(repeat.body.minutes ?? 0)} min` : `${format(repeat.body.kcal ?? 0)} kcal`}</small></button></li>
            ))}
          </ul>
        </>}
      </section>}
      {!busy && <details className="other-ways"><summary>Andra sätt och AI</summary>
        <div className="meal-chips">
          <button type="button" onClick={() => setBank(true)}>Sök i matbanken</button>
          <button type="button" onClick={() => onManual("food")}>Mat för hand</button>
          <button type="button" onClick={() => onManual("workout")}>Aktivitet från lista</button>
          <button type="button" onClick={() => onManual("sleep")}>Sömn med klockslag</button>
        </div>
        <label className="check-routine"><input type="checkbox" checked={allowAI} onChange={event => {
          setAllowAI(event.target.checked); remember("allow-ai", event.target.checked); setError("");
        }}/> Använd AI vid behov</label>
        <p className="hint">AI används först när du trycker på Räkna ut. Då går bilden eller texten till Google via Lovable. Din vikt och dina mätvärden skickas aldrig dit.</p>
      </details>}
    </Sheet>
  );
}
