// @vitest-environment node
// Runs the real request handler against the real SQL in an in-memory Postgres.
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AskInput } from "../../supabase/functions/halsa/ai.ts";
import type { CoachInput } from "../../supabase/functions/halsa/coach.ts";
import { createHandler, hashKey } from "../../supabase/functions/halsa/handler.ts";
import type { State } from "../../supabase/functions/halsa/model.ts";

const db = new PGlite();
const [migration, repair, more, yearly] = await Promise.all(["20261223_halsa", "20261223_halsa_link", "20261224_halsa_more", "20261227_halsa_year"].map(name => readFile(`halsa/migrations/${name}.sql`, "utf8")));
const NOW = new Date("2026-12-23T09:15:00Z");
const password = "test-admin-password";
const asked: AskInput[] = [];
const coached: CoachInput[] = [];

const handle = createHandler({
  async rpc(name, args = {}) {
    const names = Object.keys(args);
    const values = names.map(key => args[key] !== null && typeof args[key] === "object" ? JSON.stringify(args[key]) : args[key]);
    await db.exec("set role service_role");
    try {
      const { rows } = await db.query<{ r: unknown }>(`select public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(", ")}) as r`, values);
      return rows[0]?.r ?? null;
    } finally { await db.exec("reset role"); }
  },
  isAdmin: async token => token === password,
  ask: async input => { asked.push(input); return { drafts: [{ kind: "food", body: { title: "Gröt", kcal: 300, protein: 10, carbs: 50, fat: 6, fiber: 5 } }], message: "" }; },
  coach: async input => { coached.push(input); return input.step === "questions" ? { questions: [{ question: "Hur långt?", options: ["5 km"] }] } : { plan: { vision: "Jag orkar mer", stages: [], goals: [] } }; },
  now: () => NOW,
});

async function call(key: string, body: unknown) {
  const response = await handle(new Request("https://example.test/halsa", {
    method: "POST", headers: key ? { Authorization: `Bearer ${key}` } : {}, body: typeof body === "string" ? body : JSON.stringify(body),
  }));
  return { status: response.status, data: await response.json() };
}
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, kind: string, body: object, day = "2026-12-23", time = "08:00") =>
  ({ id: id(n), day, at: `${day}T${time}:00+01:00`, kind, source: "manual", body });
const profile = { startWeight: 90, goalWeight: 84, goalDate: "2027-06-01", height: 180, birthYear: 1985, sex: "man", activity: 2 };
let app = "", apple = "";

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  // Lovable owns the transaction: a failure after the script must leave nothing behind.
  await expect(db.exec(`begin;\n${migration}\nselect 1/0;\ncommit;`)).rejects.toThrow(/division by zero/);
  await db.exec("rollback;");
  expect((await db.query<{ t: string | null }>("select to_regclass('public.halsa_entries') as t")).rows[0].t).toBeNull();
  await db.exec(`begin;\n${migration}\ncommit;`);
  await db.exec(`begin;\n${repair}\ncommit;`);
  // The new function is published before the owner has said yes to the new column. It must work without it.
  const early = [{ day: "2026-11-30", steps: 5000, more: { hrv: 48 } }];
  await db.query("select public.halsa_import($1, '[]')", [JSON.stringify(early)]);
  await db.exec(`begin;\n${more}\ncommit;`);
  expect((await db.query("select steps, more from public.halsa_days")).rows).toEqual([{ steps: 5000, more: {} }]);
  await db.exec("delete from public.halsa_days where day = '2026-11-30'");
  // The year plan is added beside a log that is already in use. A failure leaves nothing behind, and no row changes.
  await db.query("select public.halsa_save($1)", [JSON.stringify([row(90, "food", { title: "Soppa", kcal: 300 }, "2026-11-30"), row(91, "mood", { level: 3 }, "2026-11-30")])]);
  const log = () => db.query("select * from public.halsa_entries order by id").then(({ rows }) => rows), before = await log();
  await expect(db.exec(`begin;\n${yearly}\nselect 1/0;\ncommit;`)).rejects.toThrow(/division by zero/);
  await db.exec("rollback;");
  expect((await db.query<{ t: string | null }>("select to_regclass('public.halsa_year') as t")).rows[0].t).toBeNull();
  await db.exec(`begin;\n${yearly}\ncommit;`);
  expect(await log()).toEqual(before);
  await db.exec("delete from public.halsa_entries where day = '2026-11-30'");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterAll(() => db.close());

