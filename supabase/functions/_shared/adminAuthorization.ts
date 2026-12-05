import { equalSecret } from "./secret.ts";

declare const Deno: { env: { get(name: string): string | undefined } };

export const individualAdminOnly = () => Deno.env.get("AURORA_ADMIN_MFA_ONLY") === "true";

export async function authorizeAdminToken(token: string): Promise<boolean> {
  if (!token || token.length > 8192) return false;
  if (!individualAdminOnly() && equalSecret(token, Deno.env.get("ADMIN_SECRET") ?? "")) return true;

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
