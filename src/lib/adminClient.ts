import { getFunctionUrl } from "./functionUrl";
export interface StoredAdminSession { token: string; expires: number }
const SESSION_KEY = "aurora_admin_session_v1";
// Only the server's time-limited session is stored in the browser. The password never is.
function readStoredSession(): string {
  for (const store of ["sessionStorage", "localStorage"] as const) {
    try {
      const saved = JSON.parse(window[store].getItem(SESSION_KEY) ?? "null");
      if (typeof saved?.token === "string" && saved.token.startsWith("am1:") && saved.expires > Date.now()) return saved.token;
      window[store].removeItem(SESSION_KEY);
    } catch { /* storage unavailable or damaged */ }
  }
  return "";
}
function clearStoredSession() {
  for (const store of ["sessionStorage", "localStorage"] as const) {
    try { window[store].removeItem(SESSION_KEY); } catch { /* storage unavailable */ }
  }
}
let credential = readStoredSession();
let sessionGeneration = 0;
export function setAdminCredential(token: string) {
  credential = token;
  sessionGeneration++;
}
export function saveAdminSession(session: StoredAdminSession, remember: boolean) {
  clearStoredSession();
  setAdminCredential(session.token);
  try { window[remember ? "localStorage" : "sessionStorage"].setItem(SESSION_KEY, JSON.stringify(session)); }
  catch { /* the session still works until the page is reloaded */ }
}
try { sessionStorage.removeItem("faq_analytics_pwd"); } catch { /* storage unavailable */ }
export const ADMIN_SESSION_ENDED = "aurora:admin-session-ended";
export type AdminErrorKind = "auth" | "network" | "server" | "notfound" | "parse" | "empty";
export class AdminError extends Error {
  constructor(public kind: AdminErrorKind, message: string, public options: { status?: number; path?: string; detail?: string } = {}) { super(message); }
  get status() { return this.options.status; }
  get path() { return this.options.path; }
  get detail() { return this.options.detail; }
}
export const getAdminCredential = () => credential;
function finishSession(message: string) {
  setAdminCredential("");
  clearStoredSession();
  window.dispatchEvent(new CustomEvent(ADMIN_SESSION_ENDED, { detail: message }));
}
export function endAdminSession() { finishSession(""); }
// Signing out in one tab signs out the others that share the remembered session.
if (typeof window !== "undefined") window.addEventListener("storage", event => {
  if (event.key === SESSION_KEY && !event.newValue && event.oldValue && credential && event.oldValue.includes(credential)) finishSession("");
});
async function requestAdminCredential(credential: string, previousDeployment = false, remember = false) {
  try {
    // During a staggered release, validate the operator with an existing read-only template endpoint.
    // It enforces server-side authorization and contains no lead or customer records.
    const endpoint = previousDeployment ? "admin-email-template" : "admin-session";
    return await fetch(getFunctionUrl(endpoint), {
      method: "POST",
      headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json" },
      body: previousDeployment ? JSON.stringify({ action: "get", key: "ai_map_pdf" }) : JSON.stringify({ remember }),
      signal: AbortSignal.timeout(20000),
    });
  } catch { throw new AdminError("network", "Kunde inte nå servern. Försök igen."); }
}
export async function verifyAdminCredential(credential: string, previousDeployment = false, remember = false): Promise<StoredAdminSession | null> {
  const response = await requestAdminCredential(credential, previousDeployment, remember);
  if (response.status === 401 || response.status === 403) throw new AdminError("auth", "Lösenordet fungerar inte. Kontrollera och försök igen.");
  if (!response.ok) throw new AdminError("server", `Inloggningen kunde inte kontrolleras (HTTP ${response.status}). Försök igen.`, { status: response.status });
  const data = await response.json().catch(() => null);
  const accepted = previousDeployment ? data && Object.prototype.hasOwnProperty.call(data, "template") : data?.ok === true;
  if (!accepted) throw new AdminError("parse", "Servern gav ett oväntat svar. Försök igen.");
  const session = data.session;
  return typeof session?.token === "string" && typeof session.expires === "number" ? session : null;
}
// Only the session endpoint can determine whether a resource's 401 ends the session.
async function checkSession(token: string): Promise<"valid" | "ended" | "unknown"> {
  try {
    const response = await requestAdminCredential(token);
    if (response.status === 401) return "ended";
    if (response.status === 200 && (await response.json())?.ok === true) return "valid";
  } catch { /* A missing or unreadable response cannot confirm the session. */ }
  return "unknown";
}
export async function adminFetch(path: string, init: RequestInit = {}) {
  const credential = getAdminCredential();
  const generation = sessionGeneration;
  if (!credential) throw new AdminError("auth", "Logga in för att fortsätta.", { path });
  let response: Response;
  try {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${credential}`);
    headers.set("Content-Type", "application/json");
    response = await fetch(getFunctionUrl(path), { ...init, headers, signal: init.signal ?? AbortSignal.timeout(20000) });
  } catch { throw new AdminError("network", "Servern svarade inte. Försök igen.", { path }); }
  if (response.status === 401) {
    const options = { path, status: 401 };
    const assertCurrentSession = () => {
      if (generation !== sessionGeneration) throw new AdminError("auth", "Sessionen har ändrats. Försök igen.", options);
      if (init.signal?.aborted) throw new AdminError("network", "Kunde inte verifiera sessionen. Försök igen.", options);
    };
    assertCurrentSession();
    const session = await checkSession(credential);
    assertCurrentSession();

    if (session === "ended") {
      finishSession("Inloggningen har gått ut. Logga in igen.");
      throw new AdminError("auth", "Sessionen har avslutats. Logga in igen.", options);
    }
    if (session === "valid") {
      throw new AdminError("server", "Den här delen kunde inte ta emot inloggningen. Du är fortfarande inloggad.", options);
    }
    throw new AdminError("server", "Kunde inte verifiera sessionen. Försök igen.", options);
  }
  // 403 means that this view needs more access. The other views still work, so keep the session.
  if (response.status === 403) {
    const refused = await response.json().catch(() => null);
    throw new AdminError("auth", typeof refused?.error === "string" ? refused.error : "Du saknar behörighet till den här vyn.", { path, status: 403 });
  }
  if (response.status === 404) throw new AdminError("notfound", "Den här funktionen är inte tillgänglig ännu.", { path, status: 404 });
  if (!response.ok) throw new AdminError("server", `Kunde inte hämta eller spara data (HTTP ${response.status}).`, { path, status: response.status });
  const data = await response.json().catch(() => { throw new AdminError("parse", "Servern gav ett ogiltigt svar.", { path }); });
  if (data?.error) throw new AdminError("server", String(data.error), { path });
  return data;
}