it("names the rows in every update and delete, which the live database demands", async () => {
  const { rows } = await db.query<{ proname: string; prosrc: string }>("select proname, prosrc from pg_proc where proname like 'halsa%'");
  const statements = rows.flatMap(({ prosrc }) => prosrc.split(";")).filter(statement => /\b(update|delete from)\s+public\./i.test(statement));
  expect(rows).toHaveLength(15);
  expect(statements.length).toBeGreaterThan(6);
  for (const statement of statements) expect(statement).toMatch(/\bwhere\b/i);
});

describe("who gets in", () => {
  it("can identify the deployed feature set without accessing health data", async () => {
    const response = await handle(new Request("https://server.test/halsa", { method: "OPTIONS" }));
    expect(response.status).toBe(204);
    expect(response.headers.get("x-halsa-version")).toBe("year-1");
    expect(await response.text()).toBe("");
  });
  it("keeps the public roles away from every table and function", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      for (const table of ["keys", "login", "profile", "entries", "days", "ai", "year"]) {
        for (const query of [`select * from public.halsa_${table}`, `insert into public.halsa_${table} default values`, `delete from public.halsa_${table} where true`]) {
          await expect(db.query(query)).rejects.toThrow(/permission denied/);
        }
      }
      await expect(db.query("select public.halsa_get_year()")).rejects.toThrow(/permission denied/);
      await expect(db.query("select public.halsa_set_year(2027, null)")).rejects.toThrow(/permission denied/);
      await expect(db.query("select public.halsa_export()")).rejects.toThrow(/permission denied/);
      await expect(db.query("select public.halsa_try_password(1000)")).rejects.toThrow(/permission denied/);
      await expect(db.query("select public.halsa_add_key(repeat('a',64),'app','')")).rejects.toThrow(/permission denied/);
      await db.exec("reset role");
    }
  });

  it("needs the admin password once and stores only a hash of the phone's key", async () => {
    expect((await call("", { action: "load" })).status).toBe(401);
    expect((await call("wrong", { action: "login" })).status).toBe(401);
    expect((await call(password, { action: "load" })).status).toBe(401);
    expect((await call("hk_" + "0".repeat(64), { action: "load" })).status).toBe(401);
    const { status, data } = await call(password, { action: "login", label: "iPhone" });
    expect(status).toBe(200);
    app = data.key;
    expect(app).toMatch(/^hk_[0-9a-f]{64}$/);
    expect(data.state.profile).toBeNull();
    const stored = (await db.query<{ hash: string }>("select hash from public.halsa_keys")).rows;
    expect(stored).toEqual([{ hash: await hashKey(app) }]);
  });

  it("lets the owner choose a password and slows down guesses against it", async () => {
    const own = "blåbär & te 100%", login = (word: string) => call(encodeURIComponent(word), { action: "login" });
    expect((await login(own)).status).toBe(401);
    expect((await call(app, { action: "load" })).data.hasPassword).toBe(false);
    expect((await call(app, { action: "password", password: "kort" })).status).toBe(400);
    expect((await call(app, { action: "password", password: own })).data).toEqual({ state: expect.objectContaining({ hasPassword: true }) });
    const stored = (await db.query<{ password: string }>("select password from public.halsa_login")).rows[0].password;
    expect(stored).toMatch(/^210000\.[0-9a-f]{32}\.[0-9a-f]{64}$/);

    // Neither password opens anything but a key of its own.
    const { data } = await login(own);
    expect((await call(data.key, { action: "load" })).status).toBe(200);
    expect((await call(encodeURIComponent(own), { action: "load" })).status).toBe(401);
    expect((await call("%", { action: "login" })).status).toBe(401);

    // Five tries, also when they come all at once. After that the right one has to wait as well.
    await login(own);
    const answers = await Promise.all(Array.from({ length: 12 }, () => login("gissning")));
    expect(answers.filter(answer => answer.status === 401)).toHaveLength(5);
    expect(answers.filter(answer => answer.status === 429)).toHaveLength(7);
    expect((await login(own)).status).toBe(429);
    await db.query("update public.halsa_login set since = now() - interval '16 minutes'");
    expect((await login(own)).status).toBe(200);

    // The admin password works all the same and opens the gate again.
    await Promise.all(Array.from({ length: 6 }, () => login("gissning")));
    expect((await login(password)).status).toBe(200);
    expect((await login(own)).status).toBe(200);
    await call(app, { action: "logout", others: true });
  });
});

