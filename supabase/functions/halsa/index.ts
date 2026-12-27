// Edge function: halsa. Private food, sleep and training log. See halsa/README.md.
// verify_jwt is off in config.toml: the handler checks its own keys on every request.
import { authorizeAdminToken } from "../_shared/adminAuthorization.ts";
import { ask } from "./ai.ts";
import { coach } from "./coach.ts";
import { createHandler } from "./handler.ts";

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };

/** New projects have only secret keys. They go in `apikey` alone, because they are not tokens. */
const databaseKey = () => JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

async function rpc(name: string, args: Record<string, unknown> = {}) {
  const url = Deno.env.get("SUPABASE_URL"), key = databaseKey();
  if (!url || !key) throw new Error("Database is not configured");
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, ...(!key.startsWith("sb_") && { Authorization: `Bearer ${key}` }), "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    // The code names the kind of fault. The message may hold health data, so it stays out of the log.
    const { code } = await response.json().catch(() => ({ code: "" }));
    console.error("[halsa] database", name, response.status, code);
    throw new Error("Database call failed");
  }
  // Functions that return void answer 204 without a body.
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

Deno.serve(createHandler({
  rpc,
  isAdmin: authorizeAdminToken,
  ask: input => ask(input, Deno.env.get("GEMINI_API_KEY")),
  coach: input => coach(input, Deno.env.get("GEMINI_API_KEY")),
  now: () => new Date(),
}));
