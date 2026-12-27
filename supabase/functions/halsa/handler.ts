// Hälsa: one endpoint for the phone app and for Apple Health. Every request needs a key in the
// Authorization header. A password is accepted for one thing only: to give a device its own key.
import { AskError, type AskInput, type AskResult } from "./ai.ts";
import { readApple, swedishNow } from "./apple.ts";
import { cleanTold, type CoachAnswer, type CoachInput } from "./coach.ts";
import { addDays, buildState, cleanEntry, cleanProfile, daysBetween, InputError, isDay, isTime, record, type RawRows } from "./model.ts";
import { hex, opens, sealPassword } from "./password.ts";
import { cleanProposal, cleanYear, yearOf } from "./year.ts";

export interface Deps {
  rpc(name: string, args?: Record<string, unknown>): Promise<unknown>;
  isAdmin(token: string): Promise<boolean>;
  ask(input: AskInput): Promise<AskResult>;
  /** The interview behind the year plan. */
  coach(input: CoachInput): Promise<CoachAnswer>;
  now(): Date;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  // Lets a release check verify the edge deployment without credentials or diary data.
  "X-Halsa-Version": "year-1",
};
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: cors });

const LIMITS = { app: 3_000_000, apple: 8_000_000 };
/** Far above a normal day of logging. */
const ASKS_PER_DAY = 80;
/** Wrong passwords in a quarter of an hour. */
const TRIES = 5;

export const hashKey = async (key: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))));
const newKey = () => `hk_${hex(crypto.getRandomValues(new Uint8Array(32)))}`;

export function createHandler(deps: Deps) {
  async function load(view: unknown, today: string) {
    const wanted = (view && typeof view === "object" ? view : {}) as Record<string, unknown>;
    const day = isDay(wanted.day) ? wanted.day : today;
    const to = isDay(wanted.to) ? wanted.to : today;
    const from = isDay(wanted.from) && wanted.from <= to && daysBetween(wanted.from, to) <= 400 ? wanted.from : addDays(to, -34);
    const [rows, kept] = await Promise.all([
      deps.rpc("halsa_load", { p_day: day, p_from: from, p_to: to }) as Promise<RawRows>,
      deps.rpc("halsa_get_year"),
    ]);
    const { plan, trained, ticked } = record(kept);
    let year = null;
    // A plan that cannot be read must never keep the rest of the log from opening.
    try { year = plan ? cleanYear(plan) : null; } catch { console.error("[halsa] year plan is unreadable"); }
    return buildState({ ...rows, year, trained: Number(trained) || 0, ticked: record(ticked) as Record<string, number> }, day, from, to);
  }

  /** Shared by the log and the interview, so that a fault can never run up a bill. */
  async function claimAI(day: string, hint: string) {
    if (!await deps.rpc("halsa_claim_ai", { p_day: day, p_limit: ASKS_PER_DAY })) throw new AskError(`Du har nått dagens gräns för AI. ${hint}`, 429);
  }

  async function issue(scope: "app" | "apple", label: unknown) {
    const key = newKey();
    await deps.rpc("halsa_add_key", { p_hash: await hashKey(key), p_scope: scope, p_label: typeof label === "string" ? label.slice(0, 80) : "" });
    return key;
  }

  /** The owner's own password, or the admin password, which always works and can set a new one. */
  async function refusal(sent: string): Promise<Response | null> {
    const wrong = () => json({ error: "Lösenordet stämmer inte." }, 401);
    let password: string;
    // The app escapes the password, because a header cannot carry every letter.
    try { password = decodeURIComponent(sent); } catch { return wrong(); }
    if (await deps.isAdmin(password)) return null;
    const known = await deps.rpc("halsa_try_password", { p_limit: TRIES });
    if (known === "") return json({ error: "För många försök. Vänta en kvart och försök igen." }, 429);
    return typeof known === "string" && await opens(password, known) ? null : wrong();
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return json({ error: "Metoden stöds inte." }, 405);
    const token = /^Bearer\s+(\S.*)$/i.exec(request.headers.get("Authorization") ?? "")?.[1]?.trim() ?? "";
    if (!token) return json({ error: "Logga in för att fortsätta." }, 401);
    try {
      const hash = token.startsWith("hk_") ? await hashKey(token) : "";
      const scope = hash ? await deps.rpc("halsa_auth", { p_hash: hash }) : null;
      if (hash && scope !== "app" && scope !== "apple" && scope !== "link") return json({ error: "Nyckeln gäller inte längre. Logga in igen." }, 401);
      // Nothing is read from a caller who has neither a key nor the password.
      const refused = hash ? null : await refusal(token);
      if (refused) return refused;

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

      if (scope === "link" && body.action !== "password") return json({ error: "Med länken kan du bara välja ett lösenord." }, 403);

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
          await claimAI(clock.day, "Lägg in raden för hand.");
          return json(await deps.ask({
            text, image, day: isDay(body.day) ? body.day : clock.day, time: isTime(body.time) ? body.time : clock.time,
            weight: typeof body.weight === "number" && body.weight > 0 && body.weight < 400 ? body.weight : null,
          }));
        }
        case "year": {
          const plan = body.plan === null ? null : cleanYear(body.plan);
          await deps.rpc("halsa_set_year", { p_year: plan?.year ?? yearOf(body.year), p_body: plan });
          return json(await load(body.view, clock.day));
        }
        case "coach": {
          const told = cleanTold(body.told), year = yearOf(body.year), base = { today: clock.day, year, told };
          if (!told.letter) throw new InputError("Skriv några ord om vad du vill få ut av året.");
          if (body.step === "change") {
            const plan = cleanProposal(body.plan, year, clock.day), wish = typeof body.wish === "string" ? body.wish.trim().slice(0, 500) : "";
            if (!plan || !wish) throw new InputError("Skriv vad du vill ändra.");
            await claimAI(clock.day, "Ändra planen för hand.");
            return json(await deps.coach({ ...base, step: "change", plan, wish }));
          }
          await claimAI(clock.day, "Fortsätt utan AI.");
          return json(await deps.coach({ ...base, step: body.step === "questions" ? "questions" : "plan" }));
        }
        case "password": {
          const password = typeof body.password === "string" ? body.password.trim() : "";
          if (password.length < 6 || password.length > 200) throw new InputError("Välj ett lösenord med minst sex tecken.");
          await deps.rpc("halsa_set_password", { p_hash: await sealPassword(password) });
          // The link is used up now, so the device gets a key of its own.
          return json({ key: scope === "link" ? await issue("app", body.label) : undefined, state: await load(body.view, clock.day) });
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
