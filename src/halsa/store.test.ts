import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildState, type Entry, type State } from "../../supabase/functions/halsa/model.ts";
import { BackendError, type Backend, type View } from "./backend";
import { applyChanges, Store } from "./store";
import { dayOf } from "./time";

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
    server.fail = new BackendError("Logga in igen.", 401);
    store.save([drink("a", 500)]);
    await settle();
    expect(store.get()).toMatchObject({ signedIn: false, waiting: 1 });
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
