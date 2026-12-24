// When to sleep, seen from the next shift: one row on Idag, and a sheet with the whole plan.
import { useState } from "react";
import { BedDouble, Briefcase, ChevronRight, Coffee, Moon } from "lucide-react";
import { addDays, type Plan, type Profile } from "../../supabase/functions/halsa/model.ts";
import { sources } from "./daily";
import type { Slot } from "./roster";
import { adviceFor, headline, needsOf, restMinutes, restOf, sleepPlans, targetOf, type SleepPlan, type Slept, type Span } from "./sleepPlan";
import type { Store } from "./store";
import { dayOf, duration, timeOf, weekday } from "./time";
import { Choices, Sheet } from "./ui";

const at = (ms: number) => timeOf(new Date(ms));
function dayWord(ms: number, today: string) {
  const day = dayOf(new Date(ms)), hour = new Date(ms).getHours();
  if (day === today) return hour >= 18 ? "i kväll" : hour < 5 ? "i natt" : "i dag";
  if (day === addDays(today, 1)) return hour < 5 ? "i natt" : hour >= 18 ? "i morgon kväll" : "i morgon";
  return weekday(day).toLowerCase();
}
const shiftName = (from: number) => { const hour = new Date(from).getHours(); return hour < 4 || hour >= 20 ? "Nattpass" : hour >= 12 ? "Kvällspass" : "Dagpass"; };
const LEAD = [45, 60, 75, 90, 120].map(value => ({ value, label: duration(value) }));

/** The hours from the first span to the last, drawn to scale. */
function Ribbon({ spans, now }: { spans: Span[]; now: number }) {
  const from = Math.min(...spans.map(span => span.from)), to = Math.max(...spans.map(span => span.to)), place = (ms: number) => `${((ms - from) / (to - from) * 100).toFixed(2)}%`;
  return <div className="ribbon-frame" aria-hidden="true"><div className="ribbon">
    {spans.map(span => <i key={`${span.kind}${span.from}`} className={span.kind} style={{ left: place(span.from), width: `${((span.to - span.from) / (to - from) * 100).toFixed(2)}%` }} />)}
    {now > from && now < to && <b style={{ left: place(now) }} />}
  </div><small>{at(from)}</small><small>{at(to)}</small></div>;
}

function Steps({ plan, now }: { plan: SleepPlan; now: number }) {
  const today = dayOf(new Date(now));
  const rows: { at: number; icon: typeof Moon; tone: string; title: string; detail: string }[] = plan.spans.map(({ kind, from, to }) => ({
    at: from, icon: kind === "work" ? Briefcase : kind === "nap" ? BedDouble : Moon, tone: kind,
    title: `${kind === "work" ? shiftName(from) : kind === "nap" ? "Vila" : "Sov"} ${at(from)}–${at(to)}`, detail: `${dayWord(from, today)}${kind === "work" ? "" : `, ${duration((to - from) / 60_000)}`}`,
  }));
  if (plan.coffee > now) rows.push({ at: plan.coffee, icon: Coffee, tone: "coffee", title: `Sista kaffet ${at(plan.coffee)}`, detail: `${dayWord(plan.coffee, today)}, sex timmar före sömnen` });
  return <ol className="plan-steps">{rows.sort((a, b) => a.at - b.at).map(({ at: time, icon: Icon, tone, title, detail }) => (
    <li key={`${tone}${time}`} className={tone}><Icon size={19} /><b>{title}</b><small>{detail}</small></li>
  ))}</ol>;
}

export function SleepRow({ store, profile, plan, rows, slept, now, onSchedule }: {
  store: Store; profile: Profile; plan: Plan; rows: Slot[]; slept: Slept[]; now: number; onSchedule: () => void;
}) {
  const [open, setOpen] = useState(false);
  const needs = needsOf(profile, plan), plans = sleepPlans(new Date(now), rows, needs, slept), [current, ...later] = plans;
  if (!current) {
    const ahead = rows.some(slot => !slot.off && slot.day >= dayOf(new Date(now)));
    return <button type="button" className="my-shift" onClick={onSchedule}>
      <Moon size={21} /><span><strong>Din sömn</strong><b>Håll dina vanliga tider</b><small>{ahead ? "Inget pass att förbereda just nu" : "Lägg in nästa pass för nya sovtider"}</small></span><ChevronRight size={18} />
    </button>;
  }
  const advice = adviceFor(current), target = targetOf(current), today = dayOf(new Date(now));
  const save = (part: Partial<Profile>) => store.change({ type: "profile", profile: { ...profile, ...part } });
  return <>
    <button type="button" className="my-shift" onClick={() => setOpen(true)}>
      <Moon size={21} /><span><strong>Din sömn · {advice.title.toLowerCase()}</strong><b>{headline(current, new Date(now))}</b>
        <small>{[duration((restOf(current)[0].to - restOf(current)[0].from) / 60_000), current.coffee > now && `sista kaffet ${at(current.coffee)}`].filter(Boolean).join(" · ")}</small></span><ChevronRight size={18} />
    </button>
    {open && <Sheet title={advice.title} onClose={() => setOpen(false)} tall>
      <p className="care-greeting">{headline(current, new Date(now))}{target && `, så är du redo för ${shiftName(target.from).toLowerCase()}et ${dayWord(target.from, today)} kl. ${at(target.from)}`}.</p>
      {current.tight && <p className="notice">Det ryms bara {duration(restMinutes(current))} sömn. Var rädd om dig nästa dag.</p>}
      <Ribbon spans={current.spans} now={now} />
      <Steps plan={current} now={now} />
      <ul className="tips">{advice.tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
      {later.length > 0 && <section className="later-rest"><h3>Sedan</h3>
        <ul>{later.map(next => { const [rest] = restOf(next); return <li key={next.key}><span>{adviceFor(next).title}<small>{dayWord(rest.from, today)}</small></span><b>{at(rest.from)}–{at(rest.to)}</b></li>; })}</ul>
      </section>}
      <details className="adjust"><summary>Anpassa efter din resväg</summary>
        <Choices label="Från att du vaknar tills passet börjar" options={LEAD} value={needs.lead} onChange={lead => save({ lead })} />
        <Choices label="Från att passet slutar tills du sover" options={LEAD} value={needs.wind} onChange={wind => save({ wind })} />
        <p className="hint">Hur länge du vill sova ändrar du under Egna dagsmål i Inställningar.</p>
      </details>
      <div className="source-links">{advice.sources.map(key => <a key={key} target="_blank" rel="noreferrer" href={sources[key][1]}>{sources[key][0]}</a>)}</div>
      <p className="hint">Tiderna är förslag. Har du svårt att sova nästan varje dag, prata med vårdcentralen.</p>
    </Sheet>}
  </>;
}
