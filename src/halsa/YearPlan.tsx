import { useId, useRef, useState } from "react";
import { ArrowRight, Check, ChevronRight, Download, FileUp, Heart, Moon, Orbit, Pencil, RotateCcw, Shuffle, X } from "lucide-react";
import { forget, recall, remember } from "./storage";
import { longDate, shortDate } from "./time";
import { Choices, Sheet } from "./ui";
import {
  areas, backup, dayPlan, first, idea, keys, last, monthKey, monthKeyFor, monthPlan, months, newGoal, paces, readYear, restoreYear, revise,
  type Action, type Area, type Goal, type Scores, type Year,
} from "./yearGuide";

type Save = (year: Year) => void;
const localKey = "year-2027";
const monthsShort = (key: string) => `${months[Number(key.slice(5, 7)) - 1][0]} ${key.slice(0, 4)}`;
const privacy = "Planen finns bara i den här webbläsaren. Den rensas vid utloggning. Spara en kopia om du vill ha den kvar.";

function Sunrise() {
  const id = useId();
  return <svg className="year-sun" viewBox="0 0 84 100" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="var(--sleep)"/><stop offset=".7" stopColor="var(--food)"/><stop offset="1" stopColor="var(--steps-light)"/>
      </linearGradient>
    </defs>
    <path d="M3 96V42a39 39 0 0 1 78 0v54Z" stroke="var(--edge)" fill="none"/>
    <path d="M8 68V42a34 34 0 0 1 68 0v26Z" fill={`url(#${id})`}/>
    <circle cx="42" cy="61" r="15" fill="var(--steps-light)"/>
    <path d="M8 55Q30 67 76 60V91H8Z" fill="var(--on-snow)" opacity=".8"/>
    <path d="M8 69Q51 72 76 54V91H8Z" fill="var(--night)"/>
    <path d="M36 71h12m-16 5h19m-11 5h6" stroke="var(--steps-light)" opacity=".7"/>
    <path d="M51 25h10m-5-5v10M27 37h6m-3-3v6" stroke="white" strokeLinecap="round"/>
  </svg>;
}

