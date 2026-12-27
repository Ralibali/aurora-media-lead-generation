// The interview behind the year plan: a few questions, follow-up questions from the AI and a plan to change and approve.
// The answers stay on the phone until the plan is made, so the owner can stop and go on another day.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import type { State } from "../../supabase/functions/halsa/model.ts";
import { TIMES, type Question, type Told } from "../../supabase/functions/halsa/coach.ts";
import { AREA_KEYS, AREAS, type Goal, type Proposal } from "../../supabase/functions/halsa/year.ts";
import { needsHelp } from "./companion";
import { GoalCard, GoalForm } from "./GoalForm";
import { forget, recall, remember } from "./storage";
import { useStore, type Store } from "./store";
import { HelpNote } from "./Support";
import { Choices, Sheet } from "./ui";
import { LifeWheel, WheelScales } from "./Wheel";
import { localPlan, makeYear, weightGoal } from "./yearLocal";

const WISHES = ["Orka mer", "Sova bättre", "Springa milen", "Mer tid med dem jag tycker om", "Läsa 12 böcker", "Spara en buffert", "Få igång ett eget projekt"];
const HINDERS = ["Oregelbundna pass", "Trött efter jobbet", "Glömmer bort det", "Börjar för hårt", "Tappar lusten", "Andra går först", "För mycket på en gång"];

interface Talk { told: Told; page: number; questions: Question[] | null; plan: Proposal | null; help?: string }
const EMPTY: Talk = { page: 0, questions: null, plan: null, told: { letter: "", now: {}, lift: [], time: 1, hinders: [], shift: false, replies: [] } };
const FIXED = 4;
/** In December, people think of the year to come. */
export const planYear = (today: string) => Number(today.slice(0, 4)) + (today.slice(5, 7) === "12" ? 1 : 0);

function Answer({ question, value, onAnswer, onSkip }: { question: Question; value: string; onAnswer: (answer: string) => void; onSkip: () => void }) {
  const [text, setText] = useState(question.options.includes(value) ? "" : value);
  return <>
    <div className="answers">{question.options.map(option => <button key={option} type="button" aria-pressed={option === value} onClick={() => onAnswer(option)}>{option}</button>)}</div>
    <form className="own-answer" onSubmit={event => { event.preventDefault(); if (text.trim()) onAnswer(text.trim()); }}>
      <label className="field">Eller skriv själv<input value={text} maxLength={300} enterKeyHint="next" onChange={event => setText(event.target.value)} /></label>
      <button className="round" disabled={!text.trim()} aria-label="Fortsätt med mitt svar"><ArrowRight size={20} /></button>
    </form>
    <button type="button" className="quiet" onClick={onSkip}>Hoppa över</button>
  </>;
}

