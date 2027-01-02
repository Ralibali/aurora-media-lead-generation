// Local pilot integration test. Serve the built assets through Playwright, mock
// Supabase authentication and run the actual migration + RPCs in PGlite.
// Run after npm run build with Chromium installed for Playwright.
import { chromium } from "playwright";
import { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import path from "node:path";
(async () => {
  const db = new PGlite();
  const A = randomUUID(),
    B = randomUUID(),
    u = randomUUID(),
    colleague = randomUUID(),
    v = randomUUID(),
    outsider = randomUUID();
  const users = {
    "a@example.com": u,
    "colleague@example.com": colleague,
    "b@example.com": v,
    "no@example.com": outsider,
  };
  await db.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;",
  );
  await db.exec(readFileSync("supabase/migrations/20261216070000_roof_cases.sql", "utf8"));
  await db.query("insert into auth.users values ($1),($2),($3),($4)", [u, v, outsider, colleague]);
  await db.query("insert into roof_private.companies values ($1,'Tak A'),($2,'Tak B')", [A, B]);
  await db.query("insert into roof_private.members values ($1,$2),($3,$4),($5,$2)", [u, A, v, B, colleague]);
  await db.query("select public.roof_intake($1,'form-a',$2)", [
    A,
    JSON.stringify({ title: "Formulär från Berg" }),
  ]);
  const br = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  const errors = [];
  const denied = new Set();
  const offline = new Set();
  const alterBoard = new Map();
  async function start() {
    const p = await br.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(10000);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (text) => window.roofClipboard.push(text) },
      });
      window.roofClipboard = [];
    });
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.route("**/*", async (r) => {
      const req = r.request(),
        url = new URL(req.url()),
        s = url.pathname;
      if (url.hostname === "localhost") {
        const file = s.startsWith("/portal") ? "app-shell.html" : s.slice(1);
        const full = path.resolve("dist", file);
        if (!full.startsWith(path.resolve("dist") + "/") || !existsSync(full))
          return r.fulfill({ status: 404 });
        return r.fulfill({ path: full });
      }
      const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
      if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers });
      if (s === "/auth/v1/token") {
        let email = req.postDataJSON().email,
          id = users[email];
        assert.ok(id);
        return r.fulfill({
          headers,
          json: {
            token_type: "bearer",
            access_token: id,
            refresh_token: randomUUID(),
            expires_in: 3600,
            user: { id, email },
          },
        });
      }
      if (s === "/auth/v1/logout") return r.fulfill({ status: 204, headers });
      if (s.startsWith("/rest/v1/rpc/roof_")) {
        const user = req.headers().authorization.substring(7);
        assert.ok(Object.values(users).includes(user));
        if (offline.has(user) && s.endsWith("roof_board")) return r.abort("failed");
        if (denied.has(user)) return r.fulfill({ status: 403, headers, json: { message: "Forbidden" } });
        const data = req.postDataJSON() || {};
        try {
          const row = await db.transaction(async (tx) => {
            await tx.exec("set local role authenticated;");
            await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
            if (s.endsWith("roof_board")) return (await tx.query("select roof_board() as r")).rows[0].r;
            return (
              await tx.query("select roof_save($1,$2,$3) as r", [
                data.p_company,
                JSON.stringify(data.p_case),
                data.p_expected,
              ])
            ).rows[0].r;
          });
          const change = s.endsWith("roof_board") && alterBoard.get(user);
          return r.fulfill({ headers, json: change ? change(row) : row });
        } catch (e) {
          return r.fulfill({ status: 400, headers, json: { code: "P0001", message: e.message } });
        }
      }
      return r.abort();
    });
    await p.goto("http://localhost/portal/takflodet");
    await p.getByText("Endast nödvändiga").click();
    return p;
  }
  async function login(p, email) {
    await p.getByLabel("Mejl", { exact: true }).fill(email);
    await p.getByLabel("Lösenord").fill("local-mock-only");
    await p.getByRole("button", { name: "Logga in", exact: true }).click();
  }
  try {
    const a = await start(),
      other = await start();
    await login(a, "a@example.com");
    await a.getByText("Tak A", { exact: true }).waitFor();
    await a.locator("article").getByText("Formulär från Berg").waitFor();
    await a.locator(".tf-intro button").click();
    await a.getByLabel("Ärende", { exact: true }).fill("Tak i Linköping");
    await a.locator("dialog select").selectOption("sent");
    assert.match(await a.getByLabel("Meddelandeförslag").textContent(), /offert för Tak i Linköping/);
    assert.ok(await a.getByRole("button", { name: "Kopiera text" }).isDisabled());
    await a.getByText("Spara ärendet för att kopiera.").waitFor();
    await a.locator("dialog select").selectOption("new");
    await a.getByText("Spara ärende").click();
    await a.locator("article").getByText("Tak i Linköping").waitFor();
    await a.reload();
    await a.locator("article").getByText("Tak i Linköping").waitFor();
    await login(other, "colleague@example.com");
    await other.locator("article").getByText("Tak i Linköping").click();
    await a.locator("article").getByText("Tak i Linköping").click();
    await a.getByLabel("Ansvarig", { exact: true }).fill("Anna");
    await a.getByText("Spara ärende").click();
    await a.locator("article").getByText("Anna").waitFor();
    await other.locator("dialog select").selectOption("sent");
    await other.getByLabel("Meddelandeförslag").waitFor();
    await other.getByLabel("Ansvarig", { exact: true }).fill("Eva");
    await other.getByText("Spara ärende").click();
    await other.getByText(/En nyare version/).waitFor();
    assert.equal(await other.locator(".tf-draft, input[type=date]").count(), 0);
    assert.ok(await other.locator("dialog button[type=submit]").isDisabled());
    assert.equal(await other.getByLabel("Ansvarig", { exact: true }).inputValue(), "Eva");
    await other.getByRole("button", { name: "Avbryt" }).click();
    await other.getByLabel("Uppdatera ärenden").click();
    await other.locator("article").getByText("Anna").waitFor();
    // A background refresh must also protect a draft that is already open.
    await other.locator("article").getByText("Tak i Linköping").click();
    await other.locator("dialog select").selectOption("sent");
    await other.getByLabel("Kundens senaste svar").fill("Ingår hängrännor i priset?");
    await other.getByLabel("Meddelandeförslag").waitFor();
    await other.getByLabel("Intern anteckning").fill("Lokal notering");
    await other.getByRole("button", { name: "Kopiera text" }).click();
    await other.getByText("Kopierat", { exact: true }).waitFor();
    assert.match(await other.evaluate(() => window.roofClipboard.pop()), /hängrännorna/);
    const invalidBoards = [
      (row) => { delete row.updated_at; },
      (row) => { row.updated_at = "2026-02-31T12:00:00+00:00"; },
      (row) => { row.updated_at = "2026-12-24T12:00:00+16:00"; },
      (row) => { row.stage = "okänd"; },
      (row) => { row.phone = null; },
      (row, board) => { board.cases.push(row); },
      (row, board) => { board.cases.find((otherCase) => otherCase !== row).version = 2_147_483_648; },
    ];
    for (const corrupt of invalidBoards) {
      alterBoard.set(colleague, (board) => {
        corrupt(board.cases.find((row) => row.title === "Tak i Linköping"), board);
        return board;
      });
      await other.getByRole("button", { name: "Kopiera text" }).click();
      await other.getByRole("button", { name: "Kopiera text" }).waitFor();
      assert.deepEqual(
        await other.evaluate(() => window.roofClipboard),
        [],
        "En ofullständig läsning får inte godkännas",
      );
      await other.getByText(/Kunde inte verifiera aktuell kontaktstatus/).waitFor();
    }
    alterBoard.delete(colleague);
    const refreshed = other.waitForResponse((response) => response.url().endsWith("/rpc/roof_board"));
    await other.evaluate(() => window.dispatchEvent(new Event("focus")));
    await refreshed;
    await other.getByLabel("Meddelandeförslag").waitFor();
    await a.locator("article").getByText("Tak i Linköping").click();
    await a.locator("dialog select").selectOption("sent");
    await a.getByLabel("Kundens senaste svar").fill("Vänligen avstå från all kontakt. Vad kostar arbetet?");
    await a.getByText("Kontakta inte kunden", { exact: true }).waitFor();
    assert.equal(await a.locator(".tf-draft, input[type=date]").count(), 0);
    assert.equal(await a.getByText(/Önskad kanal/).count(), 0);
    await a.getByText("Spara och avsluta").click();
    await a.getByText(/Bekräfta kontaktspärren/).waitFor();
    await a.getByRole("checkbox").check();
    await a.getByText("Spara och avsluta").click();
    await a.locator("article").getByText("Kontakt spärrad").waitFor();
    // Kollegans flik har fortfarande den gamla ärendeversionen.
    offline.add(colleague);
    await other.getByRole("button", { name: "Kopiera text" }).click();
    const clipboard = () => other.evaluate(() => window.roofClipboard);
    assert.deepEqual(await clipboard(), [], "Gammalt utkast kopierades vid läsfel");
    await other.getByText(/Kunde inte verifiera aktuell kontaktstatus/).waitFor();
    assert.deepEqual(await clipboard(), [], "Läsfel får inte följas av fördröjd kopiering");
    assert.equal(await other.locator(".tf-draft textarea").count(), 0);
    assert.equal(
      await other.getByLabel("Meddelandeförslag").evaluate((preview) => getComputedStyle(preview).userSelect),
      "none",
    );
    offline.delete(colleague);
    await other.getByRole("button", { name: "Kopiera text" }).click();
    const warning = other.getByRole("alert").filter({ hasText: "Kontakt spärrad" });
    await warning.waitFor();
    assert.deepEqual(await clipboard(), [], "En bekräftad kontaktspärr måste också stoppa kopiering");
    assert.equal(await other.getByLabel("Intern anteckning").inputValue(), "Lokal notering");
    assert.ok(await warning.evaluate((element) => element === document.activeElement));
    assert.equal(await other.locator(".tf-draft, .tf-advice, input[type=date]").count(), 0);
    assert.ok(await other.locator("dialog button[type=submit]").isDisabled());
    await other.getByRole("button", { name: "Avbryt" }).click();
    const blocked = other.locator("article").filter({ hasText: "Tak i Linköping" });
    await blocked.getByText("Kontakt spärrad").waitFor();
    assert.equal(await blocked.locator(".tf-next").count(), 0);
    await blocked.getByText("Tak i Linköping").click();
    assert.ok(await other.locator("dialog select").isDisabled());
    assert.equal(await other.locator(".tf-draft, input[type=date]").count(), 0);
    await other.getByRole("button", { name: "Avbryt" }).click();
    await other.locator("article").getByText("Formulär från Berg").click();
    await other.locator("dialog select").selectOption("sent");
    await other.getByLabel("Meddelandeförslag").waitFor();
    await db.query("delete from roof_private.members where user_id = $1", [colleague]);
    await other.getByRole("button", { name: "Kopiera text" }).click();
    await other.getByText(/Kontot saknar/).waitFor();
    assert.deepEqual(await clipboard(), [], "Återkallad åtkomst måste stoppa kopiering");
    denied.add(u);
    await a.getByLabel("Uppdatera ärenden").click();
    await a.getByText(/Kontot saknar/).waitFor();
    assert.equal(await a.locator("article").count(), 0);
    await a.getByText("Logga ut").click();
    await login(a, "b@example.com");
    await a.getByText("Tak B", { exact: true }).waitFor();
    assert.equal(await a.locator("article").count(), 0);
    await a.getByText("Logga ut").click();
    await login(a, "no@example.com");
    await a.getByText(/Kontot saknar/).waitFor();
    assert.equal(await a.locator("article").count(), 0);
    await a.getByText("Logga ut").click();
    await a.getByText("Testa med fiktiva ärenden").click();
    await a.getByText("Exempeltak AB").waitFor();

    assert.equal(await a.locator("article").count(), 7);
    await a.locator(".tf-intro button").click();
    await a.getByLabel("Ärende", { exact: true }).fill("Demo i Ljungsbro");
    await a.locator("dialog select").selectOption("sent");
    await a.getByRole("button", { name: "Kopiera text" }).click();
    await a.getByText("Kopierat", { exact: true }).waitFor();
    assert.match(await a.evaluate(() => window.roofClipboard.pop()), /offert för Demo i Ljungsbro/);
    await a.locator("dialog select").selectOption("new");
    await a.getByText("Spara ärende").click();
    for (const stage of ["new", "visit", "sent", "followed"]) {
      const card = a.locator(".tf-" + stage + " article").filter({ hasText: "Demo i Ljungsbro" });
      await card.locator(".tf-next").click();
      await a.getByText("Spara ärende").click();
    }
    await a.getByText("Återställ", { exact: true }).click();
    assert.equal(await a.locator("article").count(), 7);
    await a.getByText("Prova tre kundsvar").click();
    await a.getByText("Prisfråga", { exact: true }).click();
    assert.match(await a.getByLabel("Meddelandeförslag").inputValue(), /hängrännorna/);
    await a.getByText("Senare kontakt", { exact: true }).click();
    assert.equal(await a.getByLabel("Meddelandeförslag").count(), 0);
    await a.getByText("Spara ärende").click();
    await a.getByText(/Bekräfta det föreslagna/).waitFor();
    await a.locator(".tf-advice button").click();
    const planned = await a.locator("input[type=date]").inputValue();
    await a.getByText("Spara ärende").click();
    await a.locator("article").getByText("Takbyte i Ljungsbro").click();
    assert.equal(await a.locator("input[type=date]").inputValue(), planned);
    await a.getByText("Kontaktstopp", { exact: true }).click();
    await a.getByText("Spara och avsluta").click();
    await a.getByText(/Bekräfta kontaktspärren/).waitFor();
    await a.getByRole("checkbox").check();
    await a.getByText("Spara och avsluta").click();
    const stopped = a.locator(".tf-followed article").filter({ hasText: "Takbyte i Ljungsbro" });
    await stopped.getByText("Kontakt spärrad").waitFor();
    assert.equal(await stopped.locator(".tf-next").count(), 0);
    await a.getByText("Prova samtal").click();
    await a.getByText("Offert på takbyte", { exact: true }).click();
    await a.locator(".tf-call-options button").first().click();
    await a.getByText("Telefon och sms", { exact: true }).click();
    await a.getByText("Granska i Takflödet").click();
    assert.equal(await a.getByLabel("Kund", { exact: true }).inputValue(), "Kim");
    assert.equal(await a.locator("article").count(), 7);
    await a.getByText("Spara ärende").click();
    assert.equal(await a.locator("article").count(), 8);
    await a.getByText("Återställ", { exact: true }).click();
    assert.ok(await a.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(errors, []);
    console.log(
      "PASS real bundle + local RPC in PGlite: mock login, form, save, reload, stale writes from 2 sessions, refresh, B isolated, revoked, logout, demo",
    );
  } finally {
    await br.close();
    await db.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
