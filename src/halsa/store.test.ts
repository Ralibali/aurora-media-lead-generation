import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildState, type Entry, type State } from "../../supabase/functions/halsa/model.ts";
import { BackendError, type Backend, type View } from "./backend";
import { applyChanges, Store } from "./store";
import { cleanYear } from "../../supabase/functions/halsa/year.ts";
import { dayOf } from "./time";
import { tickEntry } from "./yearLocal";

const day = dayOf();
const drink = (id: string, ml: number): Entry => ({ id, day, at: `${day}T08:00:00.000Z`, kind: "drink", source: "manual", body: { title: "Vatten", ml, kcal: 0 } });

/** A server in a variable. Set fail to answer with an error. */
function fakeServer() {
  const rows = new Map<string, Entry>();
  const server = { rows, fail: null as BackendError | null, calls: 0 };
  const answer = async (view: View): Promise<State> => {
    server.calls++;
    await Promise.resolve();
    if (server.fail) throw server.fail;
    return buildState({ profile: null, entries: [...rows.values()], days: [], weights: [], apple: { connected: false, last: null }, hasPassword: true }, view.day, view.from, view.to);
  };
  const backend = {
    features: { account: true, apple: true }, signedIn: () => true, load: answer,
    save: (entries: Entry[], view: View) => { if (!server.fail) entries.forEach(entry => rows.set(entry.id, entry)); return answer(view); },
    remove: (id: string, _restore: boolean, view: View) => { if (!server.fail) rows.delete(id); return answer(view); },
  } as unknown as Backend;
  return { server, backend };
}
const settle = () => vi.advanceTimersByTimeAsync(0);
const fluid = (store: Store) => store.get().state!.totals.at(-1)!.fluid;

beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }); localStorage.clear(); });
afterEach(() => vi.useRealTimers());

describe("queue", () => {
  it("shows a change at once and sends it", async () => {
    const { server, backend } = fakeServer(), store = new Store(backend), stop = store.start();
    await settle();
    store.save([drink("a", 500)]);
    expect(fluid(store)).toBe(500);
    expect(store.get().waiting).toBe(1);
    await settle();
    expect([store.get().waiting, server.rows.size, fluid(store)]).toEqual([0, 1, 500]);
    stop();
  });

  it("keeps changes through a lost connection and a restart, in order", async () => {
    const { server, backend } = fakeServer(), store = new Store(backend), stop = store.start();
    await settle();
    server.fail = new BackendError("nere", 0);
    store.save([drink("a", 500)]);
    store.save([drink("b", 200)]);
    store.remove(drink("a", 500));
    await settle();
    expect(store.get()).toMatchObject({ offline: true, waiting: 3 });
    stop();
    const later = new Store(backend), stopLater = later.start();
    expect([later.get().waiting, fluid(later)]).toEqual([3, 200]);
    server.fail = null;
    await vi.advanceTimersByTimeAsync(15_000);
    expect(later.get()).toMatchObject({ offline: false, waiting: 0 });
    expect([...server.rows.keys()]).toEqual(["b"]);
    stopLater();
  });

  it("drops a change the server refuses and says why", async () => {
    const { server, backend } = fakeServer(), store = new Store(backend), stop = store.start();
    await settle();
    server.fail = new BackendError("Ange vikten i kilo.", 400);
    store.save([drink("a", 500)]);
    await settle();
    expect(store.get()).toMatchObject({ waiting: 0, message: { text: "Ange vikten i kilo." } });
    expect(fluid(store)).toBe(0);
    stop();
  });

  it("asks for a new sign-in when the key is gone, without losing the queue", async () => {
    const { server, backend } = fakeServer(), store = new Store(backend), stop = store.start();
    await settle();
    localStorage.setItem("halsa.year-2027", "1");
    server.fail = new BackendError("Logga in igen.", 401);
    store.save([drink("a", 500)]);
    await settle();
    expect(store.get()).toMatchObject({ signedIn: false, waiting: 1 });
    expect(localStorage.getItem("halsa.year-2027")).toBeNull();
    stop();
  });
});

it("moves to another day while a change is on its way", async () => {
  const { server, backend } = fakeServer(), store = new Store(backend), stop = store.start();
  await settle();
  store.save([drink("a", 500)]);
  void store.open("2026-01-05");
  await settle();
  expect(store.get().state!.day).toBe("2026-01-05");
  expect(store.get().state!.entries).toEqual([]);
  expect(server.rows.size).toBe(1);
  stop();
});

