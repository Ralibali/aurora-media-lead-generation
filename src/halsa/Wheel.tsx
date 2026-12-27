// The wheel of life: eight areas, each a string of ten beads. Filled beads are today, the ring is where the owner wants to be.
import { useId } from "react";
import { AREA_KEYS, AREAS, type Area, type Scores } from "../../supabase/functions/halsa/year.ts";
import { Shine } from "./Ring";

const CX = 180, CY = 150;
const spot = (index: number, radius: number) => {
  const angle = (index * 45 - 90) * Math.PI / 180;
  return [CX + Math.cos(angle) * radius, CY + Math.sin(angle) * radius].map(value => Math.round(value * 10) / 10);
};
const reach = (score: number) => 17 + score * 10.4, size = (score: number) => 2.7 + score * 0.22;
/** The names stand clear of the beads, also beside the two strings that lie flat. */
const NAMES = AREA_KEYS.map((_, i) => {
  const [x, y] = spot(i, 137), flat = i % 4 === 2;
  return { x: flat ? i === 2 ? 356 : 4 : x, y: flat ? CY - 17 : i === 0 ? y + 2 : y + 5, anchor: (i % 4 === 0 ? "middle" : flat ? i === 2 ? "end" : "start" : i < 4 ? "start" : "end") as "start" | "middle" | "end" };
});

export function LifeWheel({ now, want }: { now: Scores; want?: Scores }) {
  const shape = (scores: Scores) => AREA_KEYS.map((area, i) => spot(i, scores[area] ? reach(scores[area]!) : 12).join(",")).join(" ");
  const words = AREA_KEYS.filter(area => now[area]).map(area => `${AREAS[area]} ${now[area]}${want?.[area] && want[area] !== now[area] ? `, vill till ${want[area]}` : ""}`);
  return (
    <svg className="wheel" viewBox="0 0 360 300" role="img" aria-label={words.length ? `Livshjul. ${words.join(". ")}.` : "Livshjul utan svar"}>
      <defs><Shine tone="goal" /></defs>
      {AREA_KEYS.map((area, i) => Array.from({ length: 10 }, (_, j) => {
        const [x, y] = spot(i, reach(j + 1)), on = j < (now[area] ?? 0);
        return <circle key={`${area}${j}`} cx={x} cy={y} r={size(j + 1)} className={on ? "on" : "off"} style={on ? { transitionDelay: `${j * 25}ms` } : undefined} />;
      }))}
      {words.length > 2 && <polygon points={shape(now)} className="shape" />}
      {AREA_KEYS.map((area, i) => {
        const goal = want?.[area], [x, y] = spot(i, reach(goal ?? 0)), { anchor, ...place } = NAMES[i];
        return <g key={area}>
          {!!goal && goal !== now[area] && <circle cx={x} cy={y} r={size(goal) + 2.6} className="want" />}
          <text {...place} textAnchor={anchor}>{AREAS[area]}</text>
        </g>;
      })}
    </svg>
  );
}

function Scale({ area, value, onChange }: { area: Area; value: number | undefined; onChange: (value: number) => void }) {
  const name = useId();
  return (
    <div className="scale" role="radiogroup" aria-label={AREAS[area]}>
      <p><span>{AREAS[area]}</span><b>{value ?? "–"}</b></p>
      <div>{Array.from({ length: 10 }, (_, i) => i + 1).map(score => (
        <label key={score}>
          <input type="radio" name={name} checked={value === score} onChange={() => onChange(score)} aria-label={`${AREAS[area]} ${score} av 10`} />
          <i className={score <= (value ?? 0) ? "on" : undefined} />
        </label>
      ))}</div>
    </div>
  );
}

/** One tap for each area. An area without an answer stays empty. */
export function WheelScales({ scores, onChange }: { scores: Scores; onChange: (scores: Scores) => void }) {
  return <div className="scales">{AREA_KEYS.map(area => <Scale key={area} area={area} value={scores[area]} onChange={value => onChange({ ...scores, [area]: value })} />)}</div>;
}
