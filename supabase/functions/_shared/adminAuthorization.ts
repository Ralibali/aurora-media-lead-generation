import { equalSecret } from "./secret.ts";

declare const Deno: { env: { get(name: string): string | undefined } };

export const individualAdminOnly = () => Deno.env.get("AURORA_ADMIN_MFA_ONLY") === "true";

const SESSION_HOURS = 12;
const REMEMBERED_HOURS = 14 * 24;

async function signSession(expires: number): Promise<string> {
  // Both secrets take part: changing either one ends every open session, and a leaked
  // session cannot be used to guess the password offline.
  const secret = Deno.env.get("ADMIN_SECRET");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !service) return "";
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(`${service}\n${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`aurora-admin-session:${expires}`));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Swaps the shared password for a session with an end date. A session cannot renew itself. */
export async function issueAdminSession(password: string, remember: boolean) {
  if (individualAdminOnly() || !equalSecret(password, Deno.env.get("ADMIN_SECRET") ?? "")) return null;
  const expires = Date.now() + (remember ? REMEMBERED_HOURS : SESSION_HOURS) * 3_600_000;
  const signature = await signSession(expires);
  // No dots: the store function takes a dot as the mark of a personal two-step session.
  return signature ? { token: `am1:${expires}:${signature}`, expires } : null;
}

async function validAdminSession(token: string): Promise<boolean> {
  const match = /^am1:(\d{13}):([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const expires = Number(match[1]);
  return expires > Date.now() && equalSecret(match[2], await signSession(expires));
}

export async function authorizeAdminToken(token: string): Promise<boolean> {
  if (!token || token.length > 8192) return false;
  if (!individualAdminOnly() && equalSecret(token, Deno.env.get("ADMIN_SECRET") ?? "")) return true;
  if (token.startsWith("am1:")) return !individualAdminOnly() && await validAdminSession(token);

  // The payload only filters requests. Auth validates the very same token before access is granted.
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const claims = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (claims.aal !== "aal2" || claims.role !== "authenticated" || typeof claims.sub !== "string") return false;
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return false;
    const response = await fetch(new URL("/auth/v1/user", url), {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return false;
    const user = await response.json();
    return user.id === claims.sub && user.app_metadata?.aurora_admin === true;
  } catch {
    return false;
  }
}
