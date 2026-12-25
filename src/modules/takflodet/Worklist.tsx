import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  UserRound,
} from "lucide-react";
import {
  examples,
  moveCase,
  newCase,
  nextStep,
  orderedCases,
  printDay,
  stages,
  steps,
  stockholmDate,
  toFollow,
  type Board,
  type RoofCase,
} from "./model";
import Reception from "./Reception.tsx";
import CaseEditor from "./CaseEditor";
import "./takflodet.css";

type Props = {
  board: Board;
  save: (row: RoofCase) => Promise<void>;
  verifyContact?: (row: RoofCase) => Promise<boolean>;
  reset?: () => void;
  logout?: () => void;
  reload?: () => void;
  error?: string;
};

const nextLabel = {
  new: "Registrera besiktning",
  visit: "Markera offert skickad",
  sent: "Markera uppföljd",
  followed: "Öppna igen",
};

function Roof() {
  return (
    <svg viewBox="0 0 196 132" width="196" height="132" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M10 60 118 105 186 78 M13 62v27l105 42 64-26V81 M118 105v26 M15 60l33-52 106 42 32 28 M154 50l-36 55" />
      <path d="M110 101v27m-6-29v26m-6-29v27m-6-29v26m-6-29v27m-6-29v27M19 65v26M24 67v26M31 70v26M36 72v26m10-3V77l24 10v18zM140 123v-21l16-7v21" />
      <g stroke="var(--tf-yellow)" strokeWidth="1.25">
        <path d="M8 61 46 3l111 44-39 59z M157 47l33 31" />
        {Array.from({ length: 15 }, (_, i) => (
          <path key={i} d={`M${53 + i * 6.86} ${6 + i * 2.72} l-38 58`} />
        ))}
      </g>
    </svg>
  );
}

function dueText(row: RoofCase, today: string) {
  if (row.blocked) return "Kontakt spärrad";
  if (row.stage === "followed") return "Uppföljd";
  if (row.due === today) return "I dag";
  const label = row.due.slice(0, 4) === today.slice(0, 4) ? printDay(row.due) : row.due;
  return row.due < today ? "Försenad · " + label : label;
}

