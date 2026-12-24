// The signals as calm rows. Each opens to what was seen, what may lie behind and what to do.
import { useState } from "react";
import { Check, ChevronRight, HeartPulse, Info, TriangleAlert } from "lucide-react";
import { sources } from "./daily";
import { LEVELS, type Signal } from "./signals";
import { recall, remember } from "./storage";
import { Sheet } from "./ui";

const ICONS = { 1: Info, 2: TriangleAlert, 3: HeartPulse };
interface Seen { day: string; ids: string[] }
/** More than this at once would be a wall of warnings. The rest open with a tap. */
const FIRST = 2;

export function SignalList({ found, day, quiet }: { found: Signal[]; day: string; quiet: boolean }) {
  const [seen, setSeen] = useState<string[]>(() => { const kept = recall<Seen>("signals-seen"); return kept?.day === day && Array.isArray(kept.ids) ? kept.ids : []; });
  const [open, setOpen] = useState<Signal | null>(null);
  const [all, setAll] = useState(false);
  // The calm view leaves out all but what should be looked into.
  const shown = found.filter(({ id, level }) => !seen.includes(id) && (!quiet || level === 3));
  const hide = (id: string) => {
    const ids = [...seen, id];
    setSeen(ids); remember("signals-seen", { day, ids } satisfies Seen); setOpen(null);
  };
  return <>
    {shown.length > 0 && <ul className="signals" aria-label="Signaler">
      {(all ? shown : shown.slice(0, FIRST)).map(signal => {
        const Icon = ICONS[signal.level];
        return <li key={signal.id}><button type="button" className={`signal level-${signal.level}`} onClick={() => setOpen(signal)}>
          <Icon size={20} /><span><small>{LEVELS[signal.level]}</small><b>{signal.title}</b></span><ChevronRight size={18} />
        </button></li>;
      })}
      {!all && shown.length > FIRST && <li><button type="button" className="quiet" onClick={() => setAll(true)}>Visa {shown.length - FIRST} till</button></li>}
    </ul>}
    {open && <Sheet title={open.title} onClose={() => setOpen(null)}>
      <article className="reading">
        {open.seen.length > 0 && <ul className="facts">{open.seen.map(line => <li key={line}>{line}</li>)}</ul>}
        {open.why && <p>{open.why}</p>}
        <p className="next-action">{open.act}</p>
        {open.care && <p className="care-line">{open.care}</p>}
        <a target="_blank" rel="noreferrer" href={sources[open.source][1]}>{sources[open.source][0]}</a>
        {(open.source === "vitals" || open.source === "heart") && <p className="hint">Appen jämför med dina egna värden. Den kan inte avgöra om du är sjuk.</p>}
      </article>
      <button type="button" className="secondary" onClick={() => hide(open.id)}><Check size={18} /> Jag har sett det, göm i dag</button>
    </Sheet>}
  </>;
}
