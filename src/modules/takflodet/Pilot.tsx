import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/integrations/supabase/client";
import { Worklist } from "./Worklist";
import type { Board, RoofCase } from "./model";

// Password-only pilot. Keep portal credentials separate from the host admin session.
const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { storageKey: "aurora-roof-v1", detectSessionInUrl: false },
});
type CompanyBoard = Board & { company_id: string };
const noMembership = "Kontot saknar åtkomst till företaget. Kontakta Aurora Media.";

function Login() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(false);
    try {
      const result = await client.auth.signInWithPassword({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      setError(Boolean(result.error));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="tf">
      <main className="tf-login">
        <p className="tf-meta">Aurora Media · Kundportal</p>
        <h1>Takflödet</h1>
        <p>Logga in med företagets pilotkonto.</p>
        <form onSubmit={login}>
          <label>
            Mejl
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Lösenord
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && (
            <p role="alert">Inloggningen misslyckades. Kontrollera dina uppgifter och anslutningen.</p>
          )}
          <button className="tf-primary" disabled={busy}>
            {busy ? "Loggar in…" : "Logga in"}
          </button>
        </form>
        <Link to="/portal/takflodet/demo">Testa med fiktiva ärenden</Link>
        <Link to="/portal">Till kundportalen</Link>
      </main>
    </div>
  );
}

function Workspace() {
  const [board, setBoard] = useState<CompanyBoard>();
  const [error, setError] = useState("");
  const generation = useRef(0);
  const saving = useRef(false);

  const refresh = useCallback(async () => {
    if (saving.current) return;
    const request = ++generation.current;
    try {
      const { data, error, status } = await client.rpc("roof_board");
      if (request !== generation.current) return;
      if (error || !data?.company_id || !Array.isArray(data.cases)) {
        if (status === 401 || status === 403 || error?.message === "no_membership") {
          setBoard(undefined);
          setError(noMembership);
          return;
        }
        throw new Error();
      }
      setBoard(data);
      setError("");
    } catch {
      if (request === generation.current)
        setError("Listan kunde inte uppdateras. Kontrollera anslutningen och försök igen.");
    }
  }, []);
  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      generation.current += 1;
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  async function save(item: RoofCase) {
    if (saving.current || !board) throw new Error();
    saving.current = true;
    const request = ++generation.current;
    try {
      const { data, error, status } = await client.rpc("roof_save", {
        p_company: board.company_id,
        p_case: item,
        p_expected: item.version,
      });
      if (request !== generation.current) return;
      if (status === 401 || status === 403 || error?.message === "no_membership") {
        setBoard(undefined);
        setError(noMembership);
        return;
      }
      if (error || data?.id !== item.id || data.version !== item.version + 1)
        throw new Error(error?.message);
      setBoard({ ...board, cases: [data, ...board.cases.filter((c) => c.id !== item.id)] });
      setError("");
    } finally {
      saving.current = false;
    }
  }
  async function logout() {
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setError("Utloggningen misslyckades. Försök igen.");
    }
  }
  if (!board)
    return (
      <div className="tf">
        <main className="tf-login">
          <h1>Takflödet</h1>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button onClick={refresh}>Försök igen</button>
            </>
          ) : (
            <p role="status">Hämtar ärenden…</p>
          )}
          <button onClick={logout}>Logga ut</button>
        </main>
      </div>
    );
  return (
    <Worklist
      key={board.company_id}
      board={board}
      save={save}
      reload={refresh}
      logout={logout}
      error={error}
    />
  );
}

export default function Pilot() {
  const [id, setId] = useState<string | null>();
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, session) => setId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  if (id === undefined) return <p role="status">Kontrollerar inloggning…</p>;
  return id ? <Workspace key={id} /> : <Login />;
}
