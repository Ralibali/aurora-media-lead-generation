import { useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Download, Moon, Plus, Sun, SunMedium, Trash2 } from "lucide-react";
import { addDays, isDay, isTime, type Shifts, type Totals } from "../../supabase/functions/halsa/model.ts";
import { endDay, exportText, isWork, keyFor, labelOf, mergeRoster, overnight, parseRoster, relativeDay, repeatSlot, times, workDay, type Slot, type Work } from "./roster";
import { shortestBreak, sleepReview } from "./shiftReview";
import { duration, monday, shortDate, weekday } from "./time";
import { Sheet } from "./ui";

type Props = { rows: Slot[]; totals: Totals[]; now: Date; initial: string; close: () => void; save: (rows: Slot[]) => boolean; shifts?: Shifts; onShifts: (shifts: Shifts) => void };
const icons = [Sun, SunMedium, Moon];
/** Examples until the owner has saved times of his own. They are kept with the goal on the server, not in this file. */
const EXAMPLES = [["day", "Dag", "07:00", "16:00"], ["evening", "Kväll", "14:00", "22:00"], ["night", "Natt", "21:00", "07:00"]] as const;
const templates = (own?: Shifts) => EXAMPLES.map(([name, title, from, to]) => ({ name, title, from: own?.[name]?.[0] ?? from, to: own?.[name]?.[1] ?? to }));

function OwnTimes({ shifts, onShifts }: Pick<Props, "shifts" | "onShifts">) {
  const [times, setTimes] = useState(() => templates(shifts));
  const valid = times.every(({ from, to }) => isTime(from) && isTime(to) && from !== to);
  return <details className="own-times" open={!shifts}><summary>Mina passtider</summary>
    <p className="hint">{shifts ? "Knapparna Dag, Kväll och Natt använder de här tiderna." : "Ställ in dina tider en gång. Sedan lägger du in varje pass med ett tryck."}</p>
    {times.map(({ name, title, from, to }, i) => <fieldset key={name} className="own-time"><legend>{title}</legend>
      {(["from", "to"] as const).map(end => <label key={end}><span className="visually-hidden">{title} {end === "from" ? "börjar" : "slutar"}</span>
        <input type="time" value={end === "from" ? from : to} onChange={event => setTimes(rows => rows.map((row, j) => j === i ? { ...row, [end]: event.target.value } : row))} /></label>)}
    </fieldset>)}
    <button type="button" className="secondary" disabled={!valid} onClick={() => onShifts(Object.fromEntries(times.map(({ name, from, to }) => [name, [from, to]])))}><Check size={18} /> Spara mina tider</button>
  </details>;
}
const sort = (s: Slot) => isWork(s) ? s.from : "";
const show = (s: Slot) => s.off ? "Ledig" : `${labelOf(s)} · ${times(s)}`;
const errorText = "Det gick inte att spara på enheten. Kontrollera ledigt utrymme i webbläsaren.";
const fullDay = (day: string) => `${weekday(day)} ${shortDate(day)} ${day.slice(0, 4)}`;

