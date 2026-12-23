// Runs the built app in a phone-sized browser against the real handler and the real SQL (in memory).
// Only the AI and the admin password are stand-ins. Usage: npm run build, then node halsa/check.mjs [folder for pictures]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "playwright";
import { createHandler } from "../supabase/functions/halsa/handler.ts";
import { addDays } from "../supabase/functions/halsa/model.ts";

const shots = process.argv[2] && resolve(process.argv[2]);
if (shots) await mkdir(shots, { recursive: true });
const PASSWORD = "provlosen", OWN = "blåbär & te", dist = resolve("dist");
const pad = value => String(value).padStart(2, "0");
const local = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const today = local(new Date());

// ---------- server ----------
const db = new PGlite();
await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
for (const name of ["halsa", "halsa_link"]) await db.exec(await readFile(new URL(`./migrations/20261223_${name}.sql`, import.meta.url), "utf8"));
const rpc = async (name, args = {}) => {
  const names = Object.keys(args), values = names.map(key => args[key] && typeof args[key] === "object" ? JSON.stringify(args[key]) : args[key]);
  return (await db.query(`select public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(", ")}) as r`, values)).rows[0]?.r ?? null;
};
const item = (name, grams, kcal, protein, carbs, fat, fiber = 0) => ({ name, grams, kcal, protein, carbs, fat, fiber });
const meal = (title, items, note = "") => ({ kind: "food", body: { title, items, ...items.reduce((sum, row) => ({ kcal: sum.kcal + row.kcal, protein: sum.protein + row.protein, carbs: sum.carbs + row.carbs, fat: sum.fat + row.fat, fiber: sum.fiber + row.fiber }), { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }), certainty: "medel", ...(note && { note }) } });
const asked = [];
const answers = {
  text: { message: "", drafts: [
    meal("Två ostsmörgåsar", [item("Rågbröd", 80, 180, 6, 33, 1.5, 6), item("Hushållsost", 30, 102, 8, 0, 8), item("Smör", 10, 72, 0, 0, 8)], "Räknade med två skivor bröd och smör på båda."),
    { kind: "drink", body: { title: "Kaffe med mjölk", ml: 250, kcal: 24, protein: 1.7, carbs: 2.4, fat: 0.8, fiber: 0, certainty: "hög" } }] },
  photo: { message: "", drafts: [meal("Lax med potatis och sallad", [item("Ugnsbakad lax", 150, 312, 32, 0, 20), item("Kokt potatis", 200, 160, 4, 34, 0.2, 3), item("Sallad med dressing", 80, 70, 1, 4, 5.5, 1.5)], "Laxen mättes mot tallriken.")] },
  workout: { message: "", drafts: [{ kind: "workout", body: { title: "Löpning", minutes: 31, km: 5.4, kcal: 410 } }] },
  nothing: { message: "Skriv vad du åt och ungefär hur mycket.", drafts: [] },
};
const handle = createHandler({
  rpc, isAdmin: async token => token === PASSWORD, now: () => new Date(),
  ask: async input => { asked.push(input); await new Promise(done => setTimeout(done, 350)); return structuredClone(input.image ? answers.photo : /sprang/i.test(input.text) ? answers.workout : /smörgås/i.test(input.text) ? answers.text : answers.nothing); },
});
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
let onlyStartPage = false;
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const file = /^\/halsa\/?$/.test(pathname) ? onlyStartPage ? "/index.html" : "/halsa/index.html" : pathname;
  try { const data = await readFile(dist + file); response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }).end(data); }
  catch { response.writeHead(404).end(); }
}).listen(0);
const site = `http://localhost:${server.address().port}`;

