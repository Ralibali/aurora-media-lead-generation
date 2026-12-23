// Signing in, and the few facts that the daily target is worked out from.
import { useMemo, useState, type FormEvent } from "react";
import { cleanProfile, format, makePlan, type Profile } from "../../supabase/functions/halsa/model.ts";
import type { Backend, BackendError } from "./backend";
import { toEntry } from "./Editor";
import { useStore, type Store } from "./store";
import { litres } from "./time";
import { Choices } from "./ui";

/** One password field and its button, for signing in and for choosing a new password. */
export function PasswordForm({ label, action, busyText, fresh, onSend }: { label: string; action: string; busyText: string; fresh?: boolean; onSend: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try { await onSend(password.trim()); setPassword(""); }
    catch (cause) { setError((cause as Error).message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      <input type="text" name="username" autoComplete="username" defaultValue="halsa" hidden readOnly />
      <label className="field">{label}<input type="password" autoComplete={fresh ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} required /></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? busyText : action}</button>
    </form>
  );
}
const GateRing = () => (
  <div className="gate-ring" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 15}deg) translateY(-62px) rotate(${i * -15}deg)` }} className={i < 17 ? "on" : ""} />)}</div>
);

export const Login = ({ store }: { store: Store }) => (
  <main className="gate">
    <GateRing />
    <h1>Hälsa</h1>
    <p>Logga in med ditt lösenord. Första gången är det administratörslösenordet för Aurora Media.</p>
    <PasswordForm label="Lösenord" action="Logga in" busyText="Loggar in…" onSend={password => store.login(password)} />
  </main>
);

/** Shown to someone who opens a one-time link, and after a first sign-in with the admin password. */
export const ChoosePassword = ({ store, link, onDone }: { store: Store; link?: string; onDone?: () => void }) => (
  <main className="gate">
    <GateRing />
    <h1>Välj ett lösenord</h1>
    <p>Med det loggar du in här på alla dina enheter. Ta ett som ingen kan gissa.</p>
    <PasswordForm fresh label="Nytt lösenord" action="Spara lösenordet" busyText="Sparar…" onSend={async password => {
      try { await store.setPassword(password, link); }
      catch (cause) { throw link && (cause as BackendError).status === 401 ? new Error("Länken är redan använd eller för gammal. Logga in med lösenordet du valde.") : cause; }
      onDone?.();
    }} />
    {link && <button type="button" className="quiet" onClick={onDone}>Jag har redan ett lösenord</button>}
  </main>
);

type Form = Record<"startWeight" | "goalWeight" | "goalDate" | "height" | "birthYear", string> & { sex: Profile["sex"]; activity: Profile["activity"] };
const text = (value: number | undefined) => value === undefined ? "" : String(value).replace(".", ",");

function nextSummer(today: string) {
  const year = Number(today.slice(0, 4));
  return `${today < `${year}-03-01` ? year : year + 1}-06-01`;
}

/** Returns the checked profile, or the first thing that is missing. */
export function useProfileForm(today: string, profile: Profile | null, known: Backend["known"] = {}) {
  const [form, setForm] = useState<Form>(() => ({
    startWeight: text(profile?.startWeight ?? known.startWeight), goalWeight: text(profile?.goalWeight ?? known.goalWeight), goalDate: profile?.goalDate ?? nextSummer(today),
    height: text(profile?.height), birthYear: text(profile?.birthYear), sex: profile?.sex ?? "man", activity: profile?.activity ?? 2,
  }));
  const result = useMemo(() => {
    try { return { profile: cleanProfile({ ...profile, ...form, startDate: profile?.startDate }, today), error: "" }; }
    catch (cause) { return { profile: null, error: (cause as Error).message }; }
  }, [form, profile, today]);
  return { form, set: (part: Partial<Form>) => setForm(old => ({ ...old, ...part })), ...result };
}

const ACTIVITY = [
  { value: 1 as const, label: "Mest stilla" }, { value: 2 as const, label: "Rör mig en del" }, { value: 3 as const, label: "Rör mig mycket" }, { value: 4 as const, label: "Tungt arbete" },
];

export function ProfileFields({ form, set, first }: { form: Form; set: (part: Partial<Form>) => void; first: boolean }) {
  const field = (key: "startWeight" | "goalWeight" | "height" | "birthYear", label: string, unit: string, decimal = false) => (
    <label className="field">{label}<span className="with-unit"><input inputMode={decimal ? "decimal" : "numeric"} autoComplete="off" value={form[key]} onChange={event => set({ [key]: event.target.value })} />{unit && <i>{unit}</i>}</span></label>
  );
  return <>
    <div className="grid-2">
      {field("startWeight", first ? "Vikt nu" : "Startvikt", "kg", true)}
      {field("goalWeight", "Målvikt", "kg", true)}
      <label className="field full">Framme till<input type="date" value={form.goalDate} onChange={event => set({ goalDate: event.target.value })} /></label>
      {field("height", "Längd", "cm")}
      {field("birthYear", "Födelseår", "")}
    </div>
    <Choices label="Kön, för beräkningen" options={[{ value: "man", label: "Man" }, { value: "kvinna", label: "Kvinna" }, { value: "annat", label: "Annat" }]} value={form.sex} onChange={sex => set({ sex })} />
    <Choices label="Vardagen utan träning" options={ACTIVITY} value={form.activity} onChange={activity => set({ activity })} />
  </>;
}

export function PlanText({ profile, weight, today }: { profile: Profile; weight: number; today: string }) {
  const plan = makePlan(profile, weight, today);
  const pace = Math.abs(plan.perWeek) < 0.03 ? "Vikten ska ligga still." : `Det ger ungefär ${format(Math.round(Math.abs(plan.perWeek) * 100) * 10)} gram ${plan.perWeek < 0 ? "ner" : "upp"} i veckan.`;
  return (
    <div className="plan">
      <p><b className="dots">{format(plan.kcal)}</b> kcal om dagen, {format(plan.protein)} g protein och {litres(plan.fluid)} liter vätska.</p>
      <p className="hint">{pace}{plan.tooFast ? " Måldatumet kräver mer än ett halvt kilo i veckan. Appen räknar med en lugnare takt." : ""}</p>
    </div>
  );
}

export function Welcome({ store }: { store: Store }) {
  const { today } = useStore(store);
  const { form, set, profile, error } = useProfileForm(today, null, store.backend.known);
  const [tried, setTried] = useState(false);
  const start = (event: FormEvent) => {
    event.preventDefault();
    if (!profile) { setTried(true); return; }
    store.change({ type: "profile", profile });
    store.save([toEntry({ kind: "weight", body: { kg: profile.startWeight } }, today, today)], "Nu kör vi");
  };
  return (
    <main className="welcome">
      <h1>Var är du nu, och vart vill du?</h1>
      <form onSubmit={start}>
        <ProfileFields form={form} set={set} first />
        {profile ? <PlanText profile={profile} weight={profile.startWeight} today={today} /> : tried && <p className="notice" role="alert">{error}</p>}
        <button className="primary">Börja logga</button>
        <p className="hint">Siffrorna är uppskattningar för friska vuxna. Har du en sjukdom eller tar medicin som påverkar vikten, stäm av målet med vården.</p>
      </form>
    </main>
  );
}