function ImportTimes({ current, year, apply, back }: {
  current: Slot[]; year: number; apply: (rows: Slot[]) => void; back: () => void;
}) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof parseRoster> | null>(null);
  const [error, setError] = useState("");
  const [omit, setOmit] = useState<Set<number>>(new Set());
  const review = (input: string) => {
    try {
      const result = parseRoster(input, year);
      if (!result.slots.length) { setError("Inga giltiga tider hittades. Använd datum och tider som i exemplet."); return; }
      setPreview(result); setError(""); setOmit(new Set());
    } catch (e) { setError((e as Error).message); }
  };
  if (preview) {
    const result = mergeRoster(current, preview.slots.filter((_, i) => !omit.has(i)));
    return <>
      <p>Kontrollera datum och tider. Markera bara dina egna pass. Kalendern läses på den här enheten.</p>
      {preview.skipped > 0 && <p role="status" className="notice">Överhoppade rader eller händelser · {preview.skipped}. Lägg in dem för hand.</p>}
      <p className="hint">Nya {result.accepted.length} · Dubletter {result.duplicates.length} · Krockar {result.conflicts.length}</p>
      <ul className="shift-select">{preview.slots.map((s, i) => <li key={i}>
        <label className="check-routine"><input type="checkbox" checked={!omit.has(i)} onChange={() => {
          const next = new Set(omit); if (next.has(i)) next.delete(i); else next.add(i); setOmit(next);
        }} /><span>{fullDay(s.day)}<br/>{show(s)}
          {result.conflicts.includes(s) ? " · Krock" : result.duplicates.includes(s) ? " · Dublett" : ""}</span></label>
      </li>)}</ul>
      <button className="quiet" type="button" onClick={() => setPreview(null)}>Ändra underlaget</button>
      <div className="sheet-foot">
        {!!result.conflicts.length && <p className="notice">Avmarkera krockarna innan du sparar.</p>}
        <button type="button" className="primary" disabled={!result.accepted.length || !!result.conflicts.length}
          onClick={() => apply(result.merged)}>Spara {result.accepted.length === 1 ? "en ny rad" : `${result.accepted.length} nya rader`}</button>
      </div>
    </>;
  }
  return <>
    <p>Klistra in en rad per pass eller välj en fil nedan. Har du ett foto kan du kopiera tiderna från det och justera dem här. Utan årtal används {year}. Skriv hela datumet vid årsskiftet. Lägg till ”prel” efter en osäker tid.</p>
    <label className="field">Datum och tider
      <textarea className="shift-text" rows={6} value={text} autoComplete="off" autoCorrect="off" spellCheck={false}
        onChange={e => setText(e.target.value)} placeholder={`${year}-01-05 07:00–15:30\n06/01 21-07\n07/01 ledig`} />
    </label>
    {error && <p className="notice" role="alert">{error}</p>}
    <button type="button" className="primary" disabled={!text.trim()} onClick={() => review(text)}>Granska tider</button>
    <label className="secondary">Välj kalenderfil eller textfil
      <input type="file" className="visually-hidden" accept=".ics,.txt,text/calendar,text/plain" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        if (file.size > 1_000_000) { setError("Välj en fil som är mindre än 1 MB."); return; }
        try { review(await file.text()); } catch { setError("Kunde inte läsa filen. Du kan klistra in tiderna i stället."); }
      }}/>
    </label>
    <p className="hint">Importera en fil med dina arbetstider. I en kalenderfil (.ics) läses enstaka tidsatta händelser i lokal tid eller UTC. Titlar, platser och beskrivningar sparas aldrig. Heldagar, återkommande händelser och okända tidszoner hoppas över. Importen är en kopia, ingen löpande synk.</p>
    <button type="button" className="quiet" onClick={back}><ChevronLeft size={17}/> Till schemat</button>
  </>;
}

