import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const sql = (dir) => readFile(`supabase/${dir}/20261216070000_roof_cases.sql`, "utf8");
const read = async (q, args) => (await db.query(q, args)).rows[0].result;
const board = () => read("select public.roof_board() result");
const save = (row, version = 0, company = a) =>
  read("select public.roof_save($1,$2,$3) result", [company, JSON.stringify(row), version]);
const intake = (company, ref, row) =>
  read("select public.roof_intake($1,$2,$3) result", [company, ref, JSON.stringify(row)]);
const login = async (uid) => {
  await db.exec("reset role; set role authenticated;");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
};
const [a, b, alice, colleague, bob, outsider] = Array.from({ length: 6 }, () => randomUUID());
const example = { id: randomUUID(), title: "Takbyte", owner: "Kontor", stage: "new", due: "2027-01-02" };

try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    alter default privileges grant execute on functions to anon, authenticated, service_role;
    alter default privileges grant all on tables to anon, authenticated, service_role;
  `);
  const migration = await sql("migrations");
  const rollback = await sql("rollback");
  await db.exec(migration);
  await db.exec(rollback);
  await db.exec(migration);
  await db.query("insert into auth.users values ($1),($2),($3),($4)", [alice, colleague, bob, outsider]);
  await db.query("insert into roof_private.companies values ($1,'Tak A'),($2,'Tak B')", [a, b]);
  await db.query("insert into roof_private.members values ($1,$2),($3,$2),($4,$5)", [
    alice,
    a,
    colleague,
    bob,
    b,
  ]);
  await assert.rejects(
    db.query("insert into roof_private.members values ($1,$2)", [alice, b]),
    /duplicate key/,
  );
  await assert.rejects(db.exec(rollback), /roof_pilot_provisioned/);
  await db.exec("rollback;");
  assert.equal(
    await read(
      "select count(*)::int result from pg_class where relnamespace='roof_private'::regnamespace and relrowsecurity",
    ),
    3,
  );

  for (const role of ["anon", "authenticated", "service_role"]) {
    await db.exec(`reset role; set role ${role}`);
    for (const name of ["members", "companies", "cases"]) {
      await assert.rejects(db.exec(`select * from roof_private.${name}`), /permission denied/);
    }
    await assert.rejects(db.exec("select roof_private.write_case(null,null,null,null)"), /permission denied/);
    if (role !== "service_role") await assert.rejects(intake(a, "form1", example), /permission denied/);
    if (role !== "authenticated") {
      await assert.rejects(board(), /permission denied/);
      await assert.rejects(save(example), /permission denied/);
    }
  }

  for (const uid of ["", outsider]) {
    await login(uid);
    await assert.rejects(board(), /no_membership/);
    await assert.rejects(save(example), /no_membership/);
  }
  await login(alice);
  assert.deepEqual(await board(), { company_id: a, company: "Tak A", cases: [] });
  for (const change of [
    { stage: "bad" },
    { title: " \t " },
    { owner: "" },
    { id: "wrong" },
    { customer: [] },
    { notes: null },
    { reply: null },
    { reply: "a".repeat(1501) },
    { blocked: "false" },
    { blocked: true },
    { due: "2027-02-29" },
    { due: "tomorrow" },
    { due: "2027-1-2" },
    { due: 1 },
    { owner: {} },
    ...Object.entries({ title: 120, customer: 120, owner: 80, phone: 40, email: 254, notes: 3000 }).map(
      ([k, v]) => ({ [k]: "a".repeat(v + 1) }),
    ),
  ])
    await assert.rejects(save({ ...example, ...change }), /invalid_case/);
  for (const v of [-1, null]) await assert.rejects(save(example, v), /invalid_case/);
  const created = await save({ ...example, company_id: b, reference: "forged", version: 999 });
  assert.deepEqual(created, {
    ...example,
    customer: "",
    phone: "",
    email: "",
    notes: "",
    reply: "",
    blocked: false,
    version: 1,
    updated_at: created.updated_at,
  });
  assert.ok(Number.isFinite(Date.parse(created.updated_at)));
  await assert.rejects(save(example), /version_conflict/);
  await login(bob);
  assert.deepEqual(await board(), { company_id: b, company: "Tak B", cases: [] });
  await assert.rejects(save(example, 0, a), /no_membership/);
  await assert.rejects(save(example, 0, null), /no_membership/);
  await assert.rejects(save({ ...created, company_id: a }, 1, b), /version_conflict/);
  await save({ ...example, title: "Bolag B" }, 0, b);
  await login(colleague);
  assert.deepEqual((await board()).cases, [created]);

  // Two clients submit the same version. PGlite serializes statements.
  const rivals = await Promise.allSettled(
    ["Ett", "Två"].map((notes) => save({ ...created, stage: "visit", notes }, 1)),
  );
  assert.equal(rivals.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(rivals.find((r) => r.status === "rejected").reason.message, /version_conflict/);
  const updated = (await board()).cases[0];
  assert.equal(updated.version, 2);
  assert.equal(updated.stage, "visit");
  const sent = await save({ ...updated, stage: "sent" }, 2);
  await login(alice);
  const followed = await save({ ...sent, stage: "followed" }, 3);
  assert.equal(followed.version, 4);
  const stopped = await save({ ...followed, blocked: true, reply: "Kontakta mig inte." }, 4);
  assert.equal(stopped.blocked, true);
  await login(colleague);
  const edited = await save({ ...stopped, blocked: false, reply: "" }, 5);
  assert.equal(edited.blocked, true);
  assert.equal(edited.reply, stopped.reply);
  await assert.rejects(save({ ...edited, blocked: false, stage: "sent" }, 6), /invalid_case/);
  await assert.rejects(save({ ...example }, 6), /invalid_case/);
  await login(alice);
  assert.deepEqual((await board()).cases, [edited]);

  await db.exec("reset role; set role service_role;");
  for (const ref of [null, "", "   ", "x".repeat(201)])
    await assert.rejects(intake(a, ref, example), /invalid_case/);
  const first = await intake(a, "form1", {
    title: "Nytt",
    id: created.id,
    stage: "followed",
    company_id: b,
  });
  assert.notEqual(first.id, created.id);
  assert.equal(first.stage, "new");
  assert.equal(first.owner, "Kontor");
  assert.equal(first.due, await read("select (now() at time zone 'Europe/Stockholm')::date::text result"));
  assert.equal(Object.hasOwn(first, "reference"), false);
  const other = await intake(b, "form1", example);
  assert.notEqual(other.id, first.id);
  await login(alice);
  const revised = await save({ ...first, stage: "visit", owner: "Säljteam" }, 1);
  await db.exec("reset role; set role service_role;");
  assert.deepEqual(await intake(a, "form1", example), revised);
  await login(alice);
  assert.equal((await board()).cases.length, 2);
  await login(bob);
  assert.deepEqual((await board()).cases.map((c) => c.title).sort(), ["Bolag B", "Takbyte"]);
  await db.exec("reset role");
  // A stale tab must not copy a draft or overwrite a matching UUID after a move.
  await db.query("update roof_private.members set company_id=$1 where user_id=$2", [b, colleague]);
  await login(colleague);
  const moved = await board();
  assert.equal(moved.company_id, b);
  await assert.rejects(save({ ...example, id: randomUUID() }, 0, a), /no_membership/);
  await assert.rejects(save(created, 1, a), /no_membership/);
  assert.deepEqual(await board(), moved);
  await db.exec("reset role");
  await db.query("delete from auth.users where id=$1", [alice]);
  await login(alice);
  await assert.rejects(board(), /no_membership/);
  await assert.rejects(save(followed, 4), /no_membership/);
  console.log(
    "Takflödet DB passed: rollback, roles, membership, reassignment, isolation, validation, version conflicts, intake, revocation.",
  );
} finally {
  await db.close();
}

// Exercise the companion migration on its own pristine DB on every roof CI run.
await import("./test-roof-voice.mjs");
