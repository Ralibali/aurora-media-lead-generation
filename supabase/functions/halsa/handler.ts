// Hälsa: one endpoint for the phone app and for Apple Health. Every request needs a key in the
// Authorization header. The admin password is accepted once, to give a phone its own key.
import { AskError, type AskInput, type AskResult } from "./ai.ts";
import { readApple, swedishNow } from "./apple.ts";
import { addDays, buildState, cleanEntry, cleanProfile, daysBetween, InputError, isDay, isTime, type RawRows } from "./model.ts";

export interface Deps {
  rpc(name: string, args?: Record<string, unknown>): Promise<unknown>;
  isAdmin(token: string): Promise<boolean>;
  ask(input: AskInput): Promise<AskResult>;
  now(): Date;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: cors });

const LIMITS = { app: 3_000_000, apple: 8_000_000 };
/** Far above a normal day of logging. */
const ASKS_PER_DAY = 80;

const hex = (bytes: Uint8Array) => [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
export const hashKey = async (key: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))));
const newKey = () => `hk_${hex(crypto.getRandomValues(new Uint8Array(32)))}`;

export function createHandler(deps: Deps) {
  async function load(view: unknown, today: string) {
    const wanted = (view && typeof view === "object" ? view : {}) as Record<string, unknown>;
    const day = isDay(wanted.day) ? wanted.day : today;
    const to = isDay(wanted.to) ? wanted.to : today;
    const from = isDay(wanted.from) && wanted.from <= to && daysBetween(wanted.from, to) <= 400 ? wanted.from : addDays(to, -34);
    return buildState(await deps.rpc("halsa_load", { p_day: day, p_from: from, p_to: to }) as RawRows, day, from, to);
  }

  async function issue(scope: "app" | "apple", label: unknown) {
    const key = newKey();
    await deps.rpc("halsa_add_key", { p_hash: await hashKey(key), p_scope: scope, p_label: typeof label === "string" ? label.slice(0, 80) : "" });
    return key;
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return json({ error: "Metoden stöds inte." }, 405);
    const token = /^Bearer\s+(\S.*)$/i.exec(request.headers.get("Authorization") ?? "")?.[1]?.trim() ?? "";
    if (!token) return json({ error: "Logga in för att fortsätta." }, 401);
    try {
      const hash = token.startsWith("hk_") ? await hashKey(token) : "";
      const scope = hash ? await deps.rpc("halsa_auth", { p_hash: hash }) : null;
      if (hash && scope !== "app" && scope !== "apple") return json({ error: "Nyckeln gäller inte längre. Logga in igen." }, 401);
      // Nothing is read from a caller who has neither a key nor the password.
      if (!hash && !await deps.isAdmin(token)) return json({ error: "Lösenordet stämmer inte." }, 401);

      const raw = await request.text();
      if (raw.length > (scope === "apple" ? LIMITS.apple : LIMITS.app)) return json({ error: "Det var för mycket på en gång. Skicka en kortare period eller en mindre bild." }, 413);
      let body: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(raw || "{}");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
        body = parsed as Record<string, unknown>;
      } catch { return json({ error: "Innehållet gick inte att läsa." }, 400); }
      const now = deps.now(), clock = swedishNow(now);

      // The Apple key can deliver measurements and nothing else.
      if (scope === "apple") {
        const { days, entries } = readApple(body, now);
        if (!days.length && !entries.length) return json({ ok: true, days: 0, entries: 0, note: "Inga värden att spara i leveransen." });
        return json({ ok: true, ...await deps.rpc("halsa_import", { p_days: days, p_entries: entries }) as object });
      }

      if (!scope) {
        if (body.action !== "login") return json({ error: "Logga in för att fortsätta." }, 401);
        return json({ key: await issue("app", body.label), state: await load(body.view, clock.day) });
      }

      switch (body.action) {
        case "load": return json(await load(body.view, clock.day));
        case "save": {
          if (!Array.isArray(body.entries) || !body.entries.length || body.entries.length > 20) throw new InputError("Inget att spara.");
          await deps.rpc("halsa_save", { p_entries: body.entries.map(cleanEntry) });
          return json(await load(body.view, clock.day));
        }
        case "remove": {
          if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) throw new InputError("Raden saknar giltigt id.");
          await deps.rpc("halsa_remove", { p_id: body.id, p_removed: body.restore !== true });
          return json(await load(body.view, clock.day));
        }
        case "steps": {
          const steps = Number(body.steps);
          if (!isDay(body.day) || !Number.isInteger(steps) || steps < 0 || steps > 200000) throw new InputError("Ange antal steg.");
          await deps.rpc("halsa_set_steps", { p_day: body.day, p_steps: steps });
          return json(await load(body.view, clock.day));
        }
        case "profile":
          await deps.rpc("halsa_set_profile", { p_body: cleanProfile(body.profile, clock.day) });
          return json(await load(body.view, clock.day));
        case "ask": {
          const text = typeof body.text === "string" ? body.text.trim().slice(0, 1500) : "";
          const image = typeof body.image === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.image) ? body.image : undefined;
          if (!text && !image) throw new InputError("Skriv något eller ta en bild.");
          if (!await deps.rpc("halsa_claim_ai", { p_day: clock.day, p_limit: ASKS_PER_DAY })) throw new AskError("Du har nått dagens gräns för AI-uträkningar. Lägg in raden för hand.", 429);
          return json(await deps.ask({
            text, image, day: isDay(body.day) ? body.day : clock.day, time: isTime(body.time) ? body.time : clock.time,
            weight: typeof body.weight === "number" && body.weight > 0 && body.weight < 400 ? body.weight : null,
          }));
        }
        case "apple-key": return json({ key: await issue("apple", "Apple Hälsa") });
        case "apple-off":
          await deps.rpc("halsa_drop_keys", { p_hash: hash, p_which: "apple" });
          return json(await load(body.view, clock.day));
        case "logout":
          await deps.rpc("halsa_drop_keys", { p_hash: hash, p_which: body.others === true ? "others" : "this" });
          return json({ ok: true });
        case "export": return json(await deps.rpc("halsa_export"));
        default: throw new InputError("Okänd åtgärd.");
      }
    } catch (error) {
      if (error instanceof InputError) return json({ error: error.message }, 400);
      if (error instanceof AskError) return json({ error: error.message }, error.status);
      // The message may hold health data. Log only its kind.
      console.error("[halsa]", error instanceof Error ? error.name : "unknown");
      return json({ error: "Servern kunde inte svara. Försök igen." }, 500);
    }
  };
}
