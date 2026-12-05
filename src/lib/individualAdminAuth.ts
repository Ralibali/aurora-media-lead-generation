import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "@/integrations/supabase/client";
import { getAdminCredential, setAdminCredential } from "./adminClient";

// Keep this admin session independent of the customer portal and in memory.
const auth = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { storageKey: "aurora-individual-admin", persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
}).auth;
auth.onAuthStateChange((event, session) => {
  if (event === "TOKEN_REFRESHED" && session && getAdminCredential()) setAdminCredential(session.access_token);
});
export const leaveIndividualAdmin = () => auth.signOut({ scope: "local" });

export interface AdminFactor { id: string; label: string; qr?: string }
export async function startIndividualAdmin(email: string, password: string): Promise<AdminFactor[]> {
  const { data, error } = await auth.signInWithPassword({ email, password });
  if (error || data.user?.app_metadata?.aurora_admin !== true) {
    if (data.session) await leaveIndividualAdmin();
    throw new Error("Kontrollera kontot, lösenordet och din administratörsbehörighet.");
  }
  const factors = await auth.mfa.listFactors();
  if (factors.error) throw new Error("Kunde inte läsa kontots autentiseringsmetoder.");
  const verified = factors.data.totp.filter(factor => factor.status === "verified");
  if (verified.length) return verified.map(factor => ({ id: factor.id, label: factor.friendly_name || "Autentiseringsapp" }));
  const enrollment = await auth.mfa.enroll({ factorType: "totp" });
  if (enrollment.error) throw new Error("Kunde inte ansluta en autentiseringsapp.");
  return [{ id: enrollment.data.id, label: "Autentiseringsapp", qr: enrollment.data.totp.qr_code }];
}
export async function verifyIndividualAdmin(factorId: string, code: string) {
  const { data, error } = await auth.mfa.challengeAndVerify({ factorId, code });
  if (error || !data.access_token) throw new Error("Koden kunde inte verifieras. Prova en ny kod från appen.");
  return data.access_token;
}
