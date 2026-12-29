import { authorizeAdminToken, individualAdminOnly, issueAdminSession } from "../_shared/adminAuthorization.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Cache-Control": "no-store",
};
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers, status: 204 });
  if (request.method === "GET") return Response.json({ individualOnly: individualAdminOnly() }, { headers });
  if (request.method !== "POST") return new Response(null, { status: 405, headers });
  const token = /^Bearer (.+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";
  const ok = await authorizeAdminToken(token);
  const body = ok ? await request.json().catch(() => null) : null;
  const session = ok ? await issueAdminSession(token, body?.remember === true) : null;
  return Response.json(session ? { ok, session } : { ok }, { status: ok ? 200 : 401, headers });
});