export function Interview({ store, state, letter = "", onClose, onDone }: { store: Store; state: State; letter?: string; onClose: () => void; onDone: () => void }) {
  const { today } = useStore(store);
  const year = planYear(today), profile = state.profile!, own = weightGoal(profile, year);
  const [talk, setTalk] = useState<Talk>(() => {
    const kept = recall<Talk>("interview");
    return kept?.told ? kept : { ...EMPTY, told: { ...EMPTY.told, letter, shift: !!profile.shifts || !!recall<unknown[]>("roster")?.length } };
  });
  const [busy, setBusy] = useState<"questions" | "plan" | null>(null);
  const [error, setError] = useState("");
  const [hinder, setHinder] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [weigh, setWeigh] = useState(true);
  const run = useRef<AbortController | null>(null), body = useRef<HTMLDivElement>(null);
  useEffect(() => () => run.current?.abort(), []);
  const { told, page, questions, plan } = talk, asked = questions ?? [], last = FIXED + asked.length;
  const allowAI = recall<boolean>("allow-ai") ?? true;

  const update = (part: Partial<Talk>) => { const next = { ...talk, ...part }; setTalk(next); remember("interview", next); };
  // A changed answer makes the follow-up questions and the plan out of date.
  const tell = (part: Partial<Told>) => update({ told: { ...told, ...part }, questions: null, plan: null });
  const go = (next: number, part: Partial<Talk> = {}) => { setError(""); update({ ...part, page: next }); body.current?.closest("dialog")?.scrollTo(0, 0); };

  async function ask(step: "questions" | "plan", words: Told, before: Partial<Talk> = {}) {
    run.current?.abort();
    const { signal } = run.current = new AbortController();
    setBusy(step); setError("");
    try {
      const answer = await store.backend.coach({ year, told: words, step }, signal);
      if (signal.aborted) return;
      const help = answer.message ?? talk.help;
      if (step === "plan" && answer.plan) go(FIXED + (before.questions ?? asked).length, { ...before, told: words, plan: answer.plan, help });
      else if (answer.questions?.length) go(FIXED, { told: words, questions: answer.questions, plan: null, help });
      // Nothing more to ask about: go straight on to the plan.
      else if (step === "questions") return void ask("plan", words, { questions: [], help });
      else { update({ ...before, told: words, help }); setError("Det blev ingen plan den här gången. Försök igen, eller fortsätt utan AI."); }
      setBusy(null);
    } catch (cause) {
      if (signal.aborted) return;
      update({ ...before, told: words });
      setError((cause as Error).message); setBusy(null);
    }
  }
  const alone = () => { run.current?.abort(); setBusy(null); go(last, { plan: localPlan(told, year, today) }); };
  /** From the last fixed question on, every answer leads towards the plan. */
  const next = (words = told) => {
    if (page < FIXED - 1) go(page + 1);
    else if (page === FIXED - 1) {
      if (!allowAI) go(FIXED, { told: words, questions: [], plan: localPlan(words, year, today) });
      else if (!questions || words !== told) void ask("questions", words);
      else if (asked.length || plan) go(FIXED);
      else void ask("plan", words);
    } else if (page < last - 1) go(page + 1, { told: words });
    // Going back to look changes nothing, and must not cost the owner the changes made by hand.
    else if (plan && JSON.stringify(words.replies) === JSON.stringify(told.replies)) go(last);
    else void ask("plan", words);
  };
  const reply = (answer: string | null) => {
    const { question } = asked[page - FIXED];
    next({ ...told, replies: asked.flatMap(row => row.question === question ? answer ? [{ question, answer }] : [] : told.replies.filter(other => other.question === row.question)) });
  };
  const addHinder = () => { const words = hinder.trim(); setHinder(""); return words && !told.hinders.includes(words) ? { ...told, hinders: [...told.hinders, words] } : told; };
  const edit = (goals: Goal[]) => { setEditing(null); update({ plan: { ...plan!, goals } }); };
  const save = () => {
    const goals = [...(weigh && own ? [own] : []), ...plan!.goals];
    const made = makeYear({ ...plan!, goals }, told, year, today);
    // Answers and results from an earlier plan for the same year stay.
    const before = state.year?.year === year ? state.year : null;
    store.change({ type: "year", year, plan: before ? { ...made, since: before.since, weeks: before.weeks, wheel: { ...made.wheel, months: { ...before.wheel.months, ...made.wheel.months } } } : made }, `Ditt ${year} är sparat`);
    forget("interview", "year-2027");
    onDone();
  };

  const step = page < FIXED ? page : page < last ? FIXED : FIXED + 1, question = asked[page - FIXED];
  const title = [`Det är nyårsafton ${year}. Vad är du glad över?`, "Hur känns livet i dag?", "Vad vill du helst lyfta?", "Vad brukar komma i vägen?", question?.question ?? "", "Din plan"][step];
  const heavy = needsHelp([told.letter, ...told.hinders, hinder, ...told.replies.map(({ answer }) => answer)].join(" "));

  if (busy) return (
    <Sheet key="busy" title={busy === "questions" ? "Läser det du har skrivit" : "Gör din plan"} onClose={onClose} tall>
      <div className="talk-wait" role="status">
        <i className="thinking" aria-hidden="true"><b /><b /><b /></i>
        <p>{busy === "questions" ? "Jag letar efter det som är värt att fråga mer om." : "Jag delar upp året i delmål och något litet varje dag. Det tar en stund."}</p>
        <button type="button" className="quiet" onClick={() => { run.current?.abort(); setBusy(null); }}>Avbryt</button>
      </div>
    </Sheet>
  );

  return (
    <Sheet title={title} onClose={onClose} tall>
      <div className="talk" ref={body}>
        <p className="string" role="img" aria-label={page < last ? `Fråga ${page + 1}` : "Förslag"}>{Array.from({ length: (questions ? last : FIXED + 2) + 1 }, (_, i) => <i key={i} className={i <= page ? "on" : undefined} />)}</p>
        {heavy ? <HelpNote /> : talk.help && <p className="notice">{talk.help}</p>}

        {step === 0 && <>
          <p className="hint">Skriv som du pratar. Stort och smått om vartannat, det som är viktigt för dig.</p>
          <textarea aria-label={title} rows={6} maxLength={1200} value={told.letter} placeholder="Jag orkar mer, sover bra och har sprungit milen…" onChange={event => tell({ letter: event.target.value })} />
          <div className="meal-chips examples" aria-label="Förslag">{WISHES.filter(wish => !told.letter.includes(wish)).map(wish => <button key={wish} type="button" onClick={() => tell({ letter: [told.letter.trim().replace(/[.,]$/, ""), wish].filter(Boolean).join(", ") })}>{wish}</button>)}</div>
          {own && <p className="hint">Vikten har du redan ett mål för. Det följer med i planen.</p>}
        </>}

        {step === 1 && <>
          <p className="hint">1 är tungt. 10 är precis som du vill ha det. Hoppa över det du inte vill svara på.</p>
          <LifeWheel now={told.now} />
          <WheelScales scores={told.now} onChange={now => tell({ now })} />
        </>}

        {step === 2 && <>
          <p className="hint">Välj upp till tre områden.</p>
          <div className="answers two">{[...AREA_KEYS].sort((a, b) => (told.now[a] ?? 11) - (told.now[b] ?? 11)).map(area => {
            const on = told.lift.includes(area);
            return <button key={area} type="button" aria-pressed={on} disabled={!on && told.lift.length >= 3} onClick={() => tell({ lift: on ? told.lift.filter(other => other !== area) : [...told.lift, area] })}><span>{AREAS[area]}</span>{told.now[area] && <small>{told.now[area]}</small>}</button>;
          })}</div>
          <Choices label="Hur mycket tid har du för det en vanlig vecka?" options={TIMES.map((label, value) => ({ value, label }))} value={told.time} onChange={time => tell({ time })} />
        </>}

        {step === 3 && <>
          <p className="hint">Välj det du känner igen, så tar planen hänsyn till det.</p>
          <div className="meal-chips">{[...HINDERS, ...told.hinders.filter(words => !HINDERS.includes(words))].map(words => {
            const on = told.hinders.includes(words);
            return <button key={words} type="button" aria-pressed={on} onClick={() => tell({ hinders: on ? told.hinders.filter(other => other !== words) : [...told.hinders, words] })}>{words}</button>;
          })}</div>
          <label className="field">Något annat<input value={hinder} maxLength={160} onChange={event => setHinder(event.target.value)} onBlur={() => { const words = addHinder(); if (words !== told) tell(words); }} /></label>
          <p className="hint">{allowAI ? "Nu läser Googles AI dina svar, via Lovable. Vikt och mätvärden följer aldrig med. Planen sparas i din egen logg när du har godkänt den."
            : "Du har stängt av AI under Skriv här. Då gör telefonen en enklare plan av dina ord."}</p>
        </>}

        {step === 4 && question && <Answer key={question.question} question={question} value={told.replies.find(row => row.question === question.question)?.answer ?? ""} onAnswer={reply} onSkip={() => reply(null)} />}

        {step === 5 && plan && <>
          {plan.vision && <p className="vision">{plan.vision}</p>}
          <p className="hint">Ändra det som inte känns som du. Appen lägger ut det dag för dag, runt dina pass.</p>
          {own && <label className="check-routine"><input type="checkbox" checked={weigh} onChange={event => setWeigh(event.target.checked)} /> Ta med viktmålet, {own.title.replace("Väg ", "")}</label>}
          {plan.goals.map((goal, i) => editing === goal.id
            ? <GoalForm key={goal.id} goal={goal} year={year} onCancel={() => setEditing(null)} onSave={changed => edit(plan.goals.map((row, j) => j === i ? changed : row))} onRemove={plan.goals.length > 1 ? () => edit(plan.goals.filter((_, j) => j !== i)) : undefined} />
            : <GoalCard key={goal.id} goal={goal} onEdit={() => setEditing(goal.id)} />)}
        </>}

        {error && <div className="notice" role="alert"><p>{error}</p><button type="button" className="quiet" onClick={alone}>Fortsätt utan AI</button></div>}
      </div>
      <div className="sheet-foot talk-foot">
        {page > 0 && <button type="button" className="secondary" onClick={() => go(page - 1)}>Tillbaka</button>}
        {step === 5 ? <button type="button" className="primary" disabled={!!editing} onClick={save}><Check size={19} /> Spara min plan</button>
          : step < 4 && <button type="button" className="primary" disabled={!told.letter.trim()} onClick={() => next(addHinder())}>{step === 1 && !Object.keys(told.now).length ? "Hoppa över" : "Fortsätt"} <ArrowRight size={18} /></button>}
      </div>
    </Sheet>
  );
}
