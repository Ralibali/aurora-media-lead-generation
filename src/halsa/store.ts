// Holds what the app shows. A change is visible at once and waits in a queue until the server has it,
// so a meal logged without coverage is never lost.
import { useSyncExternalStore } from "react";
import { addDays, dayTotals, type Entry, type Profile, type State } from "../../supabase/functions/halsa/model.ts";
import { BackendError, type Backend, type View } from "./backend";
import { forget, recall, remember } from "./storage";
import { dayOf } from "./time";

export type Change =
  | { type: "save"; entries: Entry[] }
  | { type: "remove"; entry: Entry; restore: boolean }
  | { type: "steps"; day: string; steps: number }
  | { type: "profile"; profile: Profile };

export interface Snapshot {
  state: State | null;
  view: View;
  today: string;
  signedIn: boolean;
  loading: boolean;
  /** Changes that the server has not confirmed. */
  waiting: number;
  offline: boolean;
  message: { text: string; undo?: () => void; id: number } | null;
}

/** The server's latest answer with the queued changes laid on top. */
export function applyChanges(state: State, changes: Change[]): State {
  let { entries, dayRow, profile, weights } = state;
  const put = (entry: Entry) => {
    entries = entries.filter(row => row.id !== entry.id);
    if (entry.day === state.day) entries = [...entries, entry];
    if (entry.kind === "weight" && entry.body.kg) {
      weights = [...weights.filter(point => point.day !== entry.day), { day: entry.day, kg: entry.body.kg }].sort((a, b) => a.day.localeCompare(b.day));
    }
  };
  for (const change of changes) {
    if (change.type === "save") change.entries.forEach(put);
    else if (change.type === "remove") {
      if (change.restore) put(change.entry);
      else {
        entries = entries.filter(row => row.id !== change.entry.id);
        if (change.entry.kind === "weight" && !entries.some(row => row.kind === "weight" && row.day === change.entry.day)) {
          weights = weights.filter(point => point.day !== change.entry.day);
        }
      }
    } else if (change.type === "steps") { if (change.day === state.day) dayRow = { ...dayRow, day: change.day, steps: change.steps }; }
    else profile = change.profile;
  }
  entries = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  const total = dayTotals(state.day, entries, dayRow);
  return { ...state, entries, dayRow, profile, weights, totals: state.totals.map(day => day.day === state.day ? total : day) };
}

const RANGE = 34;
const viewFor = (day: string, today: string, range = RANGE): View => ({ day, from: addDays(today, -range), to: today });

export class Store {
  private listeners = new Set<() => void>();
  private server: State | null = null;
  private seen = new Map<string, State>();
  private queue: Change[];
  private sending = false;
  private shown: View | null = null;
  private timer = 0;
  private serial = 0;
  private snapshot: Snapshot;
  readonly backend: Backend;

