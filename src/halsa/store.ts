// Holds what the app shows. A change is visible at once and waits in a queue until the server has it,
// so a meal logged without coverage is never lost.
import { useSyncExternalStore } from "react";
import { addDays, dayTotals, ticksOf, type Entry, type Profile, type State } from "../../supabase/functions/halsa/model.ts";
import type { YearPlan } from "../../supabase/functions/halsa/year.ts";
import { BackendError, type Backend, type View } from "./backend";
import { forget, recall, remember } from "./storage";
import { dayOf } from "./time";
import { sleepPending } from "./sleepImport";

export type Change =
  | { type: "save"; entries: Entry[] }
  | { type: "remove"; entry: Entry; restore: boolean }
  | { type: "steps"; day: string; steps: number }
  | { type: "profile"; profile: Profile }
  /** Null removes the plan for that year. */
  | { type: "year"; year: number; plan: YearPlan | null };

export interface Snapshot {
  state: State | null;
  view: View;
  today: string;
  now: number;
  signedIn: boolean;
  loading: boolean;
  /** Changes that the server has not confirmed. */
  waiting: number;
  offline: boolean;
  message: { text: string; undo?: () => void; id: number } | null;
}

/** The server's latest answer with the queued changes laid on top. */
export function applyChanges(state: State, changes: Change[]): State {
  let { entries, dayRow, profile, weights, year, ticks = [], ticked = {} } = state;
  const count = ({ goal }: Entry["body"], n: number) => { if (goal && n) ticked = { ...ticked, [goal]: (ticked[goal] ?? 0) + n }; };
  const untick = ({ kind, day, body }: Entry) => {
    if (kind !== "task") return;
    const left = ticks.filter(tick => tick.day !== day || tick.task !== body.task);
    count(body, left.length - ticks.length);
    ticks = left;
  };
  const put = (entry: Entry) => {
    untick(entry);
    ticks = [...ticks, ...ticksOf([entry])];
    if (entry.kind === "task") count(entry.body, 1);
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
        untick(change.entry);
        entries = entries.filter(row => row.id !== change.entry.id);
        if (change.entry.kind === "weight" && !entries.some(row => row.kind === "weight" && row.day === change.entry.day)) {
          weights = weights.filter(point => point.day !== change.entry.day);
        }
      }
    } else if (change.type === "steps") { if (change.day === state.day) dayRow = { ...dayRow, day: change.day, steps: change.steps }; }
    else if (change.type === "year") year = change.plan;
    else profile = change.profile;
  }
  entries = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  const total = dayTotals(state.day, entries, dayRow);
  return { ...state, entries, dayRow, profile, weights, year, ticks, ticked, totals: state.totals.map(day => day.day === state.day ? total : day) };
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
  private read = 0;
  private session = 0;
  private snapshot: Snapshot;
  readonly backend: Backend;

  constructor(backend: Backend) {
    this.backend = backend;
    this.queue = recall<Change[]>("queue") ?? [];
    const today = dayOf(), cached = recall<State>("state");
    if (cached?.day === today) this.server = cached;
    this.snapshot = {
      state: this.server && applyChanges(this.server, this.queue), view: viewFor(today, today), today,
      signedIn: backend.signedIn(), now: Date.now(), loading: false, waiting: this.queue.length, offline: false, message: null,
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
    let lastPoll = Date.now();
    const wake = (manual = true) => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now(), today = dayOf(), { view, today: yesterday, signedIn, state, loading } = this.snapshot;
      this.set({ now });
      if (today !== yesterday) {
        this.set({ today });
        const day = view.day === yesterday ? today : view.day;
        if (signedIn) void this.open(day);
        else this.set({ view: viewFor(day, today) });
      } else if (signedIn && (manual || (state?.apple.connected && !loading && now - lastPoll >= 120_000))) {
        lastPoll = now;
        void this.refresh();
      }
    };
    // Health Auto Export can still be uploading when the phone is unlocked. Look
    // again briefly, then return to the ordinary poll. Never write a sleep estimate.
    let checks: number[] = [];
    const cancelChecks = () => { checks.forEach(id => window.clearTimeout(id)); checks = []; };
    const afterUnlock = () => {
      cancelChecks();
      if (document.visibilityState !== "visible") return;
      const session = this.session;
      checks = [8_000, 30_000].map(delay => window.setTimeout(() => {
        const { state, today, view, signedIn, offline, loading, waiting } = this.snapshot;
        if (session !== this.session || !signedIn || !state || offline || view.day !== today ||
          document.visibilityState !== "visible" || !state.apple.last || !sleepPending(state, today)) return;
        if (!loading && !waiting) void this.refresh();
      }, delay));
    };
    const resume = () => { wake(); afterUnlock(); };
    const timer = window.setInterval(() => wake(false), 60_000);
    window.addEventListener("online", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    if (this.snapshot.signedIn) { void this.refresh(); afterUnlock(); }
    return () => {
      window.removeEventListener("online", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
      cancelChecks(); window.clearInterval(timer); clearTimeout(this.timer);
    };
  }

  async login(password: string) {
    const state = await this.backend.login(password, this.snapshot.view);
    this.set({ signedIn: true, now: Date.now() });
    this.accept(state, this.snapshot.view);
    if (this.queue.length) void this.flush();
  }
  async setPassword(password: string, link?: string) {
    const { view } = this.snapshot;
    const state = await this.backend.setPassword(password, view, link);
    this.set({ signedIn: true });
    this.accept(state, view);
    this.say("Lösenordet är sparat");
  }
  async logout() {
    if (this.queue.length) { this.say("Vänta tills dina ändringar har skickats innan du loggar ut."); return; }
    this.session++; this.read++;
    clearTimeout(this.timer);
    const pending = this.backend.logout(false);
    this.queue = []; this.server = null; this.seen.clear();
    forget("queue", "state", "draft", "portions", "meals", "routine", "roster", "companion", "quiet-day", "rhythm", "apple-seen", "signals-seen", "bed", "year-2027", "skips", "year-later", "interview");
    this.set({ signedIn: false, state: null, message: null, loading: false });
    await pending;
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
    if (!this.snapshot.signedIn) return;
    if (this.queue.length) return this.flush();
    const { view } = this.snapshot, id = ++this.read;
    this.set({ loading: true });
    try {
      const state = await this.backend.load(view);
      if (id !== this.read || view !== this.snapshot.view) return;
      this.accept(state, view);
      this.set({ offline: false, now: Date.now() });
    } catch (error) { if (id === this.read) this.fail(error); }
    finally { if (id === this.read) this.set({ loading: false }); }
  }

  /** Fetches because the owner asked for it. True when the server answered. */
  async fetchNow() {
    await this.refresh();
    return this.snapshot.signedIn && !this.snapshot.offline;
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
    this.read++;
    this.queue = [...this.queue, change];
    remember("queue", this.queue);
    this.show(text ? { loading: false, message: { text, undo, id: ++this.serial } } : { loading: false });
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
    if (change.type === "year") return this.backend.year(change.year, change.plan, view);
    return this.backend.profile(change.profile, view);
  }

  private async flush() {
    if (this.sending || !this.snapshot.signedIn) return;
    this.sending = true;
    const session = this.session;
    clearTimeout(this.timer);
    try {
      while (this.queue.length) {
        const { view } = this.snapshot;
        try {
          const state = await this.send(this.queue[0], view);
          if (session !== this.session) return;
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
    if (error instanceof BackendError && error.status === 401) {
      this.server = null; this.seen.clear(); forget("state", "roster", "companion", "quiet-day", "rhythm", "apple-seen", "signals-seen", "bed", "year-2027", "skips", "year-later", "interview");
      this.set({ signedIn: false, state: null, loading: false, message: null });
    }
    else this.set({ offline: true });
  }

  say(text: string) { this.set({ message: { text, id: ++this.serial } }); }
  hush() { this.set({ message: null }); }
}

export const useStore = (store: Store) => useSyncExternalStore(store.subscribe, store.get);
