import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy, X } from "lucide-react";
import {
  assistant,
  followUpText,
  printDay,
  shiftDay,
  moveCase,
  stages,
  steps,
  type RoofCase,
  type Stage,
} from "./model";

type Props = {
  initial: RoofCase;
  stale: boolean;
  blockedSinceOpen: boolean;
  demo?: boolean;
  focusReply?: boolean;
  company: string;
  today: string;
  close: () => void;
  save: (item: RoofCase) => Promise<void>;
  verifyContact?: (item: RoofCase) => Promise<boolean>;
};

function Draft({
  text,
  demo,
  verifyContact,
}: {
  text: string;
  demo?: boolean;
  verifyContact?: () => Promise<boolean>;
}) {
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);
  const preview = useRef<HTMLTextAreaElement>(null);
  const active = useRef(false);
  const copyAvailable = demo || Boolean(verifyContact);
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function copy() {
    setChecking(true);
    setMessage("");
    try {
      if (!demo && !(await verifyContact?.())) {
        if (active.current) {
          setMessage("Kunde inte verifiera aktuell kontaktstatus. Uppdatera ärendet och försök igen.");
        }
        return;
      }
      if (!active.current) return;
      await navigator.clipboard.writeText(text);
      if (active.current) setMessage("Kopierat");
    } catch {
      if (!active.current) return;
      if (demo) {
        preview.current?.select();
        setMessage("Markera och kopiera texten manuellt.");
      } else {
        setMessage("Kunde inte kopiera. Kontrollera webbläsarens åtkomst till urklippet och försök igen.");
      }
    } finally {
      if (active.current) setChecking(false);
    }
  }
  return (
    <section className="tf-draft">
      <strong>Svarsutkast · granska före användning</strong>
      {demo ? (
        <textarea ref={preview} readOnly aria-label="Meddelandeförslag" rows={6} value={text} />
      ) : (
        <div
          className="tf-draft-preview"
          role="group"
          aria-label="Meddelandeförslag"
          onCopy={(event) => event.preventDefault()}
        >
          {text}
        </div>
      )}
      <div>
        <button type="button" disabled={checking || !copyAvailable} onClick={copy}>
          <Copy size={15} /> {checking ? "Kontrollerar…" : "Kopiera text"}
        </button>
        <small role="status">
          {message || (copyAvailable ? "Inget skickas automatiskt." : "Spara ärendet för att kopiera.")}
        </small>
      </div>
    </section>
  );
}

