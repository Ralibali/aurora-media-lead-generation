import type { State } from "../../supabase/functions/halsa/model.ts";

// Neither an open connection, a planned sleep nor a manual log is a receipt from the watch.
export function appleSleep(state: State) {
  return state.entries.find(e => e.day === state.day && e.kind === "sleep" &&
    e.source === "apple" && Number.isFinite(e.body.minutes) && (e.body.minutes ?? 0) > 0)?.body;
}

export function sleepPending(state: State, today: string) {
  return state.apple.connected && state.day === today && !appleSleep(state);
}