it("lays a new weight and a removed one on top of the server's answer", () => {
  const base = buildState({ profile: null, entries: [], days: [], weights: [{ day: "2026-01-01", kg: 90 }], apple: { connected: false, last: null }, hasPassword: true }, day, day, day);
  const weight: Entry = { id: "w", day, at: `${day}T07:00:00.000Z`, kind: "weight", source: "manual", body: { kg: 89 } };
  const added = applyChanges(base, [{ type: "save", entries: [weight] }]);
  expect(added.weights).toEqual([{ day: "2026-01-01", kg: 90 }, { day, kg: 89 }]);
  expect(applyChanges(added, [{ type: "remove", entry: weight, restore: false }]).weights).toEqual([{ day: "2026-01-01", kg: 90 }]);
});
it("lays the year plan and its ticked steps on top of the server's answer", () => {
  const base = buildState({ profile: null, entries: [], days: [], weights: [], apple: { connected: false, last: null }, hasPassword: true }, day, day, day);
  const plan = cleanYear({ year: 2027, since: day, goals: [{ title: "Läsa mer", tasks: [{ id: "read1", title: "Läs 20 min", times: 3 }] }] });
  const step = (small: boolean) => tickEntry(plan.goals[0].tasks[0], plan.goals[0].id, day, day, small);
  const ticked = applyChanges(base, [{ type: "year", year: 2027, plan }, { type: "save", entries: [step(true)] }, { type: "save", entries: [step(false)] }]);
  expect(ticked).toMatchObject({ year: { goals: [{ title: "Läsa mer" }] }, ticks: [{ day, task: "read1" }] });
  expect(ticked.ticks).toHaveLength(1);
  expect(ticked.ticked).toEqual({ [plan.goals[0].id]: 1 });
  // Food and sleep are untouched by it.
  expect(ticked.totals).toEqual(base.totals);
  const undone = applyChanges(ticked, [{ type: "remove", entry: step(false), restore: false }, { type: "year", year: 2027, plan: null }]);
  expect(undone).toMatchObject({ year: null, ticks: [], ticked: { [plan.goals[0].id]: 0 } });
  expect(applyChanges(undone, [{ type: "remove", entry: step(false), restore: true }]).ticks).toHaveLength(1);
});
it("updates a linked phone in the foreground without polling hidden pages", async () => {
  vi.useRealTimers();
  vi.useFakeTimers();
  const { backend, server } = fakeServer();
  const load = backend.load;
  backend.load = async view => ({ ...await load(view), apple: { connected: true, last: null } });
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const store = new Store(backend), stop = store.start();
  try {
    await settle();
    expect(server.calls).toBe(1);
    await vi.advanceTimersByTimeAsync(119_999);
    expect(server.calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(server.calls).toBe(2);
    visibility.mockReturnValue("hidden");
    await vi.advanceTimersByTimeAsync(180_000);
    expect(server.calls).toBe(2);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(server.calls).toBe(3);
  } finally { visibility.mockRestore(); stop(); }
});

it("picks up a delayed sleep automatically after unlock and stops extra checks when it arrives", async () => {
  vi.useRealTimers();
  vi.useFakeTimers();
  const { backend, server } = fakeServer();
  const original = backend.load;
  backend.load = async view => ({ ...await original(view), apple: { connected: true, last: new Date().toISOString() } });
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const store = new Store(backend), stop = store.start();
  try {
    await settle();
    const sleep: Entry = { id: "apple", at: new Date().toISOString(), day, source: "apple", kind: "sleep", body: { minutes: 420, to: "06:10" } };
    expect(server.calls).toBe(1);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(31_000);
    expect(server.calls).toBe(1);
    server.rows.set("own", { ...sleep, source: "manual", id: "own" });
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(server.calls).toBe(2);
    server.rows.set("apple", sleep);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(store.get().state!.entries.some(e => e.source === "apple")).toBe(true);
    expect(store.get().state!.totals.at(-1)?.sleep).toBe(420);
    await vi.advanceTimersByTimeAsync(23_000);
    expect(server.calls).toBe(3);
  } finally { visibility.mockRestore(); stop(); }
});

it("changes to today's date on returning after midnight", async () => {
  vi.useRealTimers();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-08T23:59:49"));
  const { backend } = fakeServer(), store = new Store(backend), stop = store.start();
  await settle();
  vi.setSystemTime(new Date("2027-01-09T08:13:00"));
  window.dispatchEvent(new Event("pageshow"));
  await settle();
  expect(store.get()).toMatchObject({ today: "2027-01-09", state: { day: "2027-01-09" }, view: { day: "2027-01-09" } });
  stop();
});

it("ignores an older phone refresh that finishes after a save", async () => {
  const { backend } = fakeServer(), store = new Store(backend), stop = store.start();
  await settle();
  const earlier = store.get().state!;
  let release!: () => void;
  backend.load = () => new Promise(resolve => { release = () => resolve(earlier); });
  const slow = store.refresh();
  store.save([drink("first", 200)]);
  await settle();
  release(); await slow;
  expect(fluid(store)).toBe(200);
  expect(store.get().loading).toBe(false);
  stop();
});

it("keeps local edits while offline and forgets personal data and cached reads on logout", async () => {
  const { backend, server } = fakeServer(), store = new Store(backend), stop = store.start();
  backend.logout = vi.fn().mockResolvedValue(undefined);
  await settle();
  server.fail = new BackendError("Offline", 0);
  store.save([drink("pending", 200)]);
  await settle();
  await store.logout();
  expect(store.get()).toMatchObject({ signedIn: true, waiting: 1 });
  expect(backend.logout).not.toHaveBeenCalled();
  server.fail = null;
  await store.refresh();
  for (const name of ["meals", "portions", "routine", "roster", "companion", "quiet-day", "rhythm", "draft", "year-2027"]) localStorage.setItem("halsa." + name, "1");
  const earlier = store.get().state!;
  let release!: () => void;
  backend.load = () => new Promise(resolve => { release = () => resolve(earlier); });
  const slow = store.refresh();
  await store.logout();
  release(); await slow;
  expect(store.get()).toMatchObject({ state: null, signedIn: false, waiting: 0 });
  for (const name of ["state", "queue", "meals", "portions", "routine", "roster", "companion", "quiet-day", "rhythm", "draft", "year-2027"]) expect(localStorage.getItem("halsa." + name)).toBeNull();
  stop();
});