describe("a one-time link", () => {
  const link = "hk_" + "5a".repeat(16);
  const make = async (age = "0 days") => db.query("insert into public.halsa_keys(hash, scope, created_at) values ($1, 'link', now() - $2::interval)", [await hashKey(link), age]);

  it("chooses a password, signs the device in and is then used up", async () => {
    await make();
    expect((await call(link, { action: "load" })).status).toBe(403);
    expect((await call(link, { action: "export" })).status).toBe(403);
    expect((await call(link, { action: "password", password: "kort" })).status).toBe(400);
    const { status, data } = await call(link, { action: "password", password: "nytt lösenord", label: "iPhone" });
    expect(status).toBe(200);
    expect(data.state.hasPassword).toBe(true);
    expect((await call(data.key, { action: "load" })).status).toBe(200);
    expect((await call(encodeURIComponent("nytt lösenord"), { action: "login" })).status).toBe(200);
    expect((await call(link, { action: "password", password: "någon annans" })).status).toBe(401);
    await call(app, { action: "logout", others: true });
  });
  it("stops working after three days", async () => {
    await make("73 hours");
    expect((await call(link, { action: "password", password: "nytt lösenord" })).status).toBe(401);
    await db.exec("delete from public.halsa_keys where scope = 'link'");
  });
});

describe("logging a day", () => {
  it("saves the goal and refuses one that is unsafe", async () => {
    expect((await call(app, { action: "profile", profile: { ...profile, goalWeight: 55 } })).data.error).toMatch(/undervikt/);
    expect((await call(app, { action: "profile", profile: { ...profile, goalDate: "2026-12-01" } })).status).toBe(400);
    const { data } = await call(app, { action: "profile", profile });
    expect(data.profile).toMatchObject({ goalWeight: 84, startDate: "2026-12-23" });
  });

  it("adds up food, drink, sleep, training, weight and mood", async () => {
    const { status, data } = await call(app, {
      action: "save", view: { day: "2026-12-23", from: "2026-12-20", to: "2026-12-23" },
      entries: [
        row(1, "food", { title: "Kyckling med ris", items: [
          { name: "Kyckling", grams: 150, kcal: 248, protein: 46.5, carbs: 0, fat: 5.4, fiber: 0 },
          { name: "Ris", grams: 200, kcal: 260, protein: 5.4, carbs: 56, fat: 0.6, fiber: 0.8 }] }),
        row(2, "drink", { title: "Vatten", ml: 500 }), row(3, "drink", { title: "Öl", ml: 330, kcal: 142, alcohol: true }),
        row(4, "sleep", { minutes: 430, from: "23:10", to: "06:40" }), row(5, "workout", { title: "Styrketräning", minutes: 45, kcal: 280 }),
        row(6, "weight", { kg: 89.4 }), row(7, "mood", { level: 4 }),
      ],
    });
    expect(status).toBe(200);
    const today = (data as State).totals.at(-1)!;
    expect(data.totals).toHaveLength(4);
    expect(today).toMatchObject({ kcal: 650, protein: 51.9, fluid: 500, sleep: 430, workout: 45, weight: 89.4, mood: 4, logged: true });
    expect(data.repeats.map((item: { body: { title: string } }) => item.body.title).sort()).toEqual(["Kyckling med ris", "Styrketräning", "Öl"]);
  });

  it("keeps the owner's shift times and choices, and drops what cannot be a time", async () => {
    const shifts = { day: ["07:00", "15:30"], evening: ["14:00", "24:00"], night: ["21:30", "06:30"], extra: ["01:00", "02:00"] };
    const { data } = await call(app, { action: "profile", profile: { ...profile, shifts, lead: 90, wind: 4, moves: false } });
    expect(data.profile).toMatchObject({ shifts: { day: ["07:00", "15:30"], night: ["21:30", "06:30"] }, lead: 90, wind: 15, moves: false });
    expect(Object.keys(data.profile.shifts)).toEqual(["day", "night"]);
    const back = (await call(app, { action: "profile", profile })).data.profile;
    expect(back).not.toHaveProperty("shifts");
    expect(back).not.toHaveProperty("moves");
  });

  it("changes, removes and brings back a row", async () => {
    expect((await call(app, { action: "save", entries: [row(2, "drink", { title: "Vatten", ml: 750 })] })).data.totals.at(-1).fluid).toBe(750);
    expect((await call(app, { action: "remove", id: id(2) })).data.totals.at(-1).fluid).toBe(0);
    expect((await call(app, { action: "remove", id: id(2), restore: true })).data.totals.at(-1).fluid).toBe(750);
  });

  it("rejects bad rows without saving any of them", async () => {
    const before = (await call(app, { action: "export" })).data.entries.length;
    expect((await call(app, { action: "save", entries: [row(20, "weight", { kg: 93 }), row(21, "weight", {})] })).status).toBe(400);
    expect((await call(app, { action: "save", entries: [{ ...row(22, "food", {}), day: "2026-02-30" }] })).status).toBe(400);
    expect((await call(app, "not json")).status).toBe(400);
    expect((await call(app, { action: "drop everything" })).status).toBe(400);
    expect((await call(app, { action: "export" })).data.entries).toHaveLength(before);
  });

  it("asks the AI with the owner's words and stops at the daily ceiling", async () => {
    const { data } = await call(app, { action: "ask", text: "  gröt med mjölk ", image: "javascript:alert(1)", weight: 89 });
    expect(data.drafts[0].body.title).toBe("Gröt");
    expect(asked.at(-1)).toEqual({ text: "gröt med mjölk", image: undefined, day: "2026-12-23", time: "10:15", weight: 89 });
    expect((await call(app, { action: "ask", text: " " })).status).toBe(400);
    await db.exec("update public.halsa_ai set calls = 80");
    expect((await call(app, { action: "ask", text: "gröt" })).status).toBe(429);
  });
});