export function Worklist({ board, save, verifyContact, reset, logout, reload, error }: Props) {
  const [today, setToday] = useState(() => stockholmDate());
  const [query, search] = useState("");
  const [owner, filter] = useState("");
  const [editor, openEditor] = useState<RoofCase>();
  // Keep a rejected version locked even if the user reopens it before a refresh succeeds.
  const [conflicts, setConflicts] = useState<Record<string, number>>({});
  const current = editor && board.cases.find((row) => row.id === editor.id);
  const [focusReply, setFocusReply] = useState(false);
  function edit(row?: RoofCase) {
    setFocusReply(false);
    openEditor(row);
  }
  const [revision, resetCalls] = useState(0);
  const [notice, notify] = useState("");
  useEffect(() => {
    const clock = window.setInterval(() => setToday(stockholmDate()), 30000);
    return () => clearInterval(clock);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => notify(""), 3800);
    return () => clearTimeout(timeout);
  }, [notice]);
  const owners = Array.from(new Set(board.cases.map((r) => r.owner))).sort((a, b) =>
    a.localeCompare(b, "sv"),
  );
  const currentOwner = owners.includes(owner) ? owner : "";
  const visible = orderedCases(board.cases, currentOwner, query);
  const due = toFollow(visible, today);
  const late = due.filter((r) => r.due < today).length;
  const filtered = Boolean(query || currentOwner);
  function clear() {
    search("");
    filter("");
  }
  async function commit(row: RoofCase) {
    try {
      await save(row);
    } catch (e) {
      if (e instanceof Error && e.message === "version_conflict") {
        setConflicts((previous) => ({ ...previous, [row.id]: row.version }));
        reload?.();
      }
      throw e;
    }
    edit(undefined);
    clear();
    notify(row.blocked ? "Kontakt spärrad i ärendet" : "Sparat · " + stages[row.stage]);
  }
  return (
    <div className="tf">
      <header className="tf-top">
        <div className="tf-wrap tf-line">
          <div className="tf-brand">
            <svg width="35" height="29" viewBox="0 0 35 29" aria-hidden="true">
              <path d="M1 22 17 6l16 16M8 25l9-9 9 9" fill="none" stroke="currentColor" strokeWidth="4" />
            </svg>
            Takflödet
          </div>
          <div className="tf-tools">
            {reset && <span className="tf-demo">Demo</span>}
            {reload && (
              <button className="tf-icon" onClick={reload} aria-label="Uppdatera ärenden">
                <RefreshCw size={17} />
              </button>
            )}
            {logout && (
              <button onClick={logout}>
                <LogOut size={17} />
                Logga ut
              </button>
            )}
            {reset && (
              <button
                onClick={() => {
                  resetCalls((n) => n + 1);
                  reset();
                  clear();
                  notify("Exemplen är återställda.");
                }}
              >
                <RotateCcw size={16} />
                Återställ
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="tf-wrap">
        <div className="tf-intro tf-line">
          <div>
            <p className="tf-meta">{printDay(today, true)}</p>
            <h1>{board.company}</h1>
          </div>
          <button className="tf-primary" onClick={() => edit(newCase(today))}>
            <Plus size={19} />
            Ny förfrågan
          </button>
        </div>
        {reset && (
          <p className="tf-disclaimer">
            Demo med fiktiva ärenden. Använd påhittade uppgifter. Ändringar försvinner när du laddar om sidan.
          </p>
        )}
        {reset && (
          <div className="tf-demo-actions">
            <Reception key={revision} today={today} onReview={edit} />
            <button
              type="button"
              onClick={() => {
                setFocusReply(true);
                openEditor(
                  board.cases.find((c) => c.stage === "sent" && !c.blocked) ?? {
                    ...newCase(today),
                    title: "Takbyte i Ljungsbro",
                    customer: "Elin",
                    stage: "sent",
                  },
                );
              }}
            >
              Prova tre kundsvar
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <section className="tf-overview" aria-label="Dagens uppgifter">
          <div className="tf-stat">
            <div className="tf-meta">{filtered ? "I urvalet" : "Att göra"}</div>
            <div className="tf-numbers">
              <b>{due.length}</b> {due.length === 1 ? "ärende" : "ärenden"}
            </div>
            <div>
              {late} {late === 1 ? "försenat" : "försenade"} · {due.length - late} i dag
            </div>
            <Roof />
          </div>
          <div className="tf-due">
            <h2>Nästa kontakt</h2>
            {due.length === 0 && (
              <p>
                <Check size={18} /> Inget väntar på uppföljning i dag{filtered ? " i urvalet" : ""}.
              </p>
            )}
            {due.map((row) => (
              <button key={row.id} onClick={() => edit(row)}>
                <span className="tf-title">
                  {row.title}
                  <small>
                    {nextStep(row, today)} · {row.owner}
                  </small>
                </span>
                <span className={row.due < today ? "tf-late" : ""}>{dueText(row, today)}</span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        </section>
        <div className="tf-filter tf-line">
          <h2>
            Alla ärenden <span>{visible.length}</span>
          </h2>
          <div className="tf-tools">
            <label>
              <Search size={16} />
              <input
                aria-label="Sök ärende eller kund"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder="Sök ärende eller kund"
              />
            </label>
            <select
              aria-label="Filtrera ansvarig"
              value={currentOwner}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">Alla ansvariga</option>
              {owners.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </div>
        </div>
        {!visible.length ? (
          <div className="tf-empty">
            {filtered ? (
              <>
                Inga träffar. <button onClick={clear}>Rensa filter</button>
              </>
            ) : (
              "Lägg till en ny förfrågan för att komma igång."
            )}
          </div>
        ) : (
          <div className="tf-board">
            {steps.map((stage, i) => {
              const rows = visible.filter((r) => r.stage === stage);
              return (
                <section key={stage} className={"tf-lane tf-" + stage}>
                  <h3>
                    {stages[stage]}
                    <span>{rows.length}</span>
                  </h3>
                  {!rows.length && <p>Inga ärenden</p>}
                  {rows.map((row) => (
                    <article key={row.id}>
                      <button className="tf-detail" onClick={() => edit(row)}>
                        <span className="tf-title">{row.title}</span>
                        <span>
                          <UserRound size={14} />
                          {row.owner}
                        </span>
                        <span className={row.due < today && stage !== "followed" ? "tf-late" : ""}>
                          {stage === "followed" ? <Check size={14} /> : <CalendarDays size={14} />}
                          {dueText(row, today)}
                        </span>
                      </button>
                      {!row.blocked && (
                        <button
                          className="tf-next"
                          onClick={() => edit(moveCase(row, steps[i + 1] ?? "sent", today))}
                        >
                          {nextLabel[stage]}
                          <ArrowRight size={15} />
                        </button>
                      )}
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        )}
        <footer className="tf-credit">Takflödet · Aurora Media AB</footer>
      </main>
      {editor && (
        <CaseEditor
          focusReply={focusReply}
          demo={!!reset}
          initial={editor}
          stale={
            conflicts[editor.id] === editor.version ||
            (editor.version > 0 && current?.version !== editor.version)
          }
          blockedSinceOpen={Boolean(current?.blocked && !editor.blocked)}
          today={today}
          company={board.company}
          close={() => edit(undefined)}
          save={commit}
          verifyContact={verifyContact}
        />
      )}
      <div role="status" className="tf-notice">
        {notice}
      </div>
    </div>
  );
}

export default function Demo() {
  const [board, setBoard] = useState(() => examples(stockholmDate()));
  return (
    <Worklist
      board={board}
      reset={() => setBoard(examples(stockholmDate()))}
      save={async (row) => {
        const saved = { ...row, version: row.version + 1, updated_at: new Date().toISOString() };
        setBoard((b) => ({ ...b, cases: [saved, ...b.cases.filter((r) => r.id !== row.id)] }));
      }}
    />
  );
}