function backup(rows: Slot[]) {
  const url = URL.createObjectURL(new Blob([exportText(rows) + "\n"], { type: "text/plain;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: "mina-tider.txt" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Schedule({ rows, totals, now, initial, close, save, shifts, onShifts }: Props) {
  const situation = workDay(rows, now), today = situation.day, common = templates(shifts);
  const [first, setFirst] = useState(monday(initial));
  const [mode, setMode] = useState<"week" | "edit" | "import">("week");
  const [editing, setEditing] = useState<Slot | null>(null);
  const [day, setDay] = useState(initial);
  const [off, setOff] = useState(false);
  const [tentative, setTentative] = useState(false);
  const [from, setFrom] = useState(common[0].from), [to, setTo] = useState(common[0].to);
  const [count, setCount] = useState("1"), [interval, setIntervalDays] = useState("7");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const [notification, setNotification] = useState("");
  const edit = (start: string, slot?: Slot) => {
    setEditing(slot ?? null); setDay(start); setOff(!!slot?.off); setCount("1"); setIntervalDays("7");
    setTentative(!!slot && isWork(slot) && !!slot.tentative);
    const example = slot && isWork(slot) ? slot : common[0];
    setFrom(example.from); setTo(example.to); setMode("edit"); setError(""); setRemove(false); setNotification("");
  };
  const back = () => { setError(""); setMode("week"); };
  const apply = (next: Slot[], notice: string, date?: string) => {
    if (!save(next)) { setError(errorText); return; }
    if (date) setFirst(monday(date));
    setNotification(notice); back();
  };
  /** One tap puts a shift or a day off on an empty day. */
  const put = (slot: Slot) => {
    const { merged, accepted } = mergeRoster(rows, [slot]);
    if (accepted.length) { setError(""); apply(merged, `${fullDay(slot.day)}: ${show(slot)}`); }
    else setError(`${show(slot)} krockar med ett pass som redan finns ${shortDate(slot.day)} eller dagen intill.`);
  };
  if (mode === "import") return <Sheet key="import" title="Läs in arbetstider" tall onClose={back}>
    {error && <p className="notice" role="alert">{error}</p>}
    <ImportTimes current={rows} year={Number(today.slice(0, 4))} back={back} apply={next => apply(next, "Dina tider är sparade.")} />
  </Sheet>;
  if (mode === "edit") {
    const slot: Slot = off ? { day, off: true } : { day, from, to, ...(tentative ? { tentative: true } : {}) };
    const valid = isDay(day) && (off || (isTime(from) && isTime(to) && from !== to));
    const series = valid ? repeatSlot(slot, Number(count), Number(interval)) : [];
    const others = rows.filter(s => !editing || keyFor(s) !== keyFor(editing));
    const { merged, conflicts, duplicates } = mergeRoster(others, series);
    const problems = [...conflicts, ...duplicates];
    return <Sheet key="edit" title={editing ? "Ändra en dag" : "Lägg in arbetstid"} tall onClose={back}>
      <label className="field">Datum<input type="date" min="2000-01-01" max="2099-12-31" value={day} onChange={e => setDay(e.target.value)} /></label>
      <div className="meal-chips shift-choices">{common.map(({ title, from: a, to: b }, i) => {
        const Icon = icons[i];
        return <button type="button" key={title} aria-pressed={!off && from === a && to === b}
          onClick={() => { setFrom(a); setTo(b); setOff(false); }}><Icon size={16}/> {title}</button>;
      })}<button type="button" aria-pressed={off} onClick={() => setOff(true)}>Ledig</button></div>
      {off ? <p className="hint">Inget nytt pass börjar den dagen. Ett tidigare nattpass kan fortfarande sluta på morgonen.</p> : <>
        <div className="pair">
          <label>Börjar<input type="time" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label>Slutar<input type="time" value={to} onChange={e => setTo(e.target.value)} /></label>
        </div>
        <p className="hint">{valid && overnight(slot as Work) ? `Slutar ${shortDate(addDays(day, 1))} kl. ${to} nästa dag.` :
          editing ? "Ändringen gäller bara den här dagen." : shifts ? "Ändra tiderna om passet avviker." : "Tiderna är exempel. Ändra dem så att de passar dig."}</p>
        <div>
          <label className="check-routine"><input type="checkbox" checked={tentative} onChange={e => setTentative(e.target.checked)}/> Preliminärt pass</label>
          {tentative && <p className="hint">Du ser tiden i schemat. Råden väntar tills du bekräftar passet genom att ta bort markeringen.</p>}
        </div>
      </>}
      {!editing && <>
        <div className="pair">
          <label>Antal gånger<input inputMode="numeric" value={count} maxLength={2} onChange={e => setCount(e.target.value.replace(/\D/g, ""))}/></label>
          <label>Dagar mellan<input inputMode="numeric" value={interval} maxLength={2} onChange={e => setIntervalDays(e.target.value.replace(/\D/g, ""))}/></label>
        </div>
        <p className="hint">{series.length > 1 ? `${series.length} tillfällen, sista ${fullDay(series.at(-1)!.day)}. Du kan ändra varje datum för sig.` :
          "Välj en gång för ett enstaka pass. Tre gånger med 14 dagar mellan ger tre pass varannan vecka."}</p>
      </>}
      {!valid ? <p className="notice" role="alert">Ange datum och två olika klockslag.</p> : !series.length ?
        <p className="notice" role="alert">Välj 1–52 tillfällen med 1–84 dagar mellan.</p> : problems.length > 0 &&
          <p className="notice" role="alert">Tiden krockar med en annan rad eller finns redan den {shortDate(problems[0].day)}.</p>}
      {error && <p className="notice" role="alert">{error}</p>}
      {editing && (remove ? <div className="stack">
        <p>Ta bort {show(editing).toLowerCase()} den {shortDate(editing.day)}?</p>
        <button type="button" className="secondary" onClick={() => apply(others, "Raden är borttagen.", editing.day)}>Ja, ta bort raden</button>
        <button type="button" className="quiet" onClick={() => setRemove(false)}>Behåll</button>
      </div> : <button type="button" className="quiet" onClick={() => setRemove(true)}><Trash2 size={17}/> Ta bort raden</button>)}
      <div className="sheet-foot">
        <button type="button" className="primary" disabled={!series.length || !!problems.length || remove}
          onClick={() => apply(merged, "Schemat är sparat.", day)}><Check size={18}/> Spara i schemat</button>
        <button type="button" className="quiet" onClick={back}>Avbryt</button>
      </div>
    </Sheet>;
  }
  const last = addDays(first, 6);
  const gap = shortestBreak(rows, now, first);
  const sleep = sleepReview(rows, now, totals);
  const later = rows.filter(s => !s.off && s.day > last && s.day >= today).slice(0, 6);
  return <Sheet key="week" title="Mitt schema" tall onClose={close}>
    {!!notification && <p className="hint" role="status">{notification}</p>}
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="shift-nav">
      <button type="button" className="round" aria-label="Föregående schemavecka" onClick={() => setFirst(addDays(first, -7))}><ChevronLeft size={20}/></button>
      <button type="button" className="quiet" onClick={() => setFirst(monday(today))}>
        <strong>{shortDate(first)} – {shortDate(last)} {last.slice(0, 4)}</strong><small>Denna vecka</small>
      </button>
      <button type="button" className="round" aria-label="Nästa schemavecka" onClick={() => setFirst(addDays(first, 7))}><ChevronRight size={20}/></button>
    </div>
    {gap && <details className="shift-review" key={first}>
      <summary>{gap.title}</summary>
      <p>{gap.detail}</p><p>{gap.tip}</p>
      <small>Kortaste uppehållet under ett dygn inför veckans återstående pass med fasta tider. Tiden säger inget om hur mycket du har sovit.</small>
    </details>}
    <div className="shift-week">{Array.from({ length: 7 }, (_, i) => {
      const date = addDays(first, i), slots = rows.filter(s => s.day === date).sort((a, b) => sort(a).localeCompare(sort(b)));
      const night = rows.find((s): s is Work => isWork(s) && overnight(s) && endDay(s) === date && s.to !== "00:00");
      return <div key={date} className={date === today ? "shift-date selected" : "shift-date"}>
        <b>{date === today ? "Idag" : weekday(date).slice(0, 3)} {Number(date.slice(8))}</b>
        <div>
          {night && <button type="button" className="carry" onClick={() => edit(night.day, night)}>{night.tentative ? "Prel. " : ""}Fortsätter till {night.to}</button>}
          {slots.map(s => <button key={keyFor(s)} className="shift-defined" type="button" onClick={() => edit(date, s)}>
            {s.off ? night ? "Ledig efteråt" : "Ledig" : times(s)}<ChevronRight size={15}/></button>)}
          {!slots.length && <span className="shift-quick" role="group" aria-label={`Välj pass ${fullDay(date)}`}>
            {common.map(({ name, title, from: a, to: b }) => <button key={name} type="button" aria-label={`${title} ${a} till ${b}, ${fullDay(date)}`} onClick={() => put({ day: date, from: a, to: b })}>{title}</button>)}
            <button type="button" aria-label={`Ledig ${fullDay(date)}`} onClick={() => put({ day: date, off: true })}>Ledig</button>
          </span>}
        </div>
        {!slots.some(s => s.off) && <button type="button" className="round" aria-label={`Lägg till ${fullDay(date)}`} onClick={() => edit(date)}><Plus size={18}/></button>}
      </div>;
    })}</div>
    <OwnTimes key={JSON.stringify(shifts ?? null)} shifts={shifts} onShifts={next => { onShifts(next); setNotification("Dina passtider är sparade."); }} />
    <button type="button" className="secondary" onClick={() => edit(first <= today && last >= today ? today : first)}><Plus size={18}/> Lägg in en dag</button>
    <button type="button" className="secondary" onClick={() => setMode("import")}><CalendarDays size={18}/> Läs in flera pass</button>
    {sleep && <details className="shift-review">
      <summary>Din sömn och dina pass</summary>
      <p>Registrerad sömn de senaste 28 avslutade dagarna, räknat som median.</p>
      <p>När nattpasset slutar · {duration(sleep.night)} ({sleep.nights} dagar)<br/>
        Övriga arbetsdagar · {duration(sleep.regular)} ({sleep.others} dagar)</p>
      <p>{sleep.tip}</p>
      <small>Jämförelsen visar ett mönster i din logg. Den förklarar inte orsaken. Dagar utan värden, preliminära och blandade pass har lämnats utanför.</small>
      <a href="https://www.prevent.se/skiftarbete" target="_blank" rel="noreferrer">Prevent om skiftarbete</a>
    </details>}
    {!!later.length && <section className="shift-later"><h3>Kommande pass efter veckan</h3>
      {later.map(s => <button type="button" key={keyFor(s)} onClick={() => setFirst(monday(s.day))}>{relativeDay(s.day, today)}<b>{times(s)}</b><ChevronRight size={16}/></button>)}
    </section>}
    <p className="hint">+1 betyder att passet slutar nästa dag. Tiderna följer telefonens klocka. Schemat finns bara på den här enheten och tas bort vid utloggning.</p>
    {!!rows.length && <button type="button" className="quiet" onClick={() => backup(rows)}><Download size={18}/> Spara en kopia av mina tider</button>}
  </Sheet>;
}
