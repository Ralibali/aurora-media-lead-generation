// Shows how today's energy target came about: the base, and what the owner has done on top of an ordinary day.
import { format, type Plan, type Profile } from "../../supabase/functions/halsa/model.ts";
import type { Movement } from "./movement";
import type { Store } from "./store";
import { kilos } from "./time";
import { Sheet } from "./ui";

export function TargetSheet({ store, profile, base, moved, eaten, onClose }: {
  store: Store; profile: Profile; base: Plan; moved: Movement; eaten: number; onClose: () => void;
}) {
  const goal = base.kcal + moved.extra, left = goal - eaten;
  const own = profile.kcal != null;
  return <Sheet title="Så räknas dagens mål" onClose={onClose}>
    <dl className="sum">
      <div><dt>Grundmål<small>{own ? "Ditt eget mål, utan träning" : base.perWeek < -0.03 ? `En vanlig dag utan träning, i takt mot ${kilos(profile.goalWeight)} kg` : "En vanlig dag utan träning"}</small></dt><dd>{format(base.kcal)}</dd></div>
      {!moved.off && moved.rows.map((row, i) => <div key={i} className="tone-steps"><dt>{row.label}<small>{row.detail}</small></dt><dd>+{format(row.kcal)}</dd></div>)}
      <div className="sum-total"><dt>Dagens mål</dt><dd>{format(goal)} kcal</dd></div>
      <div><dt>Ätit och druckit</dt><dd>{format(eaten)}</dd></div>
      <div className="sum-total"><dt>{left < 0 ? "Över målet" : "Kvar"}</dt><dd>{format(Math.abs(left))} kcal</dd></div>
    </dl>
    {!moved.off && !moved.rows.length && <p className="hint">Ingen extra rörelse än. En vanlig dag ingår redan i grundmålet. Skriv vad du har gjort, eller låt klockan räkna.</p>}
    {!moved.off && moved.rows.length > 0 && <p className="hint">Tilläggen avrundas nedåt till hela tiotal. Det du ändå gör av med i vila är borträknat, för det ingår i grundmålet. Klockan och appen uppskattar bara. Går inte vikten som du vill, ändra grundmålet under Inställningar.</p>}
    <label className="check-routine"><input type="checkbox" checked={!moved.off} onChange={event => store.change({ type: "profile", profile: { ...profile, moves: event.target.checked } })} /> Räkna in rörelse i dagens mål</label>
  </Sheet>;
}
