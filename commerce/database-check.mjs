import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";

const db=new PGlite();
try{
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
  for(const file of ["supabase/migrations/20261214190000_aurora_stores.sql","supabase/migrations/20261214200000_hons_checkout.sql","commerce/database-check.sql"])
    await db.exec(await readFile(file,"utf8"));
  const before=await db.query("select * from public.am_channels order by channel");
  const migration=await readFile("commerce/migrations/20261214_channel_notices.sql","utf8");
  // Match Lovable's runner-owned transaction, including a failure after the SQL.
  const oldTrigger=await db.query("select pg_get_functiondef('public.am_queue_notice()'::regprocedure) as definition");
  await assert.rejects(()=>db.exec("begin;\n"+migration+"\nselect 1/0;\ncommit;"),/division by zero/);
  await db.exec("rollback;");
  assert.equal((await db.query("select to_regprocedure('public.am_notice_channels()') as capability")).rows[0].capability,null);
  assert.deepEqual(await db.query("select pg_get_functiondef('public.am_queue_notice()'::regprocedure) as definition"),oldTrigger);
  await db.exec("begin;\n"+migration+"\ncommit;");
  assert.deepEqual(await db.query("select * from public.am_channels order by channel"),before);
  await db.exec(await readFile("commerce/channel-database-check.sql","utf8"));
  for(const role of ["anon","authenticated"]){
    await db.exec("set role "+role);
    await assert.rejects(()=>db.query("select public.am_notice_channels()"),/permission denied/);
    await assert.rejects(()=>db.query("select * from public.am_mail"),/permission denied/);
    await db.exec("reset role");
  }
  const orders=await db.query("select * from public.am_orders order by channel,id");
  const notices=await db.query("select * from public.am_mail order by channel,id,kind,stamp");
  await db.exec("begin;\n"+migration+"\ncommit;");
  assert.deepEqual(await db.query("select * from public.am_orders order by channel,id"),orders);
  assert.deepEqual(await db.query("select * from public.am_mail order by channel,id,kind,stamp"),notices);
  // Sales figures per payment mode. The migration adds a read-only function and changes no rows.
  const totals=await readFile("commerce/migrations/20261215_mode_totals.sql","utf8");
  const channelsBefore=await db.query("select * from public.am_channels order by channel");
  await assert.rejects(()=>db.exec("begin;\n"+totals+"\nselect 1/0;\ncommit;"),/division by zero/);
  await db.exec("rollback;");
  assert.equal((await db.query("select to_regprocedure('public.am_mode_totals(text,text)') as fn")).rows[0].fn,null);
  await db.exec("begin;\n"+totals+"\ncommit;");
  assert.deepEqual(await db.query("select * from public.am_channels order by channel"),channelsBefore);
  assert.deepEqual(await db.query("select * from public.am_orders order by channel,id"),orders);
  await db.exec(await readFile("commerce/mode-totals-check.sql","utf8"));
  for(const role of ["anon","authenticated"]){
    await db.exec("set role "+role);
    await assert.rejects(()=>db.query("select public.am_mode_totals('hons','live')"),/permission denied/);
    await db.exec("reset role");
  }
  await db.exec("begin;\n"+totals+"\ncommit;");
  console.log("Store database OK. Three channels, atomic queue, duplicates, permissions, unchanged closed catalogs and sales per payment mode.");
}finally{await db.close();}
