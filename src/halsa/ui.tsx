// The few shared pieces: bottom sheet, message bar, number stepper and the weather faces.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Minus, Plus, X } from "lucide-react";
import type { Store } from "./store";
import { useStore } from "./store";

/** A bottom sheet on a native dialog: focus stays inside and Escape closes it. */
export function Sheet({ title, onClose, children, tall = false }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    if (!element.open) element.showModal();
    // On a phone, a field that takes focus by itself would throw up the keyboard.
    if (!element.querySelector("[data-autofocus]")) element.focus();
    return () => { element.close(); opener?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <dialog ref={dialog} className={`sheet${tall ? " tall" : ""}`} aria-labelledby={heading} tabIndex={-1}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === dialog.current) onClose(); }}>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2 id={heading}>{title}</h2>
          <button type="button" className="round" onClick={onClose} aria-label="Stäng"><X size={20} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function MessageBar({ store }: { store: Store }) {
  const { message } = useStore(store);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => store.hush(), message.undo ? 6000 : 5000);
    return () => clearTimeout(timer);
  }, [message, store]);
  return (
    <div className="messages" role="status">
      {message && <div className="message" key={message.id}>
        <span>{message.text}</span>
        {message.undo && <button type="button" onClick={() => { store.hush(); message.undo!(); }}>Ångra</button>}
      </div>}
    </div>
  );
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const parse = (value: string) => {
  const number = Number(value.replace(/\s/g, "").replace(",", "."));
  return value.trim() && Number.isFinite(number) ? number : null;
};

/** Big number with minus and plus. The text field accepts both comma and point. */
export function Stepper({ label, value, onChange, step, min, max, unit, decimals = 0 }: {
  label: string; value: string; onChange: (value: string) => void; step: number; min: number; max: number; unit: string; decimals?: number;
}) {
  const id = useId();
  const move = (direction: number) => {
    const next = clamp((parse(value) ?? min) + direction * step, min, max);
    onChange(next.toFixed(decimals).replace(".", ","));
  };
  return (
    <div className="stepper">
      <label htmlFor={id}>{label}</label>
      <div>
        <button type="button" className="round" onClick={() => move(-1)} aria-label={`Minska ${label.toLowerCase()}`}><Minus size={20} /></button>
        <span className="stepper-value">
          <input id={id} inputMode={decimals ? "decimal" : "numeric"} value={value} onChange={event => onChange(event.target.value)} autoComplete="off"
            style={{ width: `${Math.max(2, value.length)}ch` }} />
          <span>{unit}</span>
        </span>
        <button type="button" className="round" onClick={() => move(1)} aria-label={`Öka ${label.toLowerCase()}`}><Plus size={20} /></button>
      </div>
    </div>
  );
}

export function Choices<T extends string | number>({ label, options, value, onChange, hidden = false }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; hidden?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="choices">
      <legend className={hidden ? "visually-hidden" : undefined}>{label}</legend>
      <div>
        {options.map(option => (
          <label key={option.value}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// ---------- weather faces for the mood ----------

const CLOUD = "M13.5 34a8.5 8.5 0 0 1-1-16.94A12 12 0 0 1 35.6 16.2 9 9 0 0 1 35 34z";
const drops = [[16, 38.5], [24, 41], [32, 38.5]];
const rays = Array.from({ length: 8 }, (_, i) => i * 45);
export const MOODS = [
  { level: 1, label: "Tungt" }, { level: 2, label: "Segt" }, { level: 3, label: "Okej" }, { level: 4, label: "Bra" }, { level: 5, label: "Toppen" },
] as const;

export function Weather({ level, size = 40 }: { level: number; size?: number }) {
  const sun = (cx: number, cy: number, r: number, reach: number) => <>
    <circle cx={cx} cy={cy} r={r} />
    <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      {rays.map(angle => <line key={angle} x1={cx} y1={cy - r - 4} x2={cx} y2={cy - r - 4 - reach} transform={`rotate(${angle} ${cx} ${cy})`} />)}
    </g>
  </>;
  return (
    <svg className="weather" viewBox="0 0 48 48" width={size} height={size} fill="currentColor" aria-hidden="true">
      {level === 5 && sun(24, 24, 9.5, 3.5)}
      {level === 4 && <><g className="behind">{sun(31, 16, 6.5, 2.5)}</g><path d={CLOUD} transform="translate(-2 6)" /></>}
      {level === 3 && <path d={CLOUD} transform="translate(0 2)" />}
      {level === 2 && <><path d={CLOUD} transform="translate(0 -4)" /><g className="rain" strokeWidth="3.4" strokeLinecap="round">{drops.map(([x, y]) => <line key={x} x1={x + 1} y1={y - 4} x2={x - 1} y2={y + 1.5} />)}</g></>}
      {level === 1 && <><path d={CLOUD} transform="translate(0 -5)" /><path className="bolt" d="M26 27l-9 11h6l-2 8 10-12h-6l3-7z" /></>}
    </svg>
  );
}
