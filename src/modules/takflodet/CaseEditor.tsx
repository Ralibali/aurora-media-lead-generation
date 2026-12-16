import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy, X } from "lucide-react";
import { followUpText, moveCase, stages, steps, type RoofCase, type Stage } from "./model";

type Props = {
  initial: RoofCase;
  company: string;
  today: string;
  close: () => void;
  save: (item: RoofCase) => Promise<void>;
};

function Draft({ row, company }: { row: RoofCase; company: string }) {
  const [message, setMessage] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(ref.current!.value);
      setMessage("Kopierat");
    } catch {
      ref.current?.select();
      setMessage("Markera och kopiera texten manuellt.");
    }
  }
  return (
    <section className="tf-draft">
      <strong>Förslag på uppföljning</strong>
      <textarea
        ref={ref}
        readOnly
        aria-label="Meddelandeförslag"
        rows={6}
        value={followUpText(row, company)}
      />
      <div>
        <button type="button" onClick={copy}>
          <Copy size={15} /> Kopiera text
        </button>
        <small role="status">{message || "Inget skickas automatiskt."}</small>
      </div>
    </section>
  );
}

export default function CaseEditor({ initial, today, company, close, save }: Props) {
  const [item, setItem] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  const change = (patch: Partial<RoofCase>) => {
    setError("");
    setItem((current) => ({ ...current, ...patch }));
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!item.title.trim() || !item.owner.trim() || !item.due) {
      setError("Fyll i ärende, ansvarig och datum.");
      return;
    }
    setBusy(true);
    try {
      await save({
        ...item,
        title: item.title.trim(),
        customer: item.customer.trim(),
        owner: item.owner.trim(),
        email: item.email.trim(),
        phone: item.phone.trim(),
        notes: item.notes.trim(),
      });
    } catch (e) {
      setError(
        e instanceof Error && e.message === "version_conflict"
          ? "En nyare version finns. Kopiera dina ändringar, stäng och uppdatera listan innan du försöker igen."
          : "Kunde inte spara. Kontrollera fälten och anslutningen och försök igen.",
      );
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="tf-dialog"
      aria-labelledby="tf-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="tf-line">
          <h2 id="tf-editor-title">{initial.version ? "Redigera ärende" : "Ny förfrågan"}</h2>
          <button type="button" className="tf-icon" aria-label="Stäng" disabled={busy} onClick={close}>
            <X size={20} />
          </button>
        </div>
        <fieldset disabled={busy}>
          <label className="tf-wide">
            Ärende
            <input
              autoFocus
              required
              maxLength={120}
              placeholder="T.ex. takbyte i Ljungsbro"
              value={item.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            Status
            <select
              value={item.stage}
              onChange={(e) => change(moveCase(item, e.target.value as Stage, today))}
            >
              {steps.map((s) => (
                <option value={s} key={s}>
                  {stages[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ansvarig
            <input
              required
              maxLength={80}
              value={item.owner}
              onChange={(e) => change({ owner: e.target.value })}
            />
          </label>
          {item.stage !== "followed" && (
            <label className="tf-wide">
              {item.stage === "visit"
                ? "Besiktningsdatum"
                : item.stage === "sent"
                  ? "Följ upp den"
                  : "Nästa kontakt"}
              <input
                type="date"
                min="1900-01-01"
                max="9999-12-31"
                required
                value={item.due}
                onChange={(e) => change({ due: e.target.value })}
              />
            </label>
          )}
          <label className="tf-wide">
            Kund
            <input
              maxLength={120}
              value={item.customer}
              onChange={(e) => change({ customer: e.target.value })}
            />
          </label>
          <label>
            Telefon
            <input
              type="tel"
              maxLength={40}
              value={item.phone}
              onChange={(e) => change({ phone: e.target.value })}
            />
          </label>
          <label>
            Mejl
            <input
              type="email"
              maxLength={254}
              value={item.email}
              onChange={(e) => change({ email: e.target.value })}
            />
          </label>
          <label className="tf-wide">
            Intern anteckning
            <textarea
              maxLength={3000}
              rows={2}
              value={item.notes}
              onChange={(e) => change({ notes: e.target.value })}
            />
          </label>
          {item.stage === "sent" && <Draft row={item} company={company} />}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close} disabled={busy}>
            Avbryt
          </button>
          <button type="submit" className="tf-primary" disabled={busy}>
            <Check size={18} />
            {busy ? "Sparar…" : "Spara ärende"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
