import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { ADMIN_SESSION_ENDED, endAdminSession, getAdminCredential, saveAdminSession, setAdminCredential, verifyAdminCredential } from "@/lib/adminClient";
import { getFunctionUrl } from "@/lib/functionUrl";
import { leaveIndividualAdmin, startIndividualAdmin, verifyIndividualAdmin, type AdminFactor } from "@/lib/individualAdminAuth";

const AdminSession = createContext({ logout: endAdminSession });
export const useAdminSession = () => useContext(AdminSession);

export default function AdminAccess({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState(!!getAdminCredential());
  // Start with the shared password, the way in that works today. The server says if it is closed.
  const [legacyAllowed, setLegacyAllowed] = useState(true);
  const [legacy, setLegacy] = useState(true);
  const [remember, setRemember] = useState(false);
  const [visible, setVisible] = useState(false);
  const [previousDeployment, setPreviousDeployment] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [factors, setFactors] = useState<AdminFactor[]>([]);
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const ended = (event: Event) => {
      setAuthed(false); setPassword(""); setVisible(false); setFactors([]); setCode("");
      setError((event as CustomEvent<string>).detail || "");
      void leaveIndividualAdmin().catch(() => {});
    };
    window.addEventListener(ADMIN_SESSION_ENDED, ended);
    const previous = () => {
      if (!controller.signal.aborted) { setPreviousDeployment(true); setLegacyAllowed(true); }
    };
    void fetch(getFunctionUrl("admin-session"), { signal: controller.signal }).then(async response => {
      if (response.status === 404) previous();
      else if (response.ok) {
        const mode = await response.json();
        if (!controller.signal.aborted && mode.individualOnly !== false) { setLegacyAllowed(false); setLegacy(false); }
      }
    }).catch(previous);
    return () => { controller.abort(); window.removeEventListener(ADMIN_SESSION_ENDED, ended); };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (!legacy && !factors.length) {
        const next = await startIndividualAdmin(email.trim(), password);
        setFactors(next); setFactorId(next[0].id); setPassword("");
        return;
      }
      const token = legacy ? password.trim() : await verifyIndividualAdmin(factorId, code.trim());
      const session = await verifyAdminCredential(token, legacy && previousDeployment, legacy && remember);
      if (session) saveAdminSession(session, remember);
      else setAdminCredential(token);
      setPassword(""); setVisible(false); setCode(""); setAuthed(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Kunde inte logga in."); }
    finally { setBusy(false); }
  }

  if (authed) return <AdminSession.Provider value={{ logout: endAdminSession }}>{children}</AdminSession.Provider>;
  const qr = factors.find(factor => factor.id === factorId)?.qr;
  const inputStyle = { width: "100%", border: "1px solid var(--linje)", borderRadius: 8, padding: 13, fontSize: 16 };
  return <div className="verkstad" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}><div style={{ width: "100%", maxWidth: 430 }}>
    <Link to="/" className="am-text-link" style={{ display: "inline-flex", gap: 8, marginBottom: 25 }}><ArrowLeft size={17} /> Till webbplatsen</Link>
    <form onSubmit={submit} style={{ background: "#fff", border: "1px solid var(--linje)", borderRadius: 14, padding: 32, display: "grid", gap: 16 }}>
      <LockKeyhole size={26} /><p className="vk-mono">Aurora Media · Admin</p><h1 style={{ fontSize: 30 }}>Logga in</h1>
      {factors.length > 0 ? <>
        {factors.length > 1 && <label>Autentiseringsapp<select value={factorId} onChange={e => setFactorId(e.target.value)}>{factors.map(factor => <option key={factor.id} value={factor.id}>{factor.label}</option>)}</select></label>}
        {qr && <><p>Skanna QR-koden med din autentiseringsapp och skriv in koden nedan.</p><img src={qr} width="180" height="180" alt="QR-kod för att ansluta autentiseringsappen" /></>}
        <label>Engångskod<input style={inputStyle} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value)} required /></label>
      </> : <>
        {!legacy && <label>E-post<input style={inputStyle} type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>}
        {legacy && <input className="sr-only" type="text" name="username" autoComplete="username" value="Aurora Media Admin" readOnly tabIndex={-1} aria-hidden="true" />}
        <div>
          <label htmlFor="admin-password">{legacy ? "Administratörslösenord" : "Lösenord"}</label>
          <div style={{ position: "relative" }}>
            <input id="admin-password" name="password" style={{ ...inputStyle, paddingRight: 52 }} type={visible ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" aria-label={visible ? "Dölj lösenordet" : "Visa lösenordet"} onClick={() => setVisible(!visible)} style={{ position: "absolute", right: 2, top: 0, bottom: 0, width: 46, display: "grid", placeItems: "center" }}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
          </div>
        </div>
        {legacy && <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44 }}><input type="checkbox" style={{ width: 20, height: 20 }} checked={remember} onChange={e => setRemember(e.target.checked)} />Håll mig inloggad i 14 dagar</label>}
      </>}
      {error && <p role="alert">{error}</p>}
      <button className="vk-btn vk-btn-primary" disabled={busy} type="submit">{busy ? "Kontrollerar…" : factors.length ? "Verifiera kod" : "Logga in"}</button>
      {legacyAllowed && !factors.length && <button type="button" disabled={busy} onClick={() => { setLegacy(!legacy); setPassword(""); setError(""); }} style={{ minHeight: 44, textDecoration: "underline" }}>{legacy ? "Logga in med personligt konto" : "Logga in med administratörslösenord"}</button>}
      {factors.length > 0 && <button type="button" disabled={busy} onClick={() => { endAdminSession(); }}>Byt konto</button>}
    </form>
  </div></div>;
}
