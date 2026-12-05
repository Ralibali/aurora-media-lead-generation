import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
try {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  const migration = await readFile(new URL('../supabase/migrations/20261205123500_quick_analysis_budget.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  await db.exec(migration);
  const access = await db.query("select has_function_privilege('authenticated','public.reserve_quick_analysis(text,text,integer)','execute') as allowed");
  assert.equal(access.rows[0].allowed, false);
  await db.exec("set role service_role");
  const reserve = async (ip, email, limit) => (await db.query('select public.reserve_quick_analysis($1,$2,$3) as ok', [ip.repeat(64), email.repeat(64), limit])).rows[0].ok;
  assert.equal(await reserve('a', 'b', 10), true);
  assert.equal(await reserve('a', 'b', 10), true);
  assert.equal(await reserve('a', 'b', 10), true);
  assert.equal(await reserve('a', 'b', 10), false);
  assert.equal(await reserve('c', 'd', 3), false);
  assert.equal(await reserve('c', 'd', 4), true);
  console.log('Email and global quotas and service-only permissions verified.');
} finally { await db.close(); }