  constructor(backend: Backend) {
    this.backend = backend;
    this.queue = recall<Change[]>("queue") ?? [];
    const today = dayOf(), cached = recall<State>("state");
    if (cached?.day === today) this.server = cached;
    this.snapshot = {
      state: this.server && applyChanges(this.server, this.queue), view: viewFor(today, today), today,
      signedIn: backend.signedIn(), loading: false, waiting: this.queue.length, offline: false, message: null,
    };
  }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  get = () => this.snapshot;
  private set(change: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...change, waiting: this.queue.length };
    this.listeners.forEach(listener => listener());
  }
  private show(change: Partial<Snapshot> = {}) { this.set({ state: this.server && applyChanges(this.server, this.queue), ...change }); }

  /** Start listening for coverage and for a new day. Returns the clean-up. */
  start() {
    const wake = () => {
      if (document.visibilityState !== "visible" || !this.snapshot.signedIn) return;
      const today = dayOf();
      if (today !== this.snapshot.today) { const { day } = this.snapshot.view; this.set({ today }); void this.open(day === addDays(today, -1) ? today : day); }
      else void this.refresh();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    if (this.snapshot.signedIn) void this.refresh();
    return () => { window.removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake); clearTimeout(this.timer); };
  }

  async login(password: string) {
    const state = await this.backend.login(password, this.snapshot.view);
    this.set({ signedIn: true });
    this.accept(state, this.snapshot.view);
  }
  async setPassword(password: string, link?: string) {
    const { view } = this.snapshot;
    const state = await this.backend.setPassword(password, view, link);
    this.set({ signedIn: true });
    this.accept(state, view);
    this.say("Lösenordet är sparat");
  }
  async logout() {
    await this.backend.logout(false);
    this.queue = []; this.server = null; this.seen.clear();
    forget("queue", "state");
    this.set({ signedIn: false, state: null });
  }

  /** Show another day, or a longer range for the charts. */
  async open(day: string, range?: number) {
    const { today } = this.snapshot, view = viewFor(day, today, range);
    const known = this.seen.get(day);
    if (known && !range) this.server = known;
    this.show({ view });
    await this.refresh();
  }
  async refresh() {
    if (this.queue.length) return this.flush();
    const { view } = this.snapshot;
    this.set({ loading: true });
    try { this.accept(await this.backend.load(view), view); this.set({ offline: false }); }
    catch (error) { this.fail(error); }
    finally { if (view === this.snapshot.view) this.set({ loading: false }); }
  }

  private accept(state: State, view: View) {
    if (view !== this.snapshot.view) return;
    this.server = state;
    this.shown = view;
    this.seen.set(state.day, state);
    if (state.day === this.snapshot.today) remember("state", state);
    this.show();
  }

  change(change: Change, text?: string, undo?: () => void) {
    this.queue = [...this.queue, change];
    remember("queue", this.queue);
    this.show(text ? { message: { text, undo, id: ++this.serial } } : {});
    void this.flush();
  }
  save(entries: Entry[], text = "Sparat") {
    this.change({ type: "save", entries }, text, () => entries.forEach(entry => this.change({ type: "remove", entry, restore: false })));
  }
  remove(entry: Entry) {
    this.change({ type: "remove", entry, restore: false }, "Borttaget", () => this.change({ type: "remove", entry, restore: true }));
  }

  private send(change: Change, view: View): Promise<State> {
    if (change.type === "save") return this.backend.save(change.entries, view);
    if (change.type === "remove") return this.backend.remove(change.entry.id, change.restore, view);
    if (change.type === "steps") return this.backend.steps(change.day, change.steps, view);
    return this.backend.profile(change.profile, view);
  }

  private async flush() {
    if (this.sending || !this.snapshot.signedIn) return;
    this.sending = true;
    clearTimeout(this.timer);
    try {
      while (this.queue.length) {
        const { view } = this.snapshot;
        try {
          const state = await this.send(this.queue[0], view);
          this.queue = this.queue.slice(1);
          this.accept(state, view);
          this.set({ offline: false });
        } catch (error) {
          const status = error instanceof BackendError ? error.status : 0;
          if (status === 0 || status === 401 || status === 429 || status >= 500) {
            this.fail(error);
            if (this.snapshot.signedIn) this.timer = window.setTimeout(() => void this.flush(), 15_000);
            return;
          }
          // The server will never take this one. Drop it and say why.
          this.queue = this.queue.slice(1);
          this.show({ message: { text: (error as Error).message, id: ++this.serial } });
        } finally { remember("queue", this.queue); }
      }
    } finally { this.sending = false; }
    // The owner moved to another day while the last change was on its way.
    if (this.shown !== this.snapshot.view) void this.refresh();
  }

  private fail(error: unknown) {
    if (error instanceof BackendError && error.status === 401) this.set({ signedIn: false });
    else this.set({ offline: true });
  }

  say(text: string) { this.set({ message: { text, id: ++this.serial } }); }
  hush() { this.set({ message: null }); }
}

export const useStore = (store: Store) => useSyncExternalStore(store.subscribe, store.get);
