import { getFunctionUrl } from "./functionUrl";
let credential = "";
export const setAdminCredential = (token: string) => { credential = token; };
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
export function endAdminSession() {
  credential = "";
  window.dispatchEvent(new Event(ADMIN_SESSION_ENDED));
}
export async function verifyAdminCredential(credential: string, previousDeployment = false) {
  let response: Response;
  try {
    // During a staggered release, validate the operator with an existing read-only template endpoint.
    // It enforces server-side authorization and contains no lead or customer records.
    const endpoint = previousDeployment ? "admin-email-template" : "admin-session";
    response = await fetch(getFunctionUrl(endpoint), {
      method: "POST",
      headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json" },
      body: previousDeployment ? JSON.stringify({ action: "get", key: "ai_map_pdf" }) : undefined,
      signal: AbortSignal.timeout(20000),
    });
  } catch { throw new AdminError("network", "Kunde inte nå servern. Försök igen."); }
  if (response.status === 401 || response.status === 403) throw new AdminError("auth", "Lösenordet fungerar inte. Kontrollera och försök igen.");
  if (!response.ok) throw new AdminError("server", `Inloggningen kunde inte kontrolleras (HTTP ${response.status}). Försök igen.`, { status: response.status });
  const data = await response.json().catch(() => null);
  const accepted = previousDeployment ? data && Object.prototype.hasOwnProperty.call(data, "template") : data?.ok === true;
  if (!accepted) throw new AdminError("parse", "Servern gav ett oväntat svar. Försök igen.");
}
export async function adminFetch(path: string, init: RequestInit = {}) {
  const credential = getAdminCredential();
  if (!credential) throw new AdminError("auth", "Logga in för att fortsätta.", { path });
  let response: Response;
  try {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${credential}`);
    headers.set("Content-Type", "application/json");
    response = await fetch(getFunctionUrl(path), { ...init, headers, signal: init.signal ?? AbortSignal.timeout(20000) });
  } catch { throw new AdminError("network", "Servern svarade inte. Försök igen.", { path }); }
  if (response.status === 401 || response.status === 403) { endAdminSession(); throw new AdminError("auth", "Sessionen har avslutats. Logga in igen.", { path }); }
  if (response.status === 404) throw new AdminError("notfound", "Den här funktionen är inte tillgänglig ännu.", { path, status: 404 });
  if (!response.ok) throw new AdminError("server", `Kunde inte hämta eller spara data (HTTP ${response.status}).`, { path, status: response.status });
  const data = await response.json().catch(() => { throw new AdminError("parse", "Servern gav ett ogiltigt svar.", { path }); });
  if (data?.error) throw new AdminError("server", String(data.error), { path });
  return data;
}
