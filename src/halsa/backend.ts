// The app's only way to the outside world.
import type { AskInput, AskResult } from "../../supabase/functions/halsa/ai.ts";
import type { CoachAnswer, Told } from "../../supabase/functions/halsa/coach.ts";
import type { Entry, Profile, State } from "../../supabase/functions/halsa/model.ts";
import type { Proposal, YearPlan } from "../../supabase/functions/halsa/year.ts";
import { getFunctionUrl } from "../lib/functionUrl";
import { forget, recall, remember } from "./storage";

export interface View { day: string; from: string; to: string }
/** One round of the interview behind the year plan. */
export type CoachRound = { year: number; told: Told } & ({ step: "questions" | "plan" } | { step: "change"; plan: Proposal; wish: string });
export interface Backend {
  /** False where the app runs without an account of its own or without a link to Apple Health. */
  features: { account: boolean; apple: boolean };
  /** Values to start the first form with, where they are already known. */
  known?: Partial<Pick<Profile, "startWeight" | "goalWeight">>;
  signedIn(): boolean;
  login(password: string, view: View): Promise<State>;
  /** With a one-time link the device is signed in as well. */
  setPassword(password: string, view: View, link?: string): Promise<State>;
  load(view: View): Promise<State>;
  save(entries: Entry[], view: View): Promise<State>;
  remove(id: string, restore: boolean, view: View): Promise<State>;
  steps(day: string, steps: number, view: View): Promise<State>;
  profile(profile: Profile, view: View): Promise<State>;
  ask(input: AskInput, signal?: AbortSignal): Promise<AskResult>;
  year(year: number, plan: YearPlan | null, view: View): Promise<State>;
  coach(round: CoachRound, signal?: AbortSignal): Promise<CoachAnswer>;
  appleKey(): Promise<string>;
  appleOff(view: View): Promise<State>;
  logout(others: boolean): Promise<void>;
  export(): Promise<unknown>;
}

/** Status 0 means that the request never got an answer. */
export class BackendError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

export const endpoint = () => import.meta.env.VITE_HALSA_URL || getFunctionUrl("halsa");

async function post(token: string, body: unknown, signal?: AbortSignal, wait = 20_000) {
  const timeout = AbortSignal.timeout(wait);
  const abort = new AbortController();
  for (const source of [timeout, signal]) source?.addEventListener("abort", () => abort.abort(), { once: true });
  let response: Response;
  try {
    response = await fetch(endpoint(), {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: abort.signal,
    });
  } catch {
    throw new BackendError(timeout.aborted ? "Servern svarade inte i tid. Försök igen." : "Ingen kontakt med servern.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new BackendError(data?.error ?? "Servern kunde inte svara. Försök igen.", response.ok ? 502 : response.status);
  return data;
}

export function serverBackend(): Backend {
  let key = recall<string>("key") ?? "";
  const drop = () => { key = ""; forget("key"); };
  const send = async (body: Record<string, unknown>, signal?: AbortSignal, wait?: number) => {
    const current = key;
    try { return await post(current, body, signal, wait); }
    catch (error) {
      if (current === key && error instanceof BackendError && error.status === 401) drop();
      throw error;
    }
  };
  const label = /iPhone|iPad|Android|Mac|Windows/.exec(navigator.userAgent)?.[0] ?? "";
  const enter = (answer: { key?: string; state: State }) => {
    if (answer.key) { key = answer.key; remember("key", key); }
    return answer.state;
  };
  return {
    features: { account: true, apple: true },
    signedIn: () => !!key,
    async login(password, view) {
      return enter(await post(encodeURIComponent(password), { action: "login", label, view }));
    },
    setPassword: async (password, view, link) => enter(await post(link ?? key, { action: "password", password, label, view })),
    load: view => send({ action: "load", view }),
    save: (entries, view) => send({ action: "save", entries, view }),
    remove: (id, restore, view) => send({ action: "remove", id, restore, view }),
    steps: (day, steps, view) => send({ action: "steps", day, steps, view }),
    profile: (profile, view) => send({ action: "profile", profile, view }),
    ask: (input, signal) => send({ action: "ask", ...input }, signal, 90_000),
    year: (year, plan, view) => send({ action: "year", year, plan, view }),
    coach: (round, signal) => send({ action: "coach", ...round }, signal, 90_000),
    appleKey: async () => (await send({ action: "apple-key" })).key,
    appleOff: view => send({ action: "apple-off", view }),
    export: () => send({ action: "export" }),
    async logout(others) {
      if (others) { await send({ action: "logout", others }); return; }
      // Signing out must work without a connection too.
      const pending = send({ action: "logout" }).catch(() => {});
      drop();
      await pending;
    },
  };
}
