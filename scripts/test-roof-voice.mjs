import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const sql = (name, dir = "migrations") => readFile(`supabase/${dir}/${name}.sql`, "utf8");
const migration = await sql("20261218193000_roof_voice");
const rollback = await sql("20261218193000_roof_voice", "rollback");
const [a, b, pilot, other, call] = Array.from({ length: 5 }, () => randomUUID());
const summary = "Önskar kontroll av garagetak. Ingen tid bekräftad.";
const read = async (q, args = []) => (await db.query(q, args)).rows[0].result;
const run = async (...args) => read("select public.roof_import_voice($1,$2,$3,$4) result", args);
const intake = (ref) =>
  read("select public.roof_intake($1,$2,$3) result", [a, ref, JSON.stringify({ title: "Formulär" })]);
const role = (who) => db.exec("reset role;" + (who ? "set role " + who : ""));
const importCall = () => run(pilot, call, summary, true);
const reference = "voice-call:" + call;
const denied = /permission denied/;
const notEligible = /voice_not_eligible/;

try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    alter default privileges grant execute on functions to anon, authenticated, service_role;
    alter default privileges grant all on tables to anon, authenticated, service_role;
  `);
  await db.exec(await sql("20260927154000_voice_pilot_operations"));
  await db.exec(await sql("20261216070000_roof_cases"));
  await db.exec(migration);
  await db.exec(rollback);
  await db.query("insert into roof_private.companies values ($1,'Tak A'),($2,'Tak B')", [a, b]);
  await role("service_role");
  const form = await intake("web-1");
  assert.equal(form.stage, "new");
  await intake(reference);
  await role();
  await assert.rejects(db.exec(migration), /roof_voice_prefix_in_use/);
  await db.exec("rollback");
  await db.query("delete from roof_private.cases where reference = $1", [reference]);
  await db.exec(migration);
  await db.query(
    `insert into public.voice_pilots(id,customer_name,vertical,use_case,status,approved_at)
      values ($1,'Tak A','service','Offert','live',now()),($2,'Tak B','service','Offert','approved',now())`,
    [pilot, other],
  );

  for (const name of ["anon", "authenticated", "service_role"]) {
    await role(name);
    await assert.rejects(db.exec("select * from roof_private.voice_routes"), denied);
    await assert.rejects(db.exec("select roof_private.roof_intake(null,null,null)"), denied);
    if (name !== "service_role") {
      await assert.rejects(importCall(), denied);
      await assert.rejects(intake("web-1"), denied);
    }
  }
  assert.deepEqual(await intake("web-1"), form);
  await assert.rejects(intake("  " + reference + " "), /reserved_reference/);
  await assert.rejects(importCall(), notEligible);
  await role();
  await db.query("insert into roof_private.voice_routes(pilot_id,company_id) values ($1,$2),($3,$4)", [
    pilot,
    a,
    other,
    b,
  ]);
  await assert.rejects(
    db.query("insert into roof_private.voice_routes(pilot_id,company_id) values ($1,$2)", [pilot, b]),
    /duplicate key/,
  );
  await db.query(
    `insert into public.voice_pilot_calls(id,pilot_id,outcome,summary) values ($1,$2,'booking_request',$3)`,
    [call, pilot, summary],
  );
  await role("service_role");
  for (const approval of [null, false])
    await assert.rejects(run(pilot, call, summary, approval), /voice_review_required/);
  for (const text of [null, "", "  "])
    await assert.rejects(run(pilot, call, text, true), /voice_review_required/);
  await assert.rejects(run(pilot, call, "annan version", true), notEligible);
  await assert.rejects(run(other, call, summary, true), notEligible);

  // Roll back each fixture change to exercise the exact same call and route.
  for (const change of [
    "update public.voice_pilots set status='paused'",
    "update public.voice_pilots set vertical='stay'",
    "update public.voice_pilots set approved_at=null",
    "update public.voice_pilots set approved_at=now()+interval '1 day'",
    "update public.voice_pilot_calls set outcome='failed'",
    "update public.voice_pilot_calls set outcome='faq_resolved'",
    "update public.voice_pilot_calls set occurred_at=now()+interval '1 day'",
    "update roof_private.voice_routes set enabled=false",
    "delete from roof_private.voice_routes",
    `update roof_private.voice_routes set company_id='${b}'`,
    "update public.voice_pilots set approved_at=now()-interval '40 days'; update roof_private.voice_routes set valid_from=now()-interval '40 days'; update public.voice_pilot_calls set occurred_at=now()-interval '31 days'",
  ]) {
    await db.exec("begin;reset role;" + change + ";set role service_role;");
    await assert.rejects(importCall(), notEligible);
    await db.exec("rollback");
  }

  const id = await importCall();
  assert.equal(await importCall(), id);
  await assert.rejects(intake(reference), /reserved_reference/);
  await role();
  const created = await read("select to_jsonb(c) result from roof_private.cases c where id=$1", [id]);
  assert.equal(created.company_id, a);
  assert.equal(created.stage, "new");
  assert.equal(created.notes, summary);
  assert.equal(created.reply, "");
  assert.match(created.title, /ej bokat/);
  assert.equal(created.reference, reference);
  await db.query(
    "update roof_private.cases set blocked=true, stage='followed', notes='Redigerad' where id=$1",
    [id],
  );
  await role("service_role");
  assert.equal(await importCall(), id);
  await role();
  assert.equal(
    await read("select notes result from roof_private.cases where blocked and id=$1", [id]),
    "Redigerad",
  );
  // Even a manually backdated route cannot import a second copy into another company.
  await db.query("update roof_private.voice_routes set company_id=$1 where pilot_id=$2", [b, pilot]);
  await db.exec("update roof_private.voice_routes set valid_from=now()-interval '1 day'");
  await role("service_role");
  await assert.rejects(importCall(), /version_conflict/);
  await role();
  assert.equal(
    await read("select count(*)::int result from roof_private.cases where reference=$1", [reference]),
    1,
  );
  assert.equal(await read("select count(*)::int result from roof_private.cases where company_id=$1", [b]), 0);

  for (const outcome of ["lead_captured", "handoff"]) {
    const another = randomUUID();
    await db.query("insert into public.voice_pilot_calls(id,pilot_id,outcome,summary) values ($1,$2,$3,$4)", [
      another,
      other,
      outcome,
      summary,
    ]);
    await role("service_role");
    const received = await run(other, another, summary, true);
    await role();
    assert.equal(await read("select company_id result from roof_private.cases where id=$1", [received]), b);
  }
  await assert.rejects(db.exec(rollback), /roof_voice_provisioned/);
  await db.exec("rollback");
  console.log(
    "Takflödet Voice passed: grants, rollback, scoped review, replay, collision, routing, retention and reassignment.",
  );
} finally {
  await db.close();
}
