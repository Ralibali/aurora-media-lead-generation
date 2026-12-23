// Write a sentence or take a photo, check what the AI made of it, save.
import { useEffect, useRef, useState } from "react";
import { Camera, Pencil, Plus, Trash2 } from "lucide-react";
import { format, type Draft, type Repeat } from "../../supabase/functions/halsa/model.ts";
import { BackendError } from "./backend";
import { DraftFields, draftText, toEntry } from "./Editor";
import { preparePhoto, type Photo } from "./photo";
import { recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { dayName, timeOf } from "./time";
import { Sheet } from "./ui";

const CERTAINTY = { hög: "Säker uträkning.", medel: "Rimlig uppskattning.", låg: "Grov gissning, kontrollera mängden." } as const;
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

export function LogSheet({ store, file, onClose, onManual }: { store: Store; file: File | null; onClose: () => void; onManual: () => void }) {
  const { state, view, today } = useStore(store);
  const [text, setText] = useState(() => file ? "" : recall<string>("draft") ?? "");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [fix, setFix] = useState("");
  const [fixes, setFixes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const weight = state?.weights.at(-1)?.kg ?? state?.profile?.startWeight ?? 80;

  useEffect(() => () => running.current?.abort(), []);
  // The field is in the page before the tap is over, so the phone lets it take focus.
  useEffect(() => { if (!file) field.current?.focus(); }, [file]);

  async function ask(words: string, picture: Photo | null) {
    running.current?.abort();
    const run = running.current = new AbortController();
    setBusy(true); setError("");
    const time = view.day === today ? timeOf() : "12:00";
    try {
      const answer = await store.backend.ask({ text: words, image: picture?.image, day: view.day, time, weight }, run.signal);
      if (run.signal.aborted) return;
      if (answer.drafts.length) {
        setDrafts(answer.drafts.map(draft => ({ ...draft, time: draft.time ?? (draft.kind === "sleep" ? undefined : time) })));
        setOpen(null); setFix("");
      }
      if (answer.message) setError(answer.message);
      else if (!answer.drafts.length) setError("Hittade inget att logga. Skriv vad det var och ungefär hur mycket.");
    } catch (cause) {
      if (run.signal.aborted) return;
      setError(cause instanceof BackendError && cause.status === 0 ? "Du behöver nät för att räkna ut maten. Texten ligger kvar här." : (cause as Error).message);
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
  // A photo from the bar starts at once. Words can be added afterwards.
  const started = useRef(false);
  useEffect(() => {
    if (!file || started.current) return;
    started.current = true;
    void take(file).then(prepared => prepared && ask("", prepared));
  });

  const write = (value: string) => { setText(value); remember("draft", value); };
  const save = () => {
    const firstMeal = drafts!.findIndex(isMeal);
    store.save(drafts!.map((draft, i) => toEntry(draft, view.day, today, i === firstMeal ? photo?.thumb : null, "ai")));
    remember("draft", "");
    onClose();
  };
  const again = (repeat: Repeat) => {
    store.save([toEntry({ kind: repeat.kind, body: repeat.body }, view.day, today)], `${repeat.body.title} loggat`);
    onClose();
  };
  const when = view.day === today ? "" : `, ${dayName(view.day, today).toLowerCase()}`;

  if (drafts) {
    const meals = drafts.filter(isMeal);
    const sum = (key: "kcal" | "protein") => meals.reduce((total, draft) => total + (draft.body[key] ?? 0), 0);
    return (
      <Sheet title={`Stämmer det här${when}?`} onClose={onClose} tall>
        <div className={busy ? "review dim" : "review"} aria-busy={busy}>
          {(photo || meals.length > 0) && <div className="review-top">
            {photo && <img src={photo.image} alt="Bilden du tog" />}
            {meals.length > 0 && <p><b className="dots">{format(sum("kcal"))}</b> kcal<br />{format(sum("protein"))} g protein</p>}
          </div>}
          {error && <p className="notice" role="alert">{error}</p>}
          {drafts.map((draft, i) => {
            const { title, value, parts } = draftText(draft);
            return (
              <section key={i} className="draft" aria-label={title}>
                {open === i
                  ? <DraftFields draft={draft} weight={weight} onChange={next => setDrafts(rows => rows!.map((row, j) => j === i ? next : row))} />
                  : <div className="draft-sum"><h3>{title}</h3><b>{value}</b>{parts && <p>{parts}</p>}</div>}
                {(draft.body.note || draft.body.certainty) && <p className="hint">{draft.body.certainty && `${CERTAINTY[draft.body.certainty]} `}{draft.body.note}</p>}
                <div className="draft-tools">
                  {open !== i && <button type="button" className="quiet" onClick={() => setOpen(i)}><Pencil size={17} /> Ändra</button>}
                  {drafts.length > 1 && <button type="button" className="quiet" aria-label={`Ta bort ${title}`} onClick={() => { setOpen(null); setDrafts(rows => rows!.filter((_, j) => j !== i)); }}><Trash2 size={17} /> Ta bort</button>}
                </div>
              </section>
            );
          })}
          <form className="fix" onSubmit={event => {
            event.preventDefault();
            if (!fix.trim()) return;
            // Every correction so far goes along: the AI does not remember the last round.
            const all = [...fixes, fix.trim()];
            setFixes(all);
            void ask([text.trim(), ...all.map(line => `Rättelse: ${line}`)].filter(Boolean).join("\n"), photo);
          }}>
            <label className="field">Stämmer inte? Skriv vad som är fel
              <input value={fix} onChange={event => setFix(event.target.value)} placeholder="Det var laxfilé, inte kyckling" enterKeyHint="send" />
            </label>
            <button className="secondary" disabled={busy || !fix.trim()}>{busy ? "Räknar…" : "Räkna om"}</button>
          </form>
        </div>
        <div className="sheet-foot"><button type="button" className="primary" onClick={save} disabled={busy}>Spara</button></div>
      </Sheet>
    );
  }

  return (
    <Sheet title={`Vad har du ätit, druckit eller gjort${when}?`} onClose={onClose} tall>
      <form onSubmit={event => { event.preventDefault(); if (text.trim() || photo) void ask(text.trim(), photo); }}>
        <div className="compose">
          {photo && <span className="compose-photo"><img src={photo.image} alt="Bilden du tog" /><button type="button" className="round" aria-label="Ta bort bilden" onClick={() => { running.current?.abort(); setBusy(false); setPhoto(null); }}><Trash2 size={17} /></button></span>}
          <textarea ref={field} data-autofocus={file ? undefined : ""} aria-label="Beskriv med egna ord" rows={photo ? 2 : 3} value={text} maxLength={1500} onChange={event => write(event.target.value)}
            placeholder={photo ? "Lägg till något som inte syns, till exempel stekt i smör" : "Två smörgåsar med ost och en kaffe med mjölk"} />
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        <div className="actions">
          <PhotoButton className="secondary" onPhoto={next => void take(next)}><Camera size={19} /> {photo ? "Byt bild" : "Ta bild"}</PhotoButton>
          <button className="primary" disabled={busy || (!text.trim() && !photo)}>{busy ? <><i className="thinking" aria-hidden="true"><b /><b /><b /></i> Räknar…</> : "Räkna ut"}</button>
        </div>
      </form>
      {!photo && <section className="sheet-list">
        {!!state?.repeats.length && <>
          <h3>Logga igen</h3>
          <ul className="repeats">
            {state.repeats.map(repeat => (
              <li key={repeat.key}><button type="button" onClick={() => again(repeat)}><Plus size={18} /><span>{repeat.body.title}</span><small>{format(repeat.body.kcal ?? 0)} kcal</small></button></li>
            ))}
          </ul>
        </>}
        <button type="button" className="quiet" onClick={onManual}>Lägg in mat för hand i stället</button>
      </section>}
    </Sheet>
  );
}