describe("the year plan", () => {
  const goals = [{ id: "milen", area: "health", title: "Springa milen", milestones: [{ id: "five", title: "5 km", due: "2027-03-31" }], tasks: [{ id: "run01", title: "Löpning 30 min", small: "Promenad 10 min", times: 2, auto: "workout" }] }];
  const plan = { year: 2027, since: "2026-12-23", vision: "Jag orkar mer", stages: [], goals, wheel: { months: { "2026-12": { health: 4 } }, want: { health: 7 } }, weeks: {}, secret: "nej" };
  it("is empty until it is saved, and then comes with every day", async () => {
    expect((await call(app, { action: "load" })).data).toMatchObject({ year: null, ticks: [], trained: 0, ticked: {} });
    const saved = (await call(app, { action: "year", year: 2027, plan })).data as State;
    expect(saved.year).toMatchObject({ year: 2027, vision: "Jag orkar mer", goals, wheel: { want: { health: 7 } } });
    expect(saved.year).not.toHaveProperty("secret");
    expect(saved.year!.stages).toEqual(["Kom i gång", "Bygg på", "Håll i", "Gå i mål"]);
    expect((await call(app, { action: "load", view: { day: "2026-12-20" } })).data.year).toEqual(saved.year);
    expect((await db.query("select year from public.halsa_year")).rows).toEqual([{ year: 2027 }]);
  });
  it("takes a ticked step, takes it back and lets it be ticked again", async () => {
    const step = row(70, "task", { task: "run01", goal: "milen", title: "Löpning 30 min", small: true });
    expect((await call(app, { action: "save", entries: [step] })).data).toMatchObject({ ticks: [{ day: "2026-12-23", task: "run01", small: true }], ticked: { milen: 1 } });
    // Over the whole year, also outside the days that are shown. A step ticked before the plan began is not part of it.
    await call(app, { action: "save", entries: [row(76, "task", { task: "run01", goal: "milen" }, "2027-06-01"), row(77, "task", { task: "run01", goal: "milen" }, "2026-12-01")] });
    expect((await call(app, { action: "load", view: { day: "2026-12-20" } })).data.ticked).toEqual({ milen: 2 });
    for (const n of [76, 77]) await call(app, { action: "remove", id: id(n) });
    expect((await call(app, { action: "remove", id: step.id })).data).toMatchObject({ ticks: [], ticked: {} });
    expect((await call(app, { action: "save", entries: [{ ...step, body: { ...step.body, small: false } }] })).data.ticks).toEqual([{ day: "2026-12-23", task: "run01" }]);
    expect((await call(app, { action: "save", entries: [row(71, "task", { task: "" })] })).status).toBe(400);
  });
  it("counts the days with training since the plan began, each of them once", async () => {
    const { trained: before } = (await call(app, { action: "load" })).data;
    const { data } = await call(app, { action: "save", entries: [
      row(72, "workout", { title: "Löpning", minutes: 30 }, "2026-12-24"), row(73, "workout", { title: "Gym", minutes: 45 }, "2026-12-24"),
      row(74, "workout", { title: "Trappor", minutes: 5 }, "2026-12-25"), row(75, "workout", { title: "Löpning", minutes: 30 }, "2026-12-01"),
    ] });
    expect(data.trained).toBe(before + 1);
    for (const n of [70, 72, 73, 74, 75]) await call(app, { action: "remove", id: id(n) });
  });
  it("refuses a plan that has no year or no goal, and changes nothing", async () => {
    for (const bad of [{ ...plan, year: 1999 }, { ...plan, goals: [] }, "text"]) expect((await call(app, { action: "year", year: 2027, plan: bad })).status).toBe(400);
    expect((await call(app, { action: "year", year: 3000, plan: null })).status).toBe(400);
    expect((await call(app, { action: "load" })).data.year.goals).toHaveLength(1);
  });
  it("asks the AI with the answers and nothing else, within the same daily ceiling", async () => {
    await db.query("update public.halsa_ai set calls = 0 where day = '2026-12-23'");
    const told = { letter: "Springa milen", now: { health: 4 }, lift: ["health"], time: 1, hinders: ["Glömmer"], weight: 90 };
    expect((await call(app, { action: "coach", step: "questions", year: 2027, told })).data.questions).toHaveLength(1);
    expect((await call(app, { action: "coach", step: "plan", year: 2027, told })).data.plan.vision).toBe("Jag orkar mer");
    expect((await call(app, { action: "coach", step: "change", year: 2027, told, plan: { vision: "", stages: [], goals }, wish: "Mindre löpning" })).status).toBe(200);
    expect(coached.map(({ step }) => step)).toEqual(["questions", "plan", "change"]);
    expect(JSON.stringify(coached)).not.toMatch(/"weight"|90/);
    expect(coached[2]).toMatchObject({ wish: "Mindre löpning", plan: { goals: [{ id: "milen", tasks: [{ id: "run01" }] }] } });
    for (const bad of [{ step: "plan", told: { letter: " " } }, { step: "change", told, wish: "" }]) expect((await call(app, { action: "coach", year: 2027, ...bad })).status).toBe(400);
    await db.query("update public.halsa_ai set calls = 80 where day = '2026-12-23'");
    expect((await call(app, { action: "coach", step: "plan", year: 2027, told })).data.error).toContain("Fortsätt utan AI");
    expect(coached).toHaveLength(3);
  });
  it("follows along in the copy, and can be removed", async () => {
    expect((await call(app, { action: "export" })).data.years).toMatchObject([{ year: 2027, goals }]);
    expect((await call(app, { action: "year", year: 2027, plan: null })).data.year).toBeNull();
    expect((await call(app, { action: "export" })).data.years).toEqual([]);
  });
});

