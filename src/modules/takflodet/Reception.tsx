import { useEffect, useRef, useState } from "react";
import { PhoneIncoming, Volume2, X } from "lucide-react";
import { openingScenario, calendarDraft, reviewCall, simulateCall, visitTime } from "./callFlow";
import type { RoofCase } from "./model";
import "./reception.css";

type Props = { today: string; onReview: (row: RoofCase) => void };

function Playback({ turns }: { turns: string[] }) {
  const [message, tell] = useState("");
  const [playing, setPlaying] = useState(false);
  const own = useRef<SpeechSynthesisUtterance>();
  useEffect(
    () => () => {
      if (own.current) {
        own.current = undefined;
        window.speechSynthesis?.cancel();
      }
    },
    [],
  );
  function play() {
    const synth = window.speechSynthesis;
    if (own.current) {
      own.current = undefined;
      synth.cancel();
      setPlaying(false);
      return;
    }
    const swedish = synth?.getVoices().filter((v) => v.localService && /^sv(-|$)/i.test(v.lang));
    if (!swedish?.length || !window.SpeechSynthesisUtterance) {
      tell("Ingen lokal svensk röst finns tillgänglig. Du kan läsa samtalet här.");
      return;
    }
    tell("");
    setPlaying(true);
    function speak(index: number) {
      const phrase = new SpeechSynthesisUtterance(turns[index]);
      phrase.lang = "sv-SE";
      phrase.voice = swedish[index % 2] || swedish[0];
      phrase.rate = index % 2 ? 1 : 0.94;
      phrase.onend = () => {
        if (own.current !== phrase) return;
        if (index + 1 < turns.length) return speak(index + 1);
        own.current = undefined;
        setPlaying(false);
      };
      phrase.onerror = () => {
        if (own.current !== phrase) return;
        own.current = undefined;
        setPlaying(false);
        tell("Uppläsningen kunde inte starta. Du kan läsa samtalet här.");
      };
      own.current = phrase;
      synth.speak(phrase);
    }
    speak(0);
  }
  return (
    <div className="tf-listen">
      <button type="button" onClick={play}>
        <Volume2 size={16} />
        {playing ? "Stoppa ljud" : "Lyssna på samtalet"}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}

function CallDialog({ today, onReview, close }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choices, setChoices] = useState<string[]>([]);
  const [day] = useState(today);
  const [opening, setOpening] = useState("");
  const suggestion = openingScenario(opening);
  const [uid] = useState(() => crypto.randomUUID());
  const { turns, options, summary } = simulateCall(day, choices);
  const outcome = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (choices.length) outcome.current?.focus();
    else ref.current?.scrollTo(0, 0);
  }, [choices]);
  return (
    <dialog ref={ref} className="tf-dialog tf-call" aria-labelledby="tf-voice-title" onCancel={close}>
      <div className="tf-line">
        <h2 id="tf-voice-title">Aurora Voice</h2>
        <button type="button" aria-label="Stäng samtal" className="tf-icon" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <p className="tf-call-info">
        Spela kunden i ett fiktivt samtal. Mikrofonen används inte. Inget skickas eller bokas.
      </p>
      <ol>
        {turns.map((line, i) => (
          <li key={i}>
            <strong>{i % 2 ? "Kim" : "Receptionisten"}</strong>
            {line}
          </li>
        ))}
      </ol>
      <div ref={outcome} tabIndex={-1} aria-live="polite">
        {summary ? (
          <section className="tf-call-result">
            <strong>{summary.outcome === "handoff" ? "Till en medarbetare" : "Offertunderlag"}</strong>
            <p>
              {summary.title}. {summary.next}
            </p>
            {summary.slot && (
              <>
                <p>Önskad tid, {visitTime(summary.slot)} svensk tid. Preliminärt 30 minuter.</p>
                <a
                  download="tidsforslag-demo.ics"
                  href={
                    "data:text/calendar;charset=utf-8," +
                    encodeURIComponent(calendarDraft(summary.slot, new Date(), uid))
                  }
                >
                  Hämta kalenderutkast (.ics)
                </a>
              </>
            )}
            {summary.sms && (
              <p>
                <strong>Sms-utkast</strong>
                {summary.sms}
              </p>
            )}
            <button
              type="button"
              className="tf-primary"
              onClick={() => {
                close();
                onReview(reviewCall(summary, today));
              }}
            >
              Granska i Takflödet
            </button>
          </section>
        ) : options.length ? (
          <div className="tf-call-options">
            {!choices.length && (
              <div className="tf-opening">
                <label>
                  Skriv en fiktiv öppningsfras eller välj ett exempel
                  <input
                    value={opening}
                    maxLength={200}
                    autoComplete="off"
                    placeholder="Det läcker in i garaget"
                    onChange={(e) => setOpening(e.target.value)}
                  />
                </label>
                {opening.trim() && (
                  <p role="status">
                    {suggestion
                      ? "Föreslaget exempel · " +
                        options.find((o) => o.id === suggestion)?.label +
                        ". Välj det nedan för att höra samtalet."
                      : "En medarbetare behöver bedöma det här. Ingen kontakt har godkänts."}
                  </p>
                )}
              </div>
            )}
            <strong>Välj Kims svar</strong>
            {options.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={id === suggestion ? "tf-primary" : ""}
                onClick={() => {
                  setOpening("");
                  setChoices([...choices, id]);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <p>Kunden avstod från kontakt. Inget ärende skapas.</p>
        )}
      </div>
      <footer>
        <Playback key={choices.join("/")} turns={turns} />
        {choices.length > 0 && (
          <button type="button" onClick={() => setChoices([])}>
            Börja om
          </button>
        )}
      </footer>
    </dialog>
  );
}

export default function Reception(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <PhoneIncoming size={17} />
        Prova samtal
      </button>
      {open && <CallDialog {...props} close={() => setOpen(false)} />}
    </>
  );
}
