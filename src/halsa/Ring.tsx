// The day as four strings of beads. Each string fills towards its own daily target.
import { memo, useEffect, useRef, type ReactNode } from "react";

export interface RingValue { tone: "food" | "fluid" | "steps" | "sleep"; value: number }

/** The light on a bead. Fill a shape with `url(#bead-…)`. */
export const Shine = ({ tone }: { tone: RingValue["tone"] | "goal" }) => (
  <radialGradient id={`bead-${tone}`} cx="0.36" cy="0.3" r="0.85" className={`tone-${tone}`}>
    <stop offset="0" className="shine" /><stop offset="0.42" className="body" /><stop offset="1" className="edge" />
  </radialGradient>
);

const SIZE = 320, BEAD = 5.7, SPACING = 13.4;
const RADII = [150, 131, 112, 93];
const strings = RADII.map(radius => {
  const count = Math.floor(2 * Math.PI * radius / SPACING);
  return Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + i * 2 * Math.PI / count;
    return [SIZE / 2 + radius * Math.cos(angle), SIZE / 2 + radius * Math.sin(angle)].map(value => Math.round(value * 100) / 100);
  });
});
// The empty beads never change, so they are one path.
const EMPTY = strings.flat().map(([x, y]) => `M${x - BEAD} ${y}a${BEAD} ${BEAD} 0 1 0 ${BEAD * 2} 0a${BEAD} ${BEAD} 0 1 0 ${-BEAD * 2} 0`).join("");

const Beads = memo(function Beads({ index, tone, value }: { index: number; tone: RingValue["tone"]; value: number }) {
  const beads = strings[index];
  const reach = Math.max(0, Math.min(1, value)) * beads.length;
  const before = useRef(0);
  const from = before.current;
  useEffect(() => { before.current = reach; }, [reach]);
  return (
    <g fill={`url(#bead-${tone})`}>
      {beads.map(([x, y], i) => {
        // The bead that is being filled grows with its share.
        const share = Math.max(0, Math.min(1, reach - i));
        const wait = share > 0 && i >= Math.floor(from) ? Math.min(900, (i - Math.floor(from)) * 14) : 0;
        return <circle key={i} cx={x} cy={y} r={BEAD} className="bead" style={{ opacity: share ? 1 : 0, transform: `scale(${share ? 0.35 + 0.65 * share : 0})`, transitionDelay: `${wait}ms` }} />;
      })}
    </g>
  );
});

export function Ring({ values, label, children }: { values: RingValue[]; label: string; children: ReactNode }) {
  return (
    <div className="ring">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
        <defs>
          {values.map(({ tone }) => <Shine key={tone} tone={tone} />)}
        </defs>
        <path d={EMPTY} className="bead-empty" />
        {values.map(({ tone, value }, index) => <Beads key={tone} index={index} tone={tone} value={value} />)}
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}
