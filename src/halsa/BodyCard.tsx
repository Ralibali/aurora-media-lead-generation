// The body's own figures from the watch, each beside what is usual for the owner.
import { useState } from "react";
import { ChevronRight, MoveDown, MoveUp } from "lucide-react";
import type { State, Totals } from "../../supabase/functions/halsa/model.ts";
import { sources } from "./daily";
import { readings } from "./readings";
import { ReadingList } from "./Sync";
import { Sheet } from "./ui";
import { bodyToday } from "./vitals";

export function BodyCard({ state, total }: { state: State; total: Totals }) {
  const [open, setOpen] = useState(false);
  const values = bodyToday(state, total);
  if (!values.length) return null;
  return <>
    <section className="card wide body-card" aria-label="Kroppen">
      <header><span className="card-name tone-sleep">Kroppen</span><button type="button" className="quiet" onClick={() => setOpen(true)}>Alla värden <ChevronRight size={16} /></button></header>
      <ul>{values.map(({ key, label, value, unit, compare, apart }) => (
        <li key={key}><span>{label}</span><b><i className="dots">{value}</i> {unit}</b><small className={apart ? "apart" : undefined}>{apart > 0 ? <MoveUp size={13} /> : apart < 0 ? <MoveDown size={13} /> : null}{compare}</small></li>
      ))}</ul>
    </section>
    {open && <Sheet title="Alla värden från telefonen" onClose={() => setOpen(false)} tall>
      <ReadingList known={readings(state)} />
      <p className="hint">Det vanliga är medianen av dina senaste fyra veckor. En enskild natt säger lite. Mediciner, höjd över havet, alkohol och sjukdom kan påverka värdena, enligt <a target="_blank" rel="noreferrer" href={sources.vitals[1]}>Apple</a>.</p>
    </Sheet>}
  </>;
}
