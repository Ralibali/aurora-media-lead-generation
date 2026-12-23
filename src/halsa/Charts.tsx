// Two small charts drawn at the card's own width. Touch, drag or use the arrow keys to read a value.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { daysBetween, format, type WeightPoint } from "../../supabase/functions/halsa/model.ts";
import { kilos, shortDate } from "./time";

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(326);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(200, Math.round(entry.contentRect.width))));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** One selected position, moved by finger, mouse or arrow keys. */
function useReading(x: number[]) {
  const [index, setIndex] = useState<number | null>(null);
  const nearest = (event: PointerEvent<HTMLDivElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setIndex(x.reduce((best, value, i) => Math.abs(value - at) < Math.abs(x[best] - at) ? i : best, 0));
  };
  return {
    index: index !== null && index < x.length ? index : null,
    handlers: {
      tabIndex: 0,
      onPointerDown: nearest,
      onPointerMove: (event: PointerEvent<HTMLDivElement>) => { if (event.pointerType === "mouse" || event.buttons) nearest(event); },
      onPointerLeave: () => setIndex(null),
      onBlur: () => setIndex(null),
      onKeyDown: (event: KeyboardEvent) => {
        const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
        if (!step) return;
        event.preventDefault();
        setIndex(now => Math.min(x.length - 1, Math.max(0, (now ?? (step > 0 ? -1 : x.length)) + step)));
      },
    },
  };
}

export function WeightChart({ points, goal, from, to }: { points: (WeightPoint & { trend: number })[]; goal: number; from: string; to: string }) {
  const [ref, width] = useWidth();
  const height = 190, left = 30, right = 14, top = 14, bottom = 24;
  const days = Math.max(1, daysBetween(from, to));
  const values = [goal, ...points.flatMap(point => [point.kg, point.trend])];
  const low = Math.floor(Math.min(...values) - 0.4), high = Math.ceil(Math.max(...values) + 0.4);
  const x = (day: string) => left + daysBetween(from, day) / days * (width - left - right);
  const y = (kg: number) => top + (high - kg) / (high - low) * (height - top - bottom);
  const reading = useReading(points.map(point => x(point.day)));
  const chosen = points[reading.index ?? points.length - 1];
  const step = high - low > 8 ? 2 : 1;
  const ticks = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, i) => low + i * step).filter(kg => Math.abs(kg - goal) > 0.4);
  return (
    <figure className="chart">
      <figcaption>
        <span>Vikt</span>
        {chosen && <output><b>{format(chosen.kg, 1)} kg</b> {reading.index === null ? "senast" : shortDate(chosen.day)}, trend {format(chosen.trend, 1)}</output>}
      </figcaption>
      <div ref={ref} className="plot" {...reading.handlers} role="group"
        aria-label={points.length ? `Vikt från ${shortDate(points[0].day)} till ${shortDate(points[points.length - 1].day)}. Senast ${format(points[points.length - 1].kg, 1)} kg, mål ${format(goal, 1)} kg.` : "Vikt, inga värden än"}>
        <svg width={width} height={height} aria-hidden="true">
          {ticks.map(kg => <g key={kg}><line className="grid" x1={left} x2={width - right} y1={y(kg)} y2={y(kg)} /><text x={left - 7} y={y(kg) + 4} textAnchor="end">{kg}</text></g>)}
          <line className="target" x1={left} x2={width - right} y1={y(goal)} y2={y(goal)} />
          <text className="target-name" x={width - right} y={y(goal) - 7} textAnchor="end">Mål {kilos(goal)} kg</text>
          {points.length > 1 && <polyline className="trend" points={points.map(point => `${x(point.day)},${y(point.trend)}`).join(" ")} />}
          {points.map((point, i) => <circle key={point.day} className={i === reading.index || (reading.index === null && i === points.length - 1) ? "dot on" : "dot"} cx={x(point.day)} cy={y(point.kg)} r={i === reading.index || i === points.length - 1 ? 4.5 : 2.6} />)}
          {reading.index !== null && <line className="cross" x1={x(chosen.day)} x2={x(chosen.day)} y1={top} y2={height - bottom} />}
          <text x={left} y={height - 5}>{shortDate(from)}</text><text x={width - right} y={height - 5} textAnchor="end">{shortDate(to)}</text>
        </svg>
      </div>
    </figure>
  );
}

export interface Bar { label: string; value: number | null }
export function BarChart({ title, tone, bars, goal, show, average }: {
  title: string; tone: string; bars: Bar[]; goal?: number; show: (value: number) => string; average: number | null;
}) {
  const [ref, width] = useWidth();
  const height = 100, top = 8, bottom = 20;
  const slot = width / bars.length, thick = Math.min(24, Math.max(2, slot - Math.max(2, slot * 0.28)));
  const reach = Math.max(goal ?? 0, ...bars.map(bar => bar.value ?? 0)) * 1.06 || 1;
  const y = (value: number) => top + (1 - value / reach) * (height - top - bottom);
  const reading = useReading(bars.map((_, i) => slot * (i + 0.5)));
  const chosen = reading.index === null ? null : bars[reading.index];
  const base = height - bottom;
  return (
    <figure className={`chart tone-${tone}`}>
      <figcaption>
        <span>{title}</span>
        <output>{chosen ? <><b>{chosen.value === null ? "Inget loggat" : show(chosen.value)}</b> {chosen.label}</> : average === null ? "Inget loggat än" : <><b>{show(average)}</b> i snitt{goal ? `, mål ${show(goal)}` : ""}</>}</output>
      </figcaption>
      <div ref={ref} className="plot" {...reading.handlers} role="group" aria-label={`${title}. ${average === null ? "Inget loggat än." : `Snitt ${show(average)}${goal ? `, mål ${show(goal)}` : ""}.`}`}>
        <svg width={width} height={height} aria-hidden="true">
          <line className="grid" x1="0" x2={width} y1={base} y2={base} />
          {bars.map(({ value }, i) => {
            if (!value) return null;
            const x = slot * i + (slot - thick) / 2, r = Math.min(4, thick / 2, (base - y(value)));
            return <path key={i} className={reading.index === i ? "bar on" : "bar"} d={`M${x} ${base}V${y(value) + r}q0 ${-r} ${r} ${-r}h${thick - 2 * r}q${r} 0 ${r} ${r}V${base}z`} />;
          })}
          {goal && <line className="target" x1="0" x2={width} y1={y(goal)} y2={y(goal)} />}
          <text x="0" y={height - 4}>{bars[0]?.label}</text><text x={width} y={height - 4} textAnchor="end">{bars[bars.length - 1]?.label}</text>
        </svg>
      </div>
    </figure>
  );
}