function CopyPlan({ year, save }: { year: Year | null; save: Save }) {
  const [preview, setPreview] = useState<Year | null>(null);
  const [error, setError] = useState(false);
  function download() {
    const url = URL.createObjectURL(new Blob([backup(year!)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "mitt-2027.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return <details className="year-copy">
    <summary>{year ? "Spara eller läs in en kopia" : "Jag har redan en kopia"}</summary>
    <p className="hint">Filen kan läsas av den som får tag i den. Spara den privat. Den innehåller bara Mitt 2027.</p>
    {year && <button type="button" className="quiet" onClick={download}><Download size={18}/> Spara en kopia</button>}
    <label className="secondary"><FileUp size={18}/> Välj en fil
      <input type="file" className="visually-hidden" accept=".json,application/json" onChange={async event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setPreview(null); setError(false);
        const plan = file.size < 1000000 && await file.text().then(restoreYear).catch(() => null);
        if (plan) setPreview(plan); else setError(true);
      }}/>
    </label>
    {error && <p role="alert">Filen behöver vara en sparad kopia från Mitt 2027.</p>}
    {preview && <div className="year-stack">
      <p>{preview.goals.map(g => areas[g.area][0]).join(" · ")}. {year ? "Den här kopian ersätter din plan och historik." : "Vill du använda den här planen?"}</p>
      <button type="button" className="primary" onClick={() => { save(preview); setPreview(null); }}>{year ? "Ersätt med kopian" : "Använd kopian"}</button>
      <button type="button" className="quiet" onClick={() => setPreview(null)}>Avbryt</button>
    </div>}
  </details>;
}

function Line({ label, text, change, hint }: { label: string; text: string; change: (text: string) => void; hint?: string }) {
  return <label className="field">{label}
    <textarea autoComplete="off" className="shift-text" rows={2} maxLength={160} value={text} placeholder={hint}
      onChange={e => change(e.target.value)}/>
  </label>;
}

function Interview({ year, save, cancel, top }: { year: Year | null; save: Save; cancel: () => void; top: () => void }) {
  const [page, setPage] = useState(0);
  const [goals, setGoals] = useState<Goal[]>(year?.goals ?? []);
  const [reason, setReason] = useState(year?.reason ?? "");
  const [pace, setPace] = useState(year?.pace ?? 3);
  const ready = goals.length > 0 && goals.every(g => g.wish.trim() && g.step.trim() && g.small.trim());
  function jump(index: number) { setPage(index); top(); }
  function change(area: Area, patch: Partial<Goal>) {
    setGoals(goals.map(g => g.area === area ? { ...g, ...patch } : g));
  }
  return <div className="year-stack">
    <div className="year-heading" aria-live="polite">
      <div>
        <b className="year-kicker">Fråga {page + 1} av 3</b>
        <h3>{["Vad vill du ge mer plats åt?", "Vad vill du få ut av 2027?", "Hur ofta känns lagom?"][page]}</h3>
      </div>
      <Sunrise/>
    </div>
    {page === 0 && <>
      <p>Välj upp till tre områden för 2027. Ett räcker fint.</p>
      <div className="year-picks">{keys.map(area => {
        const picked = goals.some(g => g.area === area);
        return <button type="button" key={area} aria-pressed={picked} disabled={!picked && goals.length === 3}
          onClick={() => setGoals(picked ? goals.filter(g => g.area !== area) : [...goals, year?.goals.find(g => g.area === area) ?? newGoal(area)])}>
          {areas[area][0]}{picked && <Check size={17}/>}
        </button>;
      })}</div>
      <p className="hint">{privacy}</p>
    </>}
    {page === 1 && <>
      <p>Här är en början. Ändra orden så att de låter som du.</p>
      {goals.map(g => <section key={g.area} className="year-panel year-stack">
        <b className="year-kicker">{areas[g.area][0]}</b>
        <Line label="Mitt mål" text={g.wish} change={wish => change(g.area, { wish })}/>
        <Line label="Ett vanligt steg" text={g.step} change={step => change(g.area, { step })}/>
        <Line label="När orken är låg" text={g.small} change={small => change(g.area, { small })}/>
      </section>)}
    </>}
    {page === 2 && <>
      <Choices<number> label="Dagar i veckan, alla mål tillsammans" value={pace} onChange={setPace}
        options={paces.map(value => ({ value, label: String(value) }))}/>
      <p>Du väljer dagarna. Efter nattpass får du landa först. Du behöver aldrig ta igen något.</p>
      <Line label="Varför är det viktigt för mig? (valfritt)" text={reason} change={setReason} hint="Jag vill ha mer ork för det jag tycker om."/>
      <p className="hint">{year ? "Dina tidigare steg finns kvar. Egna månadssteg sparas för de områden du behåller." : "Du får ett förslag i taget. Du kan alltid ändra takten senare."}</p>
    </>}
    <div className="actions">
      {(page > 0 || year) && <button type="button" className="quiet" onClick={() => page ? jump(page - 1) : cancel()}>{page ? "Tillbaka" : "Avbryt"}</button>}
      <button type="button" className="primary" disabled={page === 0 ? !goals.length : !ready}
        onClick={() => page === 2 ? save(revise(year, goals, reason, pace)) : jump(page + 1)}>
        {page === 2 ? year ? "Spara ändringar" : "Skapa min plan" : "Fortsätt"} <ArrowRight size={17}/>
      </button>
    </div>
    {!year && page === 0 && <CopyPlan year={null} save={save}/>}
  </div>;
}

type Suggestion = ReturnType<typeof dayPlan>;

function summary(plan: Suggestion) {
  if (plan.entry) return "Du gav ditt mål en stund i dag";
  if (plan.entry === null) return "I dag får du vila";
  if (plan.ended) return "Titta tillbaka på ditt år";
  if (plan.enough) return "Du har hittat din takt den här veckan";
  if (plan.pause) return "Dina mål kan vänta";
  return plan.gentle || plan.options[0].light ? plan.options[0].small : plan.options[0].step;
}

function Today({ plan, year, day, save }: { plan: Suggestion; year: Year; day: string; save: Save }) {
  const [index, setIndex] = useState(0);
  const [mini, setMini] = useState<boolean | null>(null);
  const [show, setShow] = useState(false);
  const goal = plan.options[index % plan.options.length];
  const small = mini ?? !!(plan.gentle || plan.pause || goal.light);
  const task = small ? goal.small : goal.step;
  const { entry, pause, gentle, enough } = plan;
  const waiting = (pause || enough) && !show;
  function log(value: Action | null | undefined) {
    const days = { ...year.days };
    if (value === undefined) delete days[day]; else days[day] = value;
    save({ ...year, days });
  }
  return <div className="year-stack">
    <article className="year-panel year-stack" aria-live="polite">
      <div className="year-heading">
        <div>
          <b className="year-kicker">{plan.ended ? "Året i backspegeln" : `${longDate(day)} · ${plan.warmup ? "Prova på" : "Ditt steg"}`}</b>
          <h3>{plan.ended || entry !== undefined || waiting ? summary(plan) : task}</h3>
        </div>
        <Sunrise/>
      </div>
      {plan.ended ? <p>Du kan se vad du gjorde under Året.</p> :
        entry !== undefined ? <>
          <p>{entry ? entry.text : "Du behöver inte ta igen något i morgon."}</p>
          <button type="button" className="quiet" onClick={() => log(undefined)}><RotateCcw size={17}/> Ångra för i dag</button>
        </> : waiting ? <>
          <p>{enough ? "Vi lämnar plats för annat nu. Nästa vecka börjar på nytt." : pause}</p>
          <button type="button" className="secondary" onClick={() => setShow(true)}>Visa ett steg ändå</button>
        </> : <>
          <p><b>{areas[goal.area][0]}</b> · {goal.wish}</p>
          {(pause || gentle) && <p className="hint">{pause || gentle}</p>}
          <button type="button" className="primary" onClick={() => log({ area: goal.area, text: task })}><Check size={18}/> Det har jag gjort</button>
          <div className="year-links">
            {goal.small !== goal.step && <button type="button" className="quiet" onClick={() => setMini(!small)}>
              <Heart size={16}/> {small ? "Vanligt steg" : "Mindre steg"}
            </button>}
            {plan.options.length > 1 && <button type="button" className="quiet" onClick={() => setIndex(index + 1)}><Shuffle size={16}/> Byt mål</button>}
            <button type="button" className="quiet" onClick={() => log(null)}><Moon size={16}/> Vila i dag</button>
          </div>
        </>}
    </article>
    {!plan.ended && <section className="year-stack">
      <div className="year-spread"><b>Din vecka</b><span>{plan.weekCount > year.pace ? `${plan.weekCount} dagar` : `${plan.weekCount} av ${year.pace} ${year.pace === 1 ? "dag" : "dagar"}`}</span></div>
      <div className="year-meter" aria-hidden="true">{Array.from({ length: year.pace }, (_, i) => <i key={i} className={i < plan.weekCount ? "filled" : ""}/>)}</div>
      <p className="hint">{plan.warmup ? "Prova i din takt. Stegen börjar räknas för 2027 den 1 januari." :
        "Du väljer vilka dagar som passar. En dag räknas en gång, även med flera mål."}</p>
    </section>}
    {plan.review && !plan.pause && !plan.ended && <p>{plan.review}</p>}
    {year.reason && <div className="year-reason"><b className="year-kicker">Det här gör jag för mig</b><p>{year.reason}</p></div>}
  </div>;
}

function Calendar({ year, save, day }: { year: Year; save: Save; day: string }) {
  const [index, setIndex] = useState(day < first ? 0 : day > last ? 11 : Number(day.slice(5, 7)) - 1);
  const [draft, setDraft] = useState<Action | null>(null);
  const key = monthKeyFor(index);
  const action = monthPlan(year, index);
  const [name, title, prompt] = months[index];
  const dates = Object.keys(year.days).filter(d => d.startsWith(key) && d <= day && year.days[d]).sort().reverse();
  function update(value: Action | null) {
    const focus = { ...year.focus };
    if (value) focus[key] = { area: value.area, text: value.text.trim() }; else delete focus[key];
    save({ ...year, focus }); setDraft(null);
  }
  return <div className="year-stack">
    <p>Välj en månad för att se eller ändra ditt steg. Dina mål turas om under veckan.</p>
    <div className="year-months">{months.map(([name], i) => <button type="button" key={name}
      aria-label={name} aria-pressed={i === index} onClick={() => { setIndex(i); setDraft(null); }}>
      {name.slice(0, 3)}{year.focus[monthKeyFor(i)] && <Pencil size={12}/>}
    </button>)}</div>
    <section className="year-panel year-stack" aria-live="polite">
      <b className="year-kicker">{name} · {areas[action.area][0]}</b>
      <h3>{title}</h3>
      <p>{prompt}</p>
      {draft ? <>
        {year.goals.length > 1 && <Choices<Area> label="Fokus" value={draft.area}
          options={year.goals.map(g => ({ value: g.area, label: areas[g.area][0] }))}
          onChange={area => setDraft({ area, text: year.goals.find(g => g.area === area)!.step })}/>}
        <Line label="Mitt steg den här månaden" text={draft.text} change={text => setDraft({ ...draft, text })}/>
        <div className="actions">
          <button type="button" className="quiet" onClick={() => setDraft(null)}>Avbryt</button>
          <button type="button" className="primary" disabled={!draft.text.trim()} onClick={() => update(draft)}>Spara steg</button>
        </div>
        {year.focus[key] && <button type="button" className="quiet" onClick={() => update(null)}>Använd förslaget igen</button>}
      </> : <>
        <div className="year-reason"><b className="year-kicker">Månadens steg</b><p>{action.text}</p></div>
        <button type="button" className="quiet" onClick={() => setDraft(action)}><Pencil size={16}/> Ändra månaden</button>
      </>}
    </section>
    {dates.length > 0 && <details className="year-copy">
      <summary>Gjort i {name.toLowerCase()} · {dates.length} {dates.length === 1 ? "dag" : "dagar"}</summary>
      <ul>{dates.map(d => <li key={d}><b>{shortDate(d)}</b> · {year.days[d]!.text}</li>)}</ul>
    </details>}
    <b>Mina mål för året</b>
    {year.goals.map(g => <p key={g.area}><b>{areas[g.area][0]}</b> · {g.wish}</p>)}
  </div>;
}


function Wheel({ scores }: { scores: Scores }) {
  const x = (i: number, radius: number) => 172 + Math.sin(i * Math.PI / 4) * radius;
  const y = (i: number, radius: number) => 112 - Math.cos(i * Math.PI / 4) * radius;
  const outline = (level?: number) => keys.map((k, i) => {
    const radius = (level ?? scores[k] ?? 0) * 15;
    return `${x(i, radius)},${y(i, radius)}`;
  }).join(" ");
  return <svg className="year-wheel" viewBox="0 0 344 224" aria-hidden="true">
    {[1, 2, 3, 4, 5].map(level => <polygon key={level} points={outline(level)} stroke="var(--edge)" fill="none"/>)}
    {keys.every(k => scores[k]) && <polygon points={outline()} stroke="var(--steps)" strokeWidth="2" fill="var(--steps)" fillOpacity=".15"/>}
    {keys.map((k, i) => {
      const r = (scores[k] ?? 0) * 15;
      return <g key={k}>
        <line x1="172" y1="112" x2={x(i,75)} y2={y(i,75)} stroke="var(--edge)"/>
        {scores[k] && <>
          <line x1="172" y1="112" x2={x(i,r)} y2={y(i,r)} stroke="var(--steps)" strokeWidth="2"/>
          <circle cx={x(i,r)} cy={y(i,r)} r="4" fill="var(--steps-light)"/>
        </>}
        <text x={x(i,128)} y={y(i,98)} textAnchor="middle" dy=".32em" fill={scores[k] ? "var(--steps-light)" : "var(--ink-2)"} fontSize="14">
          {areas[k][0]}
        </text>
      </g>;
    })}
  </svg>;
}

function Balance({ year, save, day, top }: { year: Year; save: Save; day: string; top: () => void }) {
  const current = monthKey(day > last ? last : day);
  const [picked, setPicked] = useState(current);
  const scores = year.balance[picked] ?? {};
  const editable = picked === current && day <= last;
  const tip = editable && idea(year, scores);
  const past = Object.keys(year.balance).filter(m => m < current).sort().reverse();
  function rate(k: Area, value: number) {
    const next = { ...scores };
    if (value === scores[k]) delete next[k]; else next[k] = value;
    const balance = { ...year.balance };
    if (Object.keys(next).length) balance[current] = next; else delete balance[current];
    save({ ...year, balance });
  }
  return <div className="year-stack">
    <h3>Hur känns livet just nu?</h3>
    {past.length ? <Choices<string> label="Min månad" value={picked} onChange={setPicked}
      options={[current, ...past].map(m => ({ value: m, label: monthsShort(m) }))}/> : <b className="year-kicker">{monthsShort(current)}</b>}
    <p className="hint">1 betyder att du saknar något, 5 att det känns bra som det är. {editable ? "Välj fritt. Tryck igen för att ta bort." : "Här ser du dina tidigare svar."}</p>
    <Wheel scores={scores}/>
    {tip && <div className="year-reason"><b className="year-kicker">{areas[tip.area][0]} · Om du vill</b><p>{tip.text}</p></div>}
    {keys.map(k => <div key={k} className="year-rate" role="group" aria-label={areas[k][0]}>
      <span>{areas[k][0]}</span>
      {editable ? [1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${areas[k][0]} ${n} av 5`}
        aria-pressed={scores[k] === n} onClick={() => rate(k, n)}>{n}</button>) : <b>{scores[k] ? `${scores[k]}/5` : "–"}</b>}
    </div>)}
    <button type="button" className="secondary" onClick={top}><Orbit size={17}/> Visa mitt livshjul</button>
    <p className="hint">Hjulet visar bara dina egna svar. Du kan lämna områden öppna och stämma av igen nästa månad.</p>
  </div>;
}

const tabs = ["I dag", "Året", "Balans"] as const;
type Page = typeof tabs[number] | "edit";

export function YearPlan(props: Parameters<typeof dayPlan>[1] & { quiet: boolean }) {
  const [year, setYear] = useState(() => readYear(recall(localKey)));
  const [page, setPage] = useState<Page | null>(null);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const plan = year && dayPlan(year, props);
  function top() {
    const sheet = panel.current?.closest("dialog");
    if (sheet) { sheet.scrollTop = 0; sheet.focus(); }
  }
  function navigate(next: Page | null) {
    setDeleting(false); setPage(next); top();
  }
  function save(value: Year) {
    setFailed(!remember(localKey, value));
    setYear(value);
  }
  function finish(value: Year) { save(value); navigate("I dag"); }
  if (props.day > last && !year) return null;
  return <>
    <button type="button" className="year-open" aria-label="Öppna Mitt 2027" onClick={() => navigate(year ? "I dag" : "edit")}>
      <Orbit size={21}/><span><b>Mitt 2027</b>
        {!props.quiet && <span>{plan ? summary(plan) : "Vad vill du ge mer plats åt? Tre korta frågor."}</span>}
      </span><ChevronRight size={17}/>
    </button>
    {page && <Sheet title="Mitt 2027" onClose={() => navigate(null)} tall>
      <div className="year-stack year-body" ref={panel}>
        {failed && <p role="alert">Det gick inte att spara på enheten. Spara en kopia innan du lämnar sidan.</p>}
        {page === "edit" || !year ? <Interview year={year} save={finish} cancel={() => navigate("I dag")} top={top}/> : <>
          <div className="year-tabs">{tabs.map(tab => <button type="button" key={tab} aria-pressed={page === tab}
            onClick={() => navigate(tab)}>{tab}</button>)}</div>
          {page === "I dag" && <Today plan={plan} year={year} day={props.day} save={save}/>}
          {page === "Året" && <Calendar year={year} day={props.day} save={save}/>}
          {page === "Balans" && <Balance year={year} day={props.day} save={save} top={top}/>}
          <div className="year-spread">
            <button type="button" className="quiet" onClick={() => navigate("edit")}><Pencil size={16}/> Ändra min plan</button>
            <span className="hint">{plan.warmup ? "Prova på" : "2027"} · {plan.count} {plan.count === 1 ? "dag" : "dagar"}</span>
          </div>
          <CopyPlan year={year} save={finish}/>
          <p className="hint">{privacy}</p>
          {deleting ? <>
            <p>Ta bort alla mål, steg och svar i Mitt 2027 på den här enheten? Det går inte att ångra.</p>
            <button type="button" className="secondary" onClick={() => {
              forget(localKey); setYear(null); setFailed(false); navigate(null);
            }}>Ja, radera Mitt 2027</button>
            <button type="button" className="quiet" onClick={() => setDeleting(false)}>Avbryt</button>
          </> : <button type="button" className="quiet" onClick={() => setDeleting(true)}><X size={15}/> Radera min plan</button>}
        </>}
      </div>
    </Sheet>}
  </>;
}
