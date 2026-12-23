import { useMemo, useState } from "react";
import { Bookmark, Check, ChevronLeft, Search } from "lucide-react";
import { format, type Draft } from "../../supabase/functions/halsa/model.ts";
import { byNumber, findFoods, foods, fromBank, labels, official, references, source, titleOf, unitOf, type Food, type Portions } from "./foodBank";
import { recall, remember } from "./storage";
import { parse, Sheet } from "./ui";

export function FoodPicker({ onBack, onChoose }: { onBack: () => void; onChoose: (draft: Draft) => void }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState<Food | null>(null);
  const [amount, setAmount] = useState("");
  const [saved, setSaved] = useState<Portions>(() => recall<Portions>("portions") ?? {});
  const choices = useMemo(() => {
    const matches = findFoods(query);
    if (query.trim()) return matches;
    const favs = Object.keys(saved).map(id => byNumber.get(Number(id))).filter((f): f is Food => !!f);
    return Array.from(new Set([...favs, ...matches]));
  }, [query, saved]);
  const pick = (food: Food) => {
    setSelected(food);
    setAmount(String(saved[food.id] ?? food.portion));
  };
  if (selected) {
    const item = selected, title = titleOf(item), unit = unitOf(item);
    const n = parse(amount) ?? 0;
    const valid = Number.isInteger(n) && n > 0 && n <= 5000 && n * item.values[0]! <= 600000;
    const reference = references[String(item.id) as keyof typeof references];
    const isSaved = !!saved[item.id];
    const save = () => {
      const next = { ...saved };
      if (saved[item.id] === n) delete next[item.id];
      else next[item.id] = n;
      setSaved(next); remember("portions", next);
    };
    return <Sheet key="detail" title={title} onClose={() => setSelected(null)} tall>
      <button type="button" className="back-bank" onClick={() => setSelected(null)}><ChevronLeft size={18} /> Till matbanken</button>
      {title !== item.name && <p>{item.name}</p>}
      <label className="field">Mängd i {unit === "ml" ? "milliliter" : "gram"}
        <span className="with-unit"><input inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)} /><i>{unit}</i></span>
      </label>
      <div className="meal-chips">
        {Array.from(new Set([item.portion, 100, item.drink ? 330 : 150, item.drink ? 500 : 250])).map(v =>
          <button key={v} type="button" aria-pressed={n === v} onClick={() => setAmount(String(v))}>{v} {unit}</button>)}
      </div>
      {valid ? <>
        <button type="button" className="bookmark" onClick={save}><Bookmark size={19} fill={isSaved ? "currentColor" : "none"} />
          {saved[item.id] === n ? "Ta bort min portion" : isSaved ? "Uppdatera min portion" : "Kom ihåg min portion"}</button>
        <p className="hint">Din portion lagras på den här enheten tills du loggar ut. Den används för en enhet när du skriver utan vikt eller volym.</p>
        <dl className="nutrients">{labels.map(([label, suffix], idx) => {
          const v = item.values[idx];
          if (v == null || idx === 16 && !v) return null;
          const scaled = v * n / 100;
          return <div key={label}><dt>{label}</dt><dd>{format(scaled, idx === 0 || !scaled ? 0 : scaled < 1 ? 2 : 1)} {suffix}</dd></div>;
        })}</dl>
      </> : <p className="notice" role="alert">Ange en rimlig mängd i hela {unit}.</p>}
      <p className="hint">{reference ? <>Jämförprodukt från <a href={reference.url} target="_blank" rel="noreferrer">{reference.name}</a>. Ditt recept kan skilja sig.</> :
        <><a href={official} target="_blank" rel="noreferrer">{source}</a>, nr {item.id}.</>} Per 100 g, omräknat till din mängd. {item.drink && "För dryck räknas 1 ml som cirka 1 g. "}Uppgifter som saknas visas inte.</p>
      <div className="sheet-foot"><button type="button" className="primary" disabled={!valid} onClick={() => onChoose(fromBank(item, n))}><Check size={18} /> Granska {n} {unit}</button></div>
    </Sheet>;
  }
  return <Sheet key="search" title="Matbanken" onClose={onBack} tall>
    <label className="field"><span><Search size={16}/> Sök bland {format(foods.length)} livsmedel och rätter</span>
      <input type="search" placeholder="Till exempel lax, ris eller kvarg" value={query} onChange={event => { setQuery(event.target.value); setLimit(20); }} />
    </label>
    <p className="hint">{query.trim() ? `${choices.length} träffar` : "Egna portioner och vanliga val"}. Värden per 100 g. Sökningen stannar på enheten.</p>
    <ul className="repeats bank-results">
      {choices.slice(0, limit).map(f => <li key={f.id}>
        <button type="button" onClick={() => pick(f)}>
          {!!saved[f.id] && <Bookmark size={15} fill="currentColor" />}
          <span>{f.name}{f.id < 0 && <small>Jämförprodukt</small>}</span><small>{f.values[0]} kcal</small>
        </button>
      </li>)}
    </ul>
    {!choices.length && <p>Prova ett kortare ord eller beskriv hela måltiden i matloggen.</p>}
    {choices.length > limit && <button type="button" className="secondary" onClick={() => setLimit(limit + 30)}>Visa fler</button>}
    <p className="hint"><a href={official} target="_blank" rel="noreferrer">{source}</a>. Urval och omräkning av näringsvärden enligt <a href="https://creativecommons.org/licenses/by/4.0/deed.sv" target="_blank" rel="noreferrer">CC BY 4.0</a>. Två jämförprodukter har egna källor. Portionsstorlekar är förslag.</p>
    <button type="button" className="secondary" onClick={onBack}>Tillbaka till matloggen</button>
  </Sheet>;
}