export default function CaseEditor({
  initial,
  today,
  company,
  close,
  save,
  demo,
  focusReply,
  stale,
  blockedSinceOpen,
  verifyContact,
}: Props) {
  const [item, setItem] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const advice = assistant(item, today);
  const draft = followUpText(item, company, today);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const wantsStop = advice.kind === "stop" || confirmBlock;
  const closing = wantsStop || advice.kind === "decline";
  const requested = advice.kind === "later" && item.stage !== "visit" ? advice.date : undefined;
  const needsDate = requested && item.stage !== "followed" && item.due !== requested;
  const exampleDate = shiftDay(today, 14);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    if (focusReply) {
      const area = modal.querySelector<HTMLElement>(".tf-reply");
      area?.scrollIntoView({ block: "start" });
      area?.querySelector("button")?.focus({ preventScroll: true });
    }
    return () => modal.close();
  }, [focusReply]);
  const warning = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (stale) warning.current?.focus();
  }, [stale]);
  const change = (patch: Partial<RoofCase>) => {
    if (patch.reply !== undefined || patch.notes !== undefined) setConfirmBlock(false);
    setError("");
    setItem((current) => ({ ...current, ...patch }));
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || stale) return;
    if (!item.title.trim() || !item.owner.trim() || !item.due) {
      setError("Fyll i ärende, ansvarig och datum.");
      return;
    }
    if (!initial.blocked && wantsStop && !confirmBlock) {
      setError("Bekräfta kontaktspärren eller rätta svaret innan du sparar.");
      return;
    }
    if (!closing && needsDate) {
      setError("Bekräfta det föreslagna datumet eller rätta kundens svar.");
      return;
    }
    setBusy(true);
    try {
      await save({
        ...item,
        reply: item.reply?.trim() ?? "",
        blocked: Boolean(initial.blocked || (wantsStop && confirmBlock)),
        stage: closing ? "followed" : item.stage,
        title: item.title.trim(),
        customer: item.customer.trim(),
        owner: item.owner.trim(),
        email: item.email.trim(),
        phone: item.phone.trim(),
        notes: item.notes.trim(),
      });
    } catch (e) {
      if (!(e instanceof Error && e.message === "version_conflict"))
        setError("Kunde inte spara. Kontrollera fälten och anslutningen och försök igen.");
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
        {stale && (
          <p role="alert" ref={warning} tabIndex={-1}>
            {blockedSinceOpen ? "Kontakt spärrad i ärendet." : "En nyare version finns. Kontakta inte kunden."}{" "}
            Dina ändringar är inte sparade. Läs igenom dem, stäng och öppna det uppdaterade ärendet.
          </p>
        )}
        <fieldset disabled={busy || stale}>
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
              disabled={closing}
              value={closing ? "followed" : item.stage}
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
          {!stale && !closing && item.stage !== "followed" && (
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
          <section className="tf-wide tf-reply" aria-label="Offertassistent">
            <label>
              Kundens senaste svar
              <textarea
                rows={3}
                value={item.reply ?? ""}
                maxLength={1500}
                readOnly={initial.blocked}
                placeholder="Klistra in kundens egna ord här"
                onChange={(e) => change({ reply: e.target.value })}
              />
            </label>
            <small>
              Analysen görs på enheten.{" "}
              {demo ? "Demon sparar bara i minnet." : "När du sparar lagras svaret i ärendet."}
            </small>
            {demo && !initial.blocked && (
              <div className="tf-samples">
                <button type="button" onClick={() => change({ reply: "Ingår hängrännor i priset?" })}>
                  Prisfråga
                </button>
                <button
                  type="button"
                  onClick={() => change({ reply: "Hör av er den " + exampleDate + ", helst på mejl." })}
                >
                  Senare kontakt
                </button>
                <button
                  type="button"
                  onClick={() => change({ reply: "Vi har valt en annan firma. Kontakta oss inte igen." })}
                >
                  Kontaktstopp
                </button>
              </div>
            )}
            {!stale && !initial.blocked && advice.kind !== "stop" && (
              <details className="tf-manual">
                <summary>Spärra kontakt manuellt</summary>
                <label className="tf-confirm">
                  <input
                    type="checkbox"
                    checked={confirmBlock}
                    onChange={(e) => setConfirmBlock(e.target.checked)}
                  />
                  Avsluta och spärra detta ärende när jag sparar. Spärren kan inte hävas i portalen.
                </label>
              </details>
            )}
            {!stale && advice.kind !== "none" && (!confirmBlock || advice.kind === "stop") && (
              <div className="tf-advice" data-stop={wantsStop} aria-live="polite">
                <strong>
                  {
                    {
                      stop: "Kontakta inte kunden",
                      later: "Önskad återkontakt",
                      question: "Kunden har en fråga",
                      review: "Granska manuellt",
                      decline: "Kunden avböjer",
                    }[advice.kind]
                  }
                </strong>
                <p>{advice.reason}</p>
                {advice.date && item.stage === "visit" && (
                  <p>Kunden önskar kontakt {printDay(advice.date, true)}. Besiktningsdatumet ändras inte.</p>
                )}
                {advice.channel && <p>Önskad kanal · {advice.channel}</p>}
                {requested &&
                  (needsDate ? (
                    <button type="button" onClick={() => change({ due: requested })}>
                      Använd {printDay(requested, true)}
                    </button>
                  ) : (
                    item.stage !== "followed" && <p>Valt datum · {printDay(requested, true)}</p>
                  ))}
                {wantsStop && !initial.blocked && (
                  <label className="tf-confirm">
                    <input
                      type="checkbox"
                      checked={confirmBlock}
                      onChange={(e) => {
                        setConfirmBlock(e.target.checked);
                        setError("");
                      }}
                    />
                    Spärra fortsatt kontakt i ärendet när jag sparar. Spärren kan inte hävas i portalen.
                  </label>
                )}
                {advice.kind === "decline" && <p>När du sparar avslutas uppföljningen.</p>}
              </div>
            )}
          </section>
          {!stale && draft && !confirmBlock && (
            <Draft
              text={draft}
              key={draft}
              demo={demo}
              verifyContact={initial.version > 0 && verifyContact ? () => verifyContact(initial) : undefined}
            />
          )}
        </fieldset>
        {!stale && error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close} disabled={busy}>
            Avbryt
          </button>
          <button type="submit" className="tf-primary" disabled={busy || stale}>
            <Check size={18} />
            {busy ? "Sparar…" : closing && !initial.blocked ? "Spara och avsluta" : "Spara ärende"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
