import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Default CI uses isolated PostgreSQL/WASM. The same assertions can also run on
// an explicitly supplied disposable loopback PostgreSQL instance, never a host DB.
let db;
const url = process.env.SIGHT_TEST_POSTGRES_URL;
if (url) {
  const target = new URL(url);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname));
  assert.match(target.pathname, /^\/sight_report_test_[a-z0-9_]+$/);
  const { default: postgres } = await import('postgres');
  const sql = postgres(url, { max: 1 });
  db = { exec: text => sql.unsafe(text), query: async text => ({ rows: await sql.unsafe(text) }), close: () => sql.end() };
} else {
  db = new PGlite();
}
try {
  assert.equal((await db.query("select count(*)::int as n from information_schema.tables where table_schema='public'")).rows[0].n, 0, 'Fixture database must be empty');
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated,service_role;
    -- Test-only replacement for the original schema's pgcrypto token default.
    -- Every fixture supplies an explicit synthetic token; no token is generated.
    create function public.gen_random_bytes(n integer) returns bytea language sql as $$ select decode(repeat('ab',n),'hex') $$;
  `);
  await db.exec(await readFile('company/imports/sight/original-schema/20260910083732_dfe4ff98-2c30-4e0c-8440-f22d135ac03c.sql', 'utf8'));
  await db.exec(`create function public.aurora_shared_report(text) returns jsonb language sql as $$ select '{"found":false}'::jsonb $$;
    grant execute on function public.aurora_shared_report(text) to service_role;`);
  const candidate = await readFile('company/imports/sight/aurora-shared-report.sql', 'utf8');
  assert.doesNotMatch(candidate, /^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im, 'Migration runner owns the transaction');
  // Install twice in runner-owned transactions: replacement must retain ACLs
  // and must not require a second copy of the function in the regression file.
  for (let n = 0; n < 2; n++) await db.exec(`BEGIN;\n${candidate}\nCOMMIT;`);
  await db.exec(await readFile('company/imports/sight/aurora-shared-report.regression.sql', 'utf8'));
  assert.equal((await db.query('select count(*)::int as n from public.organizations')).rows[0].n, 0, 'Fixtures rolled back');
  assert.equal((await db.query("select has_function_privilege('service_role','public.aurora_shared_report(text)','EXECUTE') as allowed")).rows[0].allowed, true, 'Existing service-role grant preserved');
  console.log(`Sight shared-report SQL passed on ${url ? 'native PostgreSQL' : 'PGlite'}: actual original schema/RPC, terminal states, invalid/Unicode/cross-tenant evidence, citations, actions, summaries, ACLs, replacement and rollback.`);
} finally {
  await db.close();
}