describe("Apple Health", () => {
  const metric = (name: string, units: string, data: object[]) => ({ name, units, data });
  const night = { date: "2026-12-22 00:00:00 +0100", totalSleep: 7.1, core: 4, deep: 1.2, rem: 1.9, awake: 0.3, sleepStart: "2026-12-21 23:05:00 +0100", sleepEnd: "2026-12-22 06:30:00 +0100" };
  const delivery = (steps: number) => ({ data: {
    metrics: [
      metric("step_count", "count", [{ date: "2026-12-22 00:00:00 +0100", qty: steps, source: "Apple Watch" }]),
      metric("active_energy", "kJ", [{ date: "2026-12-22 00:00:00 +0100", qty: 2092 }]),
      metric("weight_body_mass", "lb", [{ date: "2026-12-22 07:00:00 +0100", qty: 197.09 }]),
      metric("sleep_analysis", "hr", [night]),
    ],
    workouts: [{ id: "W-1", name: "Outdoor Run", start: "2026-12-22 17:00:00 +0100", end: "2026-12-22 17:32:00 +0100", duration: 1920, activeEnergyBurned: { qty: 350, units: "kcal" }, distance: { qty: 5.2, units: "km" } }],
  } });
  const day = async () => (await call(app, { action: "load", view: { day: "2026-12-22" } })).data as State;

  it("gives Apple Health a key that can deliver but not read", async () => {
    apple = (await call(app, { action: "apple-key" })).data.key;
    const { data } = await call(apple, { action: "export" });
    expect(data).toEqual({ ok: true, days: 0, entries: 0, note: "Inga värden att spara i leveransen." });
  });

  it("reads steps, energy, weight, sleep and workouts, and can be sent twice", async () => {
    expect((await call(apple, delivery(6200))).data).toEqual({ ok: true, days: 1, entries: 3 });
    await call(apple, delivery(9150));
    await call(apple, delivery(400));
    const state = await day();
    expect(state.entries).toHaveLength(3);
    expect(state.totals.find(total => total.day === "2026-12-22")).toMatchObject({ steps: 9150, active: 500, sleep: 426, workout: 32, weight: 89.4 });
    expect(state.entries.find(entry => entry.kind === "workout")!.body).toEqual({ title: "Löpning", minutes: 32, kcal: 350, km: 5.2 });
    expect(state.entries.find(entry => entry.kind === "sleep")!.body).toMatchObject({ from: "23:05", to: "06:30", deep: 72 });
    expect(state.apple.connected).toBe(true);
  });

  it("registers sleep without a manual save even if the watch sends steps first, then sleep twice", async () => {
    const target = "2026-12-19";
    const time = (t: string) => `${target} ${t}:00 +0100`;
    const load = async () => (await call(app, { action: "load", view: { day: target } })).data as State;
    const send = async (rows: object[]) => (await call(apple, { data: { metrics: [metric("sleep_analysis", "hr", rows)] } })).data;
    await call(apple, { day: target, steps: 3500 });
    await send([{ value: "In Bed", start: time("08:00"), end: time("16:30") }]);
    expect((await load()).entries).toHaveLength(0);
    const rows = [
      { value: "Core", start: time("08:30"), end: time("14:30") },
      { value: "Awake", start: time("14:30"), end: time("14:50") },
      { value: "REM", start: time("14:50"), end: time("16:00") },
    ];
    await send(rows);
    await send(rows);
    await send(rows.slice(0, 1));
    expect((await load()).entries).toMatchObject([{ kind: "sleep", source: "apple", body: { minutes: 430, from: "08:30", to: "16:00", rem: 70, awake: 20 } }]);
    const summary = { date: time("00:00"), sleepStart: time("08:30"), sleepEnd: time("16:10"), totalSleep: 7.25 };
    await send([summary]);
    await send([summary]);
    const state = await load();
    expect(state.entries).toMatchObject([{ kind: "sleep", source: "apple", body: { minutes: 435, to: "16:10" } }]);
    expect(state.totals.find(t => t.day === target)).toMatchObject({ sleep: 435, steps: 3500 });
  });

  it("keeps every other measurement, adds to the day and gives the overview what it compares", async () => {
    const date = "2026-12-20 00:00:00 +0100";
    const send = (metrics: object[], extra = {}) => call(apple, { data: { metrics, ...extra } });
    expect((await send([
      metric("heart_rate_variability", "ms", [{ date, qty: 47.6 }]), metric("respiratory_rate", "count/min", [{ date, qty: 14.25 }]),
      metric("apple_sleeping_wrist_temperature", "degF", [{ date, qty: 95.9 }]), metric("blood_oxygen_saturation", "%", [{ date, qty: 0.97 }]),
      metric("heart_rate", "count/min", [{ date, Min: 46, Avg: 71.4, Max: 139 }]), metric("time_in_daylight", "hr", [{ date, qty: 1.5 }]),
      metric("walking_double_support_percentage", "%", [{ date, qty: 28.4 }]), metric("sexual_activity", "count", [{ date, qty: 1 }]), metric("dietary_energy", "kcal", [{ date, qty: 900 }]),
    ])).data).toEqual({ ok: true, days: 1, entries: 0 });
    // A later delivery with fewer values leaves the earlier ones in place.
    await send([metric("heart_rate_variability", "ms", [{ date, qty: 51 }])], {
      heartRateNotifications: [{ heartNotification: "high_heart_rate_notification", start: "2026-12-20 14:00:00 +0100", end: "2026-12-20 14:10:00 +0100", heartRateData: [] }],
      stateOfMind: [{ id: "S-1", start: "2026-12-20T19:00:00Z", kind: "daily_mood", valence: 0.5 }, { id: "S-2", start: "2026-12-20T19:30:00Z", valence: 7 }],
    });
    const state = (await call(app, { action: "load", view: { day: "2026-12-20" } })).data as State;
    expect(state.dayRow!.more).toEqual({
      hrv: 51, breaths: 14.25, wrist: 35.5, oxygen: 97, pulse: 71.4, pulseLow: 46, pulseHigh: 139, daylight: 90, walking_double_support_percentage: 28.4, highPulse: 1,
    });
    expect(state.totals.find(total => total.day === "2026-12-20")).toMatchObject({ mood: 4, vitals: { hrv: 51, wrist: 35.5, daylight: 90, highPulse: 1 } });
    expect(state.totals.find(total => total.day === "2026-12-20")!.vitals).not.toHaveProperty("pulseLow");
    expect(state.entries.filter(entry => entry.kind === "mood")).toHaveLength(1);
  });

  it("leaves rows alone that the owner has edited or removed", async () => {
    const [run, sleep] = ["workout", "sleep"].map(kind => (day().then(state => state.entries.find(entry => entry.kind === kind)!)));
    await call(app, { action: "save", entries: [{ ...await run, body: { title: "Löpning", minutes: 40 } }] });
    await call(app, { action: "remove", id: (await sleep).id });
    await call(apple, delivery(9150));
    const state = await day();
    expect(state.entries.find(entry => entry.kind === "workout")!.body.minutes).toBe(40);
    expect(state.entries.some(entry => entry.kind === "sleep")).toBe(false);
  });

  it("takes a plain list from Shortcuts", async () => {
    await call(apple, { steps: "3 100\n1 250", weight: "93,4 kg", sleep_hours: "7,5", resting_hr: 54, hrv: "44 ms" });
    const state = (await call(app, { action: "load", view: { day: "2026-12-23" } })).data as State;
    expect(state.dayRow).toMatchObject({ steps: 4350, resting_hr: 54, more: { hrv: 44 } });
    // The typed night of 430 minutes and the watch's 450 are the same night.
    expect(state.totals.at(-1)).toMatchObject({ sleep: 450, weight: 93.4 });
  });

  it("imports a water aggregate once and never adds it on top of the same hand-written glasses", async () => {
    const date = "2026-12-21 00:00:00 +0100";
    const water = { data: { metrics: [{ name: "dietary_water", units: "L", data: [{ date, qty: 1.25 }, { date, qty: 1.25 }] }] } };
    await call(apple, water);
    await call(apple, water);
    const target = "2026-12-21";
    const read = async () => (await call(app, { action: "load", view: { day: target } })).data as State;
    const fluid = async () => (await read()).totals.find(t => t.day === target)?.fluid;
    expect((await read()).entries.filter(e => e.source === "apple" && e.kind === "drink")).toHaveLength(1);
    expect(await fluid()).toBe(1250);
    await call(app, { action: "save", entries: [row(118, "drink", { title: "Vatten", ml: 800 }, target)] });
    expect(await fluid()).toBe(1250);
    await call(app, { action: "save", entries: [row(119, "drink", { title: "Vatten", ml: 600 }, target)] });
    expect(await fluid()).toBe(1400);
    await call(apple, { day: target, water_ml: 1500 });
    expect(await fluid()).toBe(1500);
  });

  it("replaces the old key when a new one is made, and can be switched off", async () => {
    const next = (await call(app, { action: "apple-key" })).data.key;
    expect((await call(apple, { steps: 1 })).status).toBe(401);
    expect((await call(app, { action: "apple-off" })).data.apple.connected).toBe(false);
    expect((await call(next, { steps: 1 })).status).toBe(401);
  });
});

it("signs out other phones, then this one", async () => {
  const other = (await call(password, { action: "login" })).data.key;
  await call(app, { action: "logout", others: true });
  expect((await call(other, { action: "load" })).status).toBe(401);
  expect((await call(app, { action: "load" })).status).toBe(200);
  await call(app, { action: "logout" });
  expect((await call(app, { action: "load" })).status).toBe(401);
});