// ---------- phone ----------
const browser = await chromium.launch(process.env.CHROME_PATH || process.platform === "linux" ? { executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome" } : {});
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "sv-SE", timezoneId: "Europe/Stockholm" };
let online = true;
async function open(options = {}) {
  const context = await browser.newContext({ ...phone, serviceWorkers: "block", ...options });
  await context.route("https://*.functions.supabase.co/halsa", async route => {
    if (!online) return route.abort("internetdisconnected");
    const request = route.request();
    const answer = await handle(new Request("https://server.test/halsa", { method: request.method(), headers: request.headers(), body: request.method() === "POST" ? request.postData() : undefined }));
    return route.fulfill({ status: answer.status, headers: Object.fromEntries(answer.headers), body: await answer.text() });
  });
  const page = await context.newPage();
  page.on("pageerror", error => { throw error; });
  // A request cut off by a reload is reported as an error too. The steps below notice real ones.
  page.on("console", message => { if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) throw new Error(message.text()); });
  return page;
}
const page = await open();
const shot = async (name, full = false) => { if (shots) { await page.waitForTimeout(1100); await page.screenshot({ path: `${shots}/${name}.png`, fullPage: full }); } };
const button = (name, scope = page) => scope.getByRole("button", { name, exact: typeof name === "string" });
const sheet = page.locator("dialog[open]");
const saved = async (kind, where = "true") => Number((await db.query(`select count(*) from public.halsa_entries where kind='${kind}' and removed_at is null and ${where}`)).rows[0].count);
const until = async (check, message) => { for (let i = 0; i < 60; i++) { if (await check()) return; await page.waitForTimeout(50); } assert.fail(message); };
const noOverflow = async name => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${name} is wider than the phone`);

try {
  // Sign in and set the goal.
  await page.goto(`${site}/halsa`);
  await page.getByLabel("Lösenord").fill("fel");
  await button("Logga in").click();
  await page.getByText("Lösenordet stämmer inte.").waitFor();
  await shot("01-logga-in");
  await page.getByLabel("Lösenord").fill(PASSWORD);
  await button("Logga in").click();
  await page.getByRole("heading", { name: "Välj ett lösenord" }).waitFor();
  await page.getByLabel("Nytt lösenord").fill(OWN);
  await noOverflow("Password");
  await shot("01b-valj-losenord");
  await button("Spara lösenordet").click();
  await page.getByRole("heading", { name: /Var är du nu/ }).waitFor();
  for (const [label, value] of [["Vikt nu", "92"], ["Målvikt", "86"], ["Längd", "183"], ["Födelseår", "1984"]]) await page.getByLabel(label).fill(value);
  await page.getByText(/kcal om dagen/).waitFor();
  await noOverflow("Setup");
  await shot("02-mal", true);
  await button("Börja logga").click();
  await page.getByRole("heading", { name: "Idag" }).waitFor();
  await until(() => saved("weight").then(count => count === 1), "The first weight was not saved");

  // Write a sentence, change an amount, save.
  await button("Vad åt du?").click();
  await page.getByLabel("Beskriv med egna ord").fill("två smörgåsar med ost och en kaffe med mjölk");
  await button("Räkna ut").click();
  await page.getByRole("heading", { name: /Stämmer det här/ }).waitFor();
  assert.equal(asked.at(-1).weight, null, "Food descriptions should not reveal body weight");
  await noOverflow("Review");
  await shot("03-uträkning");
  await button("Ändra", sheet.getByRole("region", { name: "Två ostsmörgåsar" })).click();
  await sheet.getByLabel("Gram Hushållsost").fill("60");
  await sheet.getByText("480").first().waitFor();
  await button("Spara").click();
  await until(() => saved("food").then(count => count === 1), "The meal was not saved");
  assert.ok(Math.abs(Date.now() - (await db.query("select at from public.halsa_entries where kind='food'")).rows[0].at) < 120_000, "A new meal should carry the time it was logged");
  assert.equal(await saved("drink"), 1);
  assert.equal((await db.query("select body->>'kcal' as kcal from public.halsa_entries where kind='food'")).rows[0].kcal, "456");

  // Photo straight from the bar.
  const photo = Buffer.from(await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 2400, height: 1800 }), paint = canvas.getContext("2d");
    const disc = (x, y, rx, ry, color) => { paint.fillStyle = color; paint.beginPath(); paint.ellipse(x, y, rx, ry, 0, 0, 7); paint.fill(); };
    paint.fillStyle = "#7d5a3c"; paint.fillRect(0, 0, 2400, 1800);
    disc(1200, 900, 780, 780, "#f3efe8"); disc(1200, 900, 640, 640, "#fbf9f5"); disc(1010, 760, 330, 150, "#ec8a5e");
    for (const [x, y] of [[1400, 1100], [1540, 960], [1310, 1250], [1580, 1180]]) disc(x, y, 110, 95, "#f0d88a");
    for (let i = 0; i < 26; i++) disc(860 + (i * 83) % 300, 1100 + (i * 57) % 240, 60, 38, i % 3 ? "#5f9a45" : "#86b95d");
    return canvas.toDataURL("image/jpeg", .9);
  }).then(url => url.split(",")[1]), "base64");
  const beforePhoto = asked.length;
  await page.locator(".dock input[type=file]").setInputFiles({ name: "lunch.jpg", mimeType: "image/jpeg", buffer: photo });
  await sheet.getByAltText("Bilden du tog").waitFor();
  assert.equal(asked.length, beforePhoto);
  await button("Räkna ut").click();
  await page.getByRole("heading", { name: /Stämmer det här/ }).waitFor();
  assert.ok(asked.at(-1).image.length < 700_000, "The photo should be small enough to send on a slow connection");
  await shot("04-foto");
  await button("Spara").click();
  await until(() => saved("food", "thumb like 'data:image/jpeg%'").then(count => count === 1), "The photo's thumbnail was not saved");

  // Water, with undo.
  await button("Lägg till 5 dl vatten").click();
  await button("Lägg till 33 cl vatten").click();
  await until(() => saved("drink").then(count => count === 3), "Water was not saved");
  await button("Ångra").click();
  await until(() => saved("drink").then(count => count === 2), "Undo did not remove the glass");

  // Sleep, training, steps and mood by hand.
  await button(/^Sömn/).click();
  await sheet.getByLabel("Somnade").fill("23:10");
  await sheet.getByLabel("Vaknade").fill("06:25");
  await sheet.getByText("7 h 15 min sömn").waitFor();
  await button("Spara sömnen").click();
  await button("Lägg till pass").click();
  await sheet.getByRole("radio", { name: "Fotboll" }).check();
  await sheet.getByRole("radio", { name: "Hårt" }).check();
  await noOverflow("Workout");
  await shot("05-pass");
  await button("Spara passet").click();
  await button(/^Steg/).click();
  await sheet.getByRole("textbox", { name: "Antal steg" }).fill("6400");
  await button("Spara stegen").click();
  await button("Bra").click();
  await until(() => saved("mood").then(count => count === 1), "The mood was not saved");
  await button("Toppen").click();
  await until(() => saved("mood", "body->>'level'='5'").then(count => count === 1), "Changing the mood should replace it");
  assert.equal(await saved("mood"), 1);

  // The AI understands training too, and says what it needs when it finds nothing.
  await button("Vad åt du?").click();
  await page.getByLabel("Beskriv med egna ord").fill("hej");
  await button("Räkna ut").click();
  await page.getByRole("alert").getByText("Skriv vad du åt").waitFor();
  await page.getByLabel("Beskriv med egna ord").fill("sprang 5,4 km på 31 minuter");
  await button("Räkna ut").click();
  await page.getByRole("heading", { name: /Stämmer det här/ }).waitFor();
  await button("Spara").click();
  await until(() => saved("workout").then(count => count === 2), "The run was not saved");

  assert.equal(asked.at(-1).weight, 92);

  // One tap repeats a meal.
  await button("Vad åt du?").click();
  await shot("06-logga");
  await button(/Kaffe med mjölk/, sheet).click();
  await until(() => saved("drink").then(count => count === 3), "The repeated coffee was not saved");

  // No coverage: the change shows, waits and arrives later.
  online = false;
  await button("Lägg till 2 dl vatten").click();
  await page.getByText(/Utan nät, 1 väntar/).waitFor();
  await page.reload();
  await page.getByText(/Utan nät/).waitFor();
  online = true;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await until(() => saved("drink").then(count => count === 4), "The queued glass never arrived");
  await page.getByText(/Utan nät/).waitFor({ state: "detached" });

  // Apple Health delivers through its own key.
  await button("Inställningar").click();
  await button("Koppla Apple Hälsa").click();
  const header = await page.locator(".copy code").nth(1).innerText();
  assert.match(header, /^Bearer hk_[0-9a-f]{64}$/);
  for (const name of ["1. Koppla hälsomått", "2. Koppla träningspass"]) {
    const url = new URL(await page.getByRole("link", { name }).getAttribute("href"));
    assert.equal(url.protocol.toLowerCase(), "com.healthexport:", "The key may only go to the export app on the phone");
    assert.equal(url.searchParams.get("headers"), `Authorization,${header}`);
    assert.equal(url.searchParams.get("enabled"), "true");
  }
  await noOverflow("Settings");
  // Never save an image of the write key, including test keys.
  // Five weeks of days, the way Health Auto Export writes them.
  const zone = -new Date().getTimezoneOffset(), offset = `${zone < 0 ? "-" : "+"}${pad(Math.abs(zone) / 60 | 0)}${pad(Math.abs(zone) % 60)}`;
  const days = Array.from({ length: 34 }, (_, i) => addDays(today, i - 33)), wave = (i, size) => Math.round(Math.sin(i * 2.4) * size + Math.cos(i * 1.1) * size / 2);
  const metric = (name, units, data) => ({ name, units, data });
  const body = { data: {
    metrics: [
      metric("step_count", "count", days.map((day, i) => ({ date: `${day} 00:00:00 ${offset}`, qty: 7900 + wave(i, 2400) }))),
      metric("resting_heart_rate", "count/min", days.map(day => ({ date: `${day} 00:00:00 ${offset}`, qty: 56 }))),
      metric("active_energy", "kJ", days.map((day, i) => ({ date: `${day} 00:00:00 ${offset}`, qty: 2200 + wave(i, 500) }))),
      metric("weight_body_mass", "kg", days.slice(0, -1).filter((_, i) => i % 2 === 0).map((day, i) => ({ date: `${day} 06:50:00 ${offset}`, qty: 93.4 - i * 0.085 + wave(i, 0.4) / 2 }))),
      metric("sleep_analysis", "hr", days.map((day, i) => { const total = 7.1 + wave(i, 10) / 14; return { date: `${day} 00:00:00 ${offset}`, totalSleep: total, deep: total * .17, rem: total * .23, core: total * .6, sleepStart: `${addDays(day, -1)} 23:05:00 ${offset}`, sleepEnd: `${day} 06:30:00 ${offset}` }; })),
    ],
    workouts: days.filter((_, i) => i % 3 === 0).map((day, i) => ({ id: `W${i}`, name: i % 2 ? "Outdoor Run" : "Traditional Strength Training", start: `${day} 17:00:00 ${offset}`, end: `${day} 17:45:00 ${offset}`, duration: 2700 })),
  } };
  const delivery = await handle(new Request("https://server.test/halsa", { method: "POST", headers: { Authorization: header }, body: JSON.stringify(body) }));
  assert.equal(delivery.status, 200);
  // A consistent time of contact in the synthetic morning screenshot.
  await db.query("update public.halsa_keys set used_at = $1 where scope = 'apple'", [`${today}T07:57:00${offset}`]);
  await rpc("halsa_save", { p_entries: days.slice(0, -1).filter((_, i) => i % 6 !== 4).flatMap((day, i) => [
    { id: crypto.randomUUID(), day, at: `${day}T12:00:00Z`, kind: "food", source: "ai", body: { title: "Dagens mat", kcal: 2150 + wave(i, 260), protein: 124 + wave(i, 18), carbs: 210, fat: 70 } },
    { id: crypto.randomUUID(), day, at: `${day}T13:00:00Z`, kind: "drink", source: "manual", body: { title: "Vatten", ml: 1900 + wave(i, 400), kcal: 0 } },
    { id: crypto.randomUUID(), day, at: `${day}T18:00:00Z`, kind: "mood", source: "manual", body: { level: 3 + (i % 3 === 0 ? 1 : i % 7 === 0 ? -1 : 0) } }]) });

  // The day and the journey, with history.
  await button("Idag").click();
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await page.locator(".card", { hasText: "Steg" }).getByText(/av 8/).waitFor();
  await page.getByText("6 kg kvar").waitFor();
  await page.locator(".messages .message").waitFor({ state: "detached" });
  await noOverflow("Today");
  await shot("08-idag"); await shot("09-idag-hela", true);
  const localCalls = asked.length;
  const portrait = async name => {
    if (!shots) return;
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${shots}/${name}.jpg`, type: "jpeg", quality: 90, scale: "css" });
  };
  await page.clock.setFixedTime(new Date(`${today}T08:15:00`));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.getByRole("heading", { name: "God morgon" }).waitFor();
  await page.getByText("56 bpm", { exact: true }).first().waitFor();
  await portrait("morgon");
  await page.locator(".daily-tip").click();
  await sheet.getByText(/din median/).waitFor();
  await sheet.getByRole("searchbox").fill("Hur mycket har jag druckit idag?");
  await button("Visa svar").click();
  await sheet.getByText(/liter loggat/).waitFor();
  await noOverflow("Reading");
  await button("Stäng", sheet).click();

  // Verify a local calendar file cannot leak event text to the diary or the network.
  const markers = ["LOCAL_LABEL_12345", "PRIVATE_ROOM_8642", "PRIVATE_DESCRIPTION_9765"];
  const leaked = [];
  const inspect = request => {
    const payload = request.url() + " " + (request.postData() ?? "");
    if (markers.some(marker => payload.includes(marker)) || /"(?:from|to)":"(?:23:49|11:37)"/.test(payload)) leaked.push("local marker");
  };
  page.on("request", inspect);
  await button("Veckan efter").click();
  await sheet.getByRole("heading", { name: "Mitt schema" }).waitFor();
  await button("Läs in flera pass", sheet).click();
  const tempDay = addDays(today, 7);
  const a = tempDay.split("-").join(""), b = addDays(tempDay, 1).split("-").join("");
  const event = ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "SUMMARY:" + markers[0], "LOCATION:" + markers[1], "DESCRIPTION:" + markers[2],
    "DTSTART:" + a + "T234900", "DTEND:" + b + "T113700", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  await sheet.locator('input[type=file]').setInputFiles({ name: "own.ics", mimeType: "text/calendar", buffer: Buffer.from(event) });
  await button("Spara en ny rad", sheet).click();
  await sheet.getByText("Dina tider är sparade.").waitFor();
  const localData = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(markers.every(m => !localData.includes(m)));
  const dates = await page.evaluate(() => JSON.parse(localStorage.getItem("halsa.roster")));
  assert.deepEqual(dates, [{ day: tempDay, from: "23:49", to: "11:37" }]);
  await sheet.locator(".shift-defined").first().click();
  await button("Ta bort raden", sheet).click();
  await button("Ja, ta bort raden", sheet).click();
  await sheet.getByText("Raden är borttagen.").waitFor();
  await button("Stäng", sheet).click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("halsa.roster")).length), 0);
  page.off("request", inspect);
  assert.deepEqual(leaked, []);

  // Work times are entered and previewed locally. A shift may cross midnight.
  const fits = async name => assert.equal(await sheet.evaluate(el => el.scrollWidth - el.clientWidth), 0, name);
  await button(/Mitt schema/).click();
  for (const width of [320, 430, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await noOverflow(`Day at ${width} px`);
    await fits(`Schedule at ${width} px`);
  }
  await button("Lägg in en dag", sheet).click();
  await button("Natt", sheet).click();
  await sheet.getByText(/nästa dag/).waitFor();
  await sheet.getByLabel("Preliminärt pass").check();
  await fits("Edit shift");
  await button("Spara i schemat", sheet).click();
  await button("Stäng", sheet).click();
  await page.locator(".my-shift").getByText(/Prel\./).waitFor();
  await button(/Mitt schema/).click();
  await sheet.locator(".selected .shift-defined").click();
  assert.ok(await sheet.getByLabel("Preliminärt pass").isChecked());
  await sheet.getByLabel("Preliminärt pass").uncheck();
  await button("Spara i schemat", sheet).click();
  await button("Läs in flera pass", sheet).click();
  await sheet.getByLabel("Datum och tider").fill(`${today} 21-07\n${addDays(today, 1)} ledig\n${addDays(today, 2)} 14-22\n${addDays(today, 3)} 07-16`);
  await button("Granska tider", sheet).click();
  await sheet.getByText(/Dubletter 1/).waitFor();
  await fits("Preview times");
  await button("Spara 3 nya rader", sheet).click();
  await sheet.getByText("Dina tider är sparade.").waitFor();
  await portrait("schema");
  // The next two shifts may be in the next week on Friday, Saturday or Sunday.
  if (!await sheet.locator(".shift-review").count()) {
    await button("Nästa schemavecka", sheet).click();
    await sheet.getByText("9 h mellan passen").click();
    await fits("Time between weeks");
    await button("Föregående schemavecka", sheet).click();
  } else {
    await sheet.getByText("9 h mellan passen").click();
    await sheet.getByText(/Från sent till tidigt/).waitFor();
    await fits("Time between shifts");
    await portrait("mellan-pass");
  }
  await fits("Schedule");
  const [backup] = await Promise.all([page.waitForEvent("download"), button("Spara en kopia av mina tider", sheet).click()]);
  assert.equal(backup.suggestedFilename(), "mina-tider.txt");
  const content = await readFile(await backup.path(), "utf8");
  assert.equal(content.trim().split("\n").length, 4);
  await button("Läs in flera pass", sheet).click();
  await sheet.locator('input[type=file]').setInputFiles({ name: "mina-tider.txt", mimeType: "text/plain", buffer: Buffer.from(content) });
  await sheet.getByText(/Dubletter 4/).waitFor();
  assert.ok(await button("Spara 0 nya rader", sheet).isDisabled());
  await button("Stäng", sheet).click();
  await button("Nästa schemavecka", sheet).click();
  await button("Föregående schemavecka", sheet).click();
  await sheet.locator(".selected .shift-defined").click();
  await sheet.getByLabel("Börjar").fill("20:30");
  await button("Spara i schemat", sheet).click();
  await button("Stäng", sheet).click();
  await page.locator(".my-shift").getByText(/20:30/).waitFor();
  await page.clock.setFixedTime(new Date(`${today}T22:15:00`));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.getByRole("heading", { name: "Hej i natten" }).waitFor();
  await page.locator(".my-shift").getByText(/till 07:00 imorgon/).waitFor();
  await portrait("nattpass");
  const actualRoster = await page.evaluate(() => localStorage.getItem("halsa.roster"));
  await button(/Min rytm/).click();
  await sheet.getByText(/Om du bytt pass/).waitFor();
  for (const width of [320, 430, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await fits(`My rhythm at ${width} px`);
  }
  await portrait("min-rytm");
  await button("Jag varvar ner", sheet).click();
  await page.getByRole("heading", { name: "Dags att landa" }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Dags att landa" }).waitFor();
  await button(/Min rytm/).click();
  await button("Jag vaknade nyss", sheet).click();
  await page.getByRole("heading", { name: "God morgon" }).waitFor();
  await page.locator(".rhythm-line").getByText("Vaknade 22:15").waitFor();
  await button(/Min rytm/).click();
  await button("Följ sömn och schema automatiskt", sheet).click();
  await page.getByRole("heading", { name: "Hej i natten" }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("halsa.roster")), actualRoster);
  assert.equal(asked.length, localCalls, "Rhythm changes are always local");

  // A low check-in is immediately reflected in the greeting. Statistics can be put away.
  await button("Tungt").click();
  await page.locator(".daily-tip").getByText("Gör det lite lättare i dag").waitFor();
  await button("Lugn vy").click();
  assert.equal(await page.locator(".ring, .reading-strip, .cards").count(), 0);
  await button("En stund för mig").click();
  await button("Landa", sheet).click();
  await button("Nästa när jag vill", sheet).click();
  await button("Nästa när jag vill", sheet).click();
  await button("Hjälp mig hitta orden", sheet).click();
  await sheet.getByText("Inget skickas från appen.").waitFor();
  await button("Annan formulering", sheet).click();
  await button("Lite pepp", sheet).click();
  await button("Stress", sheet).click();
  await sheet.getByText(/släppa en enda sak/).waitFor();
  await button("Saknad", sheet).click();
  await sheet.getByText(/att sakna någon/).waitFor();
  await button("Saknad", sheet).click();
  await button("Annat förslag", sheet).click();
  for (const width of [320, 430, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await fits(`Support at ${width} px`);
  }
  await portrait("pepp");
  await button("Det vill jag göra", sheet).click();
  assert.ok(await page.evaluate(() => !/Stress|Saknad/.test(JSON.stringify(localStorage))), "Temporary feelings are not saved");
  await button("Det gjorde jag").click();
  await page.getByText("Fint att du gav dig den stunden.").waitFor();
  await button("Idag").click();
  await portrait("lugn");
  await noOverflow("Quiet day");
  await page.reload();
  await page.getByText("Fint att du gav dig den stunden.").waitFor();
  await button("Visa mål").click();
  await page.locator(".my-shift").getByText(/till 07:00 imorgon/).waitFor();
  await button("Toppen").click();
  await until(() => saved("mood", "body->>'level'='5'").then(n => n === 1), "Mood after support");
  assert.equal(asked.length, localCalls, "Private work times and support must not call AI");
  await page.clock.setFixedTime(new Date());
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  await button("Vad åt du?").click();
  await sheet.getByLabel("Använd AI vid behov").uncheck();
  await sheet.getByLabel("Beskriv med egna ord").fill("en portion okänd gryta och ett ägg");
  await button("Räkna ut").click();
  await sheet.getByText(/inte att tolka lokalt/).waitFor();
  await sheet.getByLabel("Använd AI vid behov").check();
  await sheet.getByLabel("Beskriv med egna ord").fill("fyra godisbitar lösgodis och en portion laxlasagne");
  await button("Räkna ut").click();
  await sheet.getByText("526", { exact: true }).waitFor();
  await sheet.getByText(/Lösgodis 32 g/).waitFor();
  await sheet.getByText(/Laxlasagne 310 g/).waitFor();
  await noOverflow("Two meal rows");
  await portrait("maltid");
  assert.equal(await saved("food", "body->>'title'='Laxlasagne'"), 0);
  await button("Ändra", sheet.getByRole("region", { name: "Laxlasagne" })).click();
  await sheet.getByLabel("Gram Laxlasagne").fill("");
  await sheet.getByLabel("Gram Laxlasagne").pressSequentially("400");
  await sheet.getByText("644", { exact: true }).waitFor();
  await sheet.getByText("Spara som snabbval").click();
  await sheet.getByLabel("Namn på måltiden").fill("Min matlåda");
  await button("Spara", sheet).click();
  await until(() => saved("food", "body->>'title'='Laxlasagne' and body->>'kcal'='524'").then(c => c === 1), "Corrected lunch missing");
  await button("Vad åt du?").click();
  await button("Min matlåda", sheet).click();
  await sheet.getByText(/Laxlasagne 400 g/).waitFor();
  await button("Lägg till från matbanken").click();
  await sheet.getByRole("searchbox").fill("banan");
  await sheet.locator(".bank-results button").first().click();
  await sheet.getByLabel("Mängd i gram").fill("125");
  await button("Kom ihåg min portion").click();
  await sheet.getByText("Kalium").waitFor();
  await noOverflow("Nutrients");
  await portrait("matbank");
  await button("Granska 125 g").click();
  await sheet.getByText(/Banan 125 g/).waitFor();
  await button("Stäng", sheet).click();
  await button("Vad åt du?").click();
  await sheet.getByLabel("Beskriv med egna ord").fill("två bananer");
  await button("Räkna ut").click();
  await sheet.getByText(/Banan 250 g/).waitFor();
  await button("Stäng", sheet).click();
  assert.equal(asked.length, localCalls, "Reference data, local advice and saved meals must never call AI");
  await button("Resan").click();
  await page.getByText(/omkring/).waitFor();
  await noOverflow("Journey");
  await shot("10-resan"); await shot("11-resan-hela", true);
  await page.getByRole("radio", { name: "90 dagar" }).check();
  await page.locator(".charts:not(.dim)").waitFor();
  await page.getByText("Visa dagarna som tabell").click();
  assert.ok(await page.locator("tbody tr").count() > 30);

  // Another day opens on its own, and rows can be changed and removed there.
  await button("Idag").click();
  await button("Veckan före").click();
  await page.getByText("Dagens mat").waitFor();
  await button(/Dagens mat/).click();
  await button("Ta bort", sheet).click();
  await page.getByText("Lägg till dagens första mål").waitFor();
  await button("Ångra").click();
  await page.getByText("Dagens mat").waitFor();

  // The other look, and signing out.
  await button("Inställningar").click();
  await page.getByRole("radio", { name: "Skog" }).check();
  await button("Idag").click(); await button("Idag").click();
  await page.getByRole("heading", { name: "Idag" }).waitFor();
  await shot("12-skog");
  await button("Inställningar").click();
  await page.getByText("Byt lösenord").click();
  await page.getByLabel("Nytt lösenord").waitFor();
  await shot("13-uppgifter");
  await button("Logga ut").click();
  await page.getByLabel("Lösenord").waitFor();
  await until(async () => Number((await db.query("select count(*) from public.halsa_keys where scope='app'")).rows[0].count) === 0, "Sign-out did not invalidate the device key");
  assert.ok(await page.evaluate(() => ["key", "draft", "meals", "portions", "state", "roster", "companion", "quiet-day", "rhythm"].every(k => !localStorage.getItem("halsa." + k))));

  // Another device: the link and the password are enough.
  const other = await open({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  await other.goto(`${site}/halsa`);
  await other.getByLabel("Lösenord").fill(OWN);
  await other.getByRole("button", { name: "Logga in" }).click();
  await other.getByRole("heading", { name: "Idag" }).waitFor();
  await other.getByText("Två ostsmörgåsar").first().waitFor();
  if (shots) { await other.waitForTimeout(1100); await other.screenshot({ path: `${shots}/14-dator.png` }); }
  await other.context().close();

  // A one-time link: choose a password and be signed in. The link is dead afterwards.
  const link = `hk_${"5a".repeat(16)}`, forgot = await open();
  await db.query("insert into public.halsa_keys(hash, scope) values ($1, 'link')", [createHash("sha256").update(link).digest("hex")]);
  await forgot.goto(`${site}/halsa#valj=${link}`);
  await forgot.getByLabel("Nytt lösenord").fill("nytt lösenord");
  if (shots) { await forgot.waitForTimeout(600); await forgot.screenshot({ path: `${shots}/15-lank.png` }); }
  await forgot.getByRole("button", { name: "Spara lösenordet" }).click();
  await forgot.getByRole("heading", { name: "Idag" }).waitFor();
  assert.equal(new URL(forgot.url()).hash, "", "The key should not stay in the address");
  await forgot.goto("about:blank");
  await forgot.goto(`${site}/halsa#valj=${link}`);
  await forgot.getByLabel("Nytt lösenord").fill("ett till");
  await forgot.getByRole("button", { name: "Spara lösenordet" }).click();
  await forgot.getByText("Länken är redan använd").waitFor();
  await forgot.getByRole("button", { name: "Jag har redan ett lösenord" }).click();
  await forgot.getByRole("heading", { name: "Idag" }).waitFor();
  await forgot.context().close();

  // Installed app: opens without coverage from the phone's own copy, also when the host answers
  // /halsa with the start page.
  onlyStartPage = true;
  const installed = await open({ serviceWorkers: "allow" });
  await installed.goto(`${site}/halsa`);
  await installed.getByLabel("Lösenord").waitFor();
  await installed.evaluate(async () => { await navigator.serviceWorker.ready; });
  await installed.waitForTimeout(300);
  await installed.reload();
  await installed.context().setOffline(true);
  await installed.goto(`${site}/halsa`);
  await installed.getByRole("heading", { name: "Hälsa" }).waitFor();
  console.log(`Hälsa OK. Sign-in, own password, another device, one-time link, goal, text, photo, water, sleep, training, steps, mood, repeat, offline queue, Apple Health, morning, flexible shifts, wake time, support, quiet mode, meal bank, privacy, history, undo and offline start.${shots ? ` Pictures in ${shots}.` : ""}`);
} catch (error) {
  if (shots) await page.screenshot({ path: `${shots}/fel.png` }).catch(() => {});
  throw error;
} finally { await browser.close(); server.close(); await db.close(); }
