import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { handleAiPackage } from "./checkout.ts";

async function lookupLead(id: string) {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin.from("leads").select("id, email, paket").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

Deno.serve((request: Request) =>
  handleAiPackage(request, lookupLead, Deno.env.get("AI_PAKET_STRIPE_TEST_KEY"))
);
