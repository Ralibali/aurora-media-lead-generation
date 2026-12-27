// Runs the built app in a phone-sized browser against the real handler and the real SQL (in memory).
// Only the AI and the admin password are stand-ins. Usage: npm run build, then node halsa/check.mjs [folder for pictures]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "playwright";
import { cleanCoach } from "../supabase/functions/halsa/coach.ts";
import { createHandler } from "../supabase/functions/halsa/handler.ts";
import { addDays } from "../supabase/functions/halsa/model.ts";
import { mondayOf } from "../supabase/functions/halsa/year.ts";

const shots = process.argv[2] && resolve(process.argv[2]);
if (shots) await mkdir(shots, { recursive: true });
const PASSWORD = "provlosen", OWN = "blåbär & te", dist = resolve("dist");
const pad = value => String(value).padStart(2, "0");
const local = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const today = local(new Date());

// ---------- server ----------
const db = new PGlite();
await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
for (const name of ["20261223_halsa", "20261223_halsa_link", "20261224_halsa_more", "20261227_halsa_year"]) await db.exec(await readFile(new URL(`./migrations/${name}.sql`, import.meta.url), "utf8"));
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
  workout: { message: "", drafts: [{ kind: "workout", body: { title: "Längdskidor", minutes: 40, met: 6.8, kcal: 355 } }] },
  nothing: { message: "Skriv vad du åt och ungefär hur mycket.", drafts: [] },
};
// The interview: two questions to follow up on, and then a plan.
const coached = [], thisYear = Number(today.slice(0, 4)) + (today.slice(5, 7) === "12" ? 1 : 0);
const coachAnswers = {
  questions: { message: "", questions: [
    { question: "Hur långt springer du i dag utan att stanna?", options: ["Inte alls", "Ett par kilometer", "Fem kilometer"] },
    { question: "Vad vill du helst läsa mer av?", options: ["Romaner", "Fackböcker", "Det jag har hemma"] }] },
  plan: { message: "", vision: "Jag orkar mer, springer milen och har tid för en bra bok.", stages: ["Kom i gång mjukt", "Bygg på", "Håll i över sommaren", "Gå i mål"], goals: [
    { id: "milen", area: "health", title: "Springa milen", due: `${thisYear}-12-15`, measure: { kind: "count", unit: "km", from: 0, to: 10 }, milestones: [{ id: "five", title: "5 km i lugn takt", due: `${thisYear}-12-01` }], tasks: [{ id: "run01", title: "Löpning 30 min", small: "Promenad 10 min", times: 2, minutes: 30, auto: "workout" }] },
    { id: "books", area: "joy", title: "Läsa 12 böcker", measure: { kind: "count", unit: "böcker", from: 0, to: 12 }, milestones: [{ id: "book3", title: "3 böcker lästa", due: `${thisYear}-12-10` }], tasks: [{ id: "read1", title: "Läs 20 min", small: "Läs en sida", times: 5, minutes: 20 }] },
    { id: "close", area: "friends", title: "Träffa vännerna oftare", measure: { kind: "ticked", unit: "träffar", to: 20 }, milestones: [], tasks: [{ id: "meet1", title: "Träffa en vän", small: "Skicka ett kort hej", times: 1, minutes: 60 }] }] },
};
const handle = createHandler({
  coach: async input => { coached.push(input); await new Promise(done => setTimeout(done, 300)); return cleanCoach(input.step, structuredClone(coachAnswers[input.step === "questions" ? "questions" : "plan"]), input); },
  rpc, isAdmin: async token => token === PASSWORD, now: () => new Date(),
  ask: async input => { asked.push(input); await new Promise(done => setTimeout(done, 350)); return structuredClone(input.image ? answers.photo : /längdskid/i.test(input.text) ? answers.workout : /smörgås/i.test(input.text) ? answers.text : answers.nothing); },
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
const portrait = async name => {
  if (!shots) return;
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${shots}/${name}.jpg`, type: "jpeg", quality: 90, scale: "css" });
};
const button = (name, scope = page) => scope.getByRole("button", { name, exact: typeof name === "string" });
const sheet = page.locator("dialog[open]");
const saved = async (kind, where = "true") => Number((await db.query(`select count(*) from public.halsa_entries where kind='${kind}' and removed_at is null and ${where}`)).rows[0].count);
const until = async (check, message) => { for (let i = 0; i < 60; i++) { if (await check()) return; await page.waitForTimeout(50); } assert.fail(message); };
/** Once it is answered, the question about mood folds to one row. */
const feel = async name => { const felt = button(/^Det känns/); if (await felt.isVisible()) await felt.click(); await button(name).click(); };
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
  await button("Skriv här…").click();
  await page.getByLabel("Beskriv med egna ord").fill("två smörgåsar med ost och en kaffe med mjölk");
  await button("Räkna ut").click();
  await page.getByRole("heading", { name: /Stämmer det här/ }).waitFor();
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
  const byHand = async way => { await sheet.getByText("Andra sätt och AI").click(); await button(way, sheet).click(); };
  await button(/^Sömn/).click();
  await byHand("Sömn med klockslag");
  await sheet.getByLabel("Somnade").fill("23:10");
  await sheet.getByLabel("Vaknade").fill("06:25");
  await sheet.getByText("7 h 15 min sömn").waitFor();
  await button("Spara sömnen").click();
  const activityCard = page.getByRole("region", { name: "Aktivitet" });
  await button("Lägg till", activityCard).click();
  await byHand("Aktivitet från lista");
  await sheet.getByRole("radio", { name: "Fotboll" }).check();
  await sheet.getByRole("radio", { name: "Hårt" }).check();
  await noOverflow("Workout");
  await shot("05-pass");
  await button("Spara aktiviteten").click();
  // (10 - 1) x 92 kg x 45 minutes, on top of the ordinary day.
  await activityCard.getByText("45 min, 620 kcal").waitFor();
  await button(/Visa hur målet räknas/).click();
  await sheet.getByText("+621").or(sheet.getByText("+620")).first().waitFor();
  await noOverflow("Target");
  await portrait("dagsmal");
  const goal = async () => Number((await sheet.locator(".sum-total dd").first().innerText()).replace(/\D/g, ""));
  const withMovement = await goal();
  await sheet.getByLabel("Räkna in rörelse i dagens mål").uncheck();
  await until(async () => await goal() === withMovement - 620, "The target should fall when movement is left out");
  await sheet.getByLabel("Räkna in rörelse i dagens mål").check();
  await until(async () => (await rpc("halsa_export")).profile.moves === undefined, "The choice was not saved");
  await button("Stäng", sheet).click();
  await page.locator("button.card").filter({ hasText: "Steg" }).click();
  await sheet.getByRole("textbox", { name: "Antal steg" }).fill("6400");
  await button("Spara stegen").click();
  await button("Bra").click();
  await until(() => saved("mood").then(count => count === 1), "The mood was not saved");
  await feel("Toppen");
  await until(() => saved("mood", "body->>'level'='5'").then(count => count === 1), "Changing the mood should replace it");
  assert.equal(await saved("mood"), 1);

  // One line takes food, activity and sleep, without the AI. How hard it was is one tap.
  const askedBefore = asked.length;
  await button("Lägg till", activityCard).click();
  await noOverflow("One field");
  await portrait("ett-falt");
  await page.getByLabel("Beskriv med egna ord").fill("två ägg, en banan och 40 min kubb");
  await button("Räkna ut").click();
  const kubb = sheet.getByRole("region", { name: "Kubb" });
  await kubb.getByText("185 kcal").waitFor();
  await kubb.getByRole("radio", { name: "Hårt" }).check();
  await kubb.getByText("305 kcal").waitFor();
  await noOverflow("Mixed review");
  await portrait("mat-och-rorelse");
  await button("Spara", sheet).click();
  await until(() => saved("workout", "body->>'title'='Kubb' and body->>'kcal'='305'").then(n => n === 1), "The activity in the owner's own words was not saved");
  await button("Skriv här…").click();
  await page.getByLabel("Beskriv med egna ord").fill("sprang 5,4 km på 31 minuter");
  await button("Räkna ut").click();
  await sheet.getByText(/^5,4 km, 47\d kcal$/).waitFor();
  await button("Spara", sheet).click();
  await until(() => saved("workout").then(count => count === 3), "The run was not saved");
  assert.equal(asked.length, askedBefore, "Known food and activities stay on the phone");

  // The AI takes what the phone cannot read, and says what it needs when it finds nothing.
  await button("Skriv här…").click();
  await page.getByLabel("Beskriv med egna ord").fill("hej");
  await button("Räkna ut").click();
  await page.getByRole("alert").getByText("Skriv vad du åt").waitFor();
  await page.getByLabel("Beskriv med egna ord").fill("var ute på längdskidor runt sjön, det tog väl 40 minuter eller så");
  await button("Räkna ut").click();
  await sheet.getByRole("region", { name: "Längdskidor" }).waitFor();
  await button("Spara").click();
  await until(() => saved("workout").then(count => count === 4), "The answer from the AI was not saved");

  // One tap repeats a meal.
  await button("Skriv här…").click();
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
  for (const name of ["Koppla enbart sömn", "1. Koppla alla hälsomått", "2. Koppla träningspass", "3. Koppla sinnestillstånd", "4. Koppla pulsvarningar"]) {
    const url = new URL(await page.getByRole("link", { name }).getAttribute("href"));
    assert.equal(url.protocol.toLowerCase(), "com.healthexport:", "The key may only go to the export app on the phone");
    assert.equal(url.searchParams.get("headers"), `Authorization,${header}`);
    assert.equal(url.searchParams.get("enabled"), "true");
    if (name === "Koppla enbart sömn") {
      assert.equal(url.searchParams.get("metrics"), "Sleep Analysis");
      assert.equal(url.searchParams.get("aggregatesleep"), "true");
    }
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
      metric("heart_rate_variability", "ms", days.map((day, i) => ({ date: `${day} 00:00:00 ${offset}`, qty: 50 + wave(i, 4) }))),
      metric("respiratory_rate", "count/min", days.map((day, i) => ({ date: `${day} 00:00:00 ${offset}`, qty: 14.2 + wave(i, 3) / 10 }))),
      metric("apple_sleeping_wrist_temperature", "degC", days.map(day => ({ date: `${day} 00:00:00 ${offset}`, qty: 35.4 }))),
      metric("blood_oxygen_saturation", "%", days.map(day => ({ date: `${day} 00:00:00 ${offset}`, qty: 96.4 }))),
      metric("time_in_daylight", "min", days.map((day, i) => ({ date: `${day} 00:00:00 ${offset}`, qty: 55 + wave(i, 20) }))),
      metric("walking_step_length", "m", days.map(day => ({ date: `${day} 00:00:00 ${offset}`, qty: 0.72 }))),
      metric("active_energy", "kJ", days.map((day, i) => ({ date: `${day} 00:00:00 ${offset}`, qty: 2200 + wave(i, 500) }))),
      metric("weight_body_mass", "kg", days.slice(0, -1).filter((_, i) => i % 2 === 0).map((day, i) => ({ date: `${day} 06:50:00 ${offset}`, qty: 93.4 - i * 0.085 + wave(i, 0.4) / 2 }))),
      metric("sleep_analysis", "hr", days.map((day, i) => { const total = 7.1 + wave(i, 10) / 14; return { date: `${day} 00:00:00 ${offset}`, totalSleep: total, deep: total * .17, rem: total * .23, core: total * .6, sleepStart: `${addDays(day, -1)} 23:05:00 ${offset}`, sleepEnd: `${day} 06:30:00 ${offset}` }; })),
    ],
    workouts: days.filter((_, i) => i % 3 === 0).map((day, i) => ({ id: `W${i}`, name: i % 2 ? "Outdoor Run" : "Traditional Strength Training", start: `${day} 17:00:00 ${offset}`, end: `${day} 17:45:00 ${offset}`, duration: 2700 })),
  } };
  // An active export, today's steps and a typed sleep are not a watch sleep.
  await button("Idag").click();
  const submitMetrics = metrics => handle(new Request("https://server.test/halsa", { method: "POST", headers: { Authorization: header }, body: JSON.stringify({ data: { metrics } }) }));
  assert.equal((await submitMetrics([body.data.metrics[0]])).status, 200);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await button("Visa registrerad sömn").click();
  await sheet.getByText(/Väntar på sömn för/).waitFor();
  await sheet.getByText(/Du har en egen sömnpost/).waitFor();
  await noOverflow("Missing sleep");
  await portrait("somn-vantar");
  const watchSleep = body.data.metrics.find(m => m.name === "sleep_analysis");
  const onlySleep = { ...watchSleep, data: watchSleep.data.slice(-1) };
  for (let i = 0; i < 2; i++) assert.equal((await submitMetrics([onlySleep])).status, 200);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await sheet.getByText("Sömn sparad från Apple Hälsa").waitFor();
  await sheet.getByText("23:05–06:30", { exact: true }).waitFor();
  await noOverflow("Received sleep");
  await portrait("somn-sparad");
  await button("Stäng", sheet).click();
  await page.reload();
  await button("Visa registrerad sömn").click();
  await sheet.getByText("Sömn sparad från Apple Hälsa").waitFor();
  assert.equal(await saved("sleep", `source='apple' and day='${today}'`), 1);
  await button("Stäng", sheet).click();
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
  await page.clock.setFixedTime(new Date(`${today}T08:15:00`));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.getByRole("heading", { name: "God morgon" }).waitFor();
  await page.getByText("56 bpm", { exact: true }).first().waitFor();
  await portrait("morgon");
  const fits = async name => assert.equal(await sheet.evaluate(el => el.scrollWidth - el.clientWidth), 0, name);
  const atWidths = async (name, picture) => {
    for (const width of [320, 430, 390]) {
      await page.setViewportSize({ width, height: 844 });
      if (await sheet.count()) await fits(`${name} at ${width} px`);
      await noOverflow(`${name} at ${width} px`);
    }
    if (picture) await portrait(picture);
  };
  const yearly = async () => (await rpc("halsa_get_year"))?.plan ?? null;

  // The first version of the year plan lived in the browser. It comes along only when the owner says so.
  await page.evaluate(() => localStorage.setItem("halsa.year-2027", JSON.stringify({ goals: [{ area: "play", wish: "Jag vill läsa mer", step: "Läs en stund", small: "Läs en sida" }], reason: "Mer lugn", pace: 3, focus: {}, days: {}, balance: {} })));
  await page.reload();
  const invite = page.getByRole("region", { name: `Mitt ${thisYear}` });
  await invite.getByText("ett mål").waitFor();
  assert.equal(await yearly(), null, "Nothing is sent before the owner has chosen");
  await button("Ta med den som den är", invite).click();
  await until(async () => (await yearly())?.goals[0].title === "Läsa mer", "The first plan did not come along");
  assert.equal(await page.evaluate(() => localStorage.getItem("halsa.year-2027")), null);
  await page.getByRole("region", { name: "Dagens plan" }).getByRole("checkbox", { name: /Läs en/ }).waitFor();
  await button("Resan").click();
  await button("Ta bort planen").click();
  await button("Ja, ta bort planen").click();
  await until(async () => await yearly() === null, "The plan was not removed");

  // The interview: four questions, two more from the AI, and a plan to change and approve.
  await button("Börja").click();
  assert.ok(await button("Fortsätt", sheet).isDisabled());
  await sheet.getByRole("textbox").fill("Jag orkar mer, har sprungit milen och läst 12 böcker");
  await atWidths("The first question", "intervju");
  await button("Fortsätt", sheet).click();
  for (const [area, score] of Object.entries({ Hälsa: 4, Mående: 5, Familj: 7, Kärlek: 7, Vänner: 4, Jobb: 6, Ekonomi: 5, Fritid: 3 })) await sheet.getByRole("radio", { name: `${area} ${score} av 10` }).check();
  await sheet.evaluate(el => el.scrollTo(0, 0));
  await atWidths("The wheel", "livshjul");
  // The answers wait on the phone if the owner stops halfway.
  await button("Stäng", sheet).click();
  await page.reload();
  await button("Fortsätt där du var").click();
  await button("Fortsätt", sheet).click();
  await button(/^Fritid/, sheet).click();
  await sheet.getByRole("radio", { name: "3–6 timmar" }).check();
  await atWidths("What to lift");
  await button("Fortsätt", sheet).click();
  await button("Oregelbundna pass", sheet).click();
  await sheet.getByLabel("Något annat").fill("Jag ångrar mig");
  await atWidths("What gets in the way");
  assert.equal(coached.length, 0, "The AI is not asked before the owner goes on");
  await button("Fortsätt", sheet).click();
  await sheet.getByRole("heading", { name: /Hur långt springer du/ }).waitFor();
  await atWidths("A follow-up question", "foljdfraga");
  await button("Ett par kilometer", sheet).click();
  await sheet.getByRole("heading", { name: /läsa mer av/ }).waitFor();
  await sheet.getByLabel("Eller skriv själv").fill("Deckare");
  await button("Fortsätt med mitt svar", sheet).click();
  await sheet.getByRole("heading", { name: "Din plan", exact: true }).waitFor();
  assert.deepEqual(coached.map(({ step }) => step), ["questions", "plan"]);
  assert.deepEqual(coached[1].told.replies.map(({ answer }) => answer), ["Ett par kilometer", "Deckare"]);
  assert.deepEqual(coached[1].told.hinders, ["Oregelbundna pass", "Jag ångrar mig"]);
  assert.ok(!/"weight"|kcal|kg/.test(JSON.stringify(coached)), "Weight and measurements never go to the AI");
  await atWidths("The plan", "plan");
  await button("Ändra Läsa 12 böcker", sheet).click();
  await sheet.getByLabel("Att göra 1").fill("Läs en kvart");
  await atWidths("Changing a goal");
  await button("Klart", sheet).click();
  assert.equal(await yearly(), null, "Nothing is saved before the plan is approved");
  await button("Spara min plan", sheet).click();
  await until(async () => (await yearly())?.goals.length === 4, "The plan was not saved");
  const made = await yearly();
  assert.deepEqual(made.goals.map(({ title }) => title), ["Väg 86 kg", "Springa milen", "Läsa 12 böcker", "Träffa vännerna oftare"]);
  assert.deepEqual(made.wheel.want.joy, 6);
  await page.locator(".year-ring").waitFor();
  await page.locator(".messages .message").waitFor({ state: "detached" });
  await atWidths("The year", "mitt-ar");
  if (shots) await shot("mitt-ar-hela", true);

  // A goal is followed by hand, a milestone is ticked and the wheel is answered again.
  await page.locator(".goal-row", { hasText: "Läsa 12 böcker" }).click();
  await button("Öka hur långt har du kommit?", sheet).click();
  await button("Spara", sheet).click();
  await sheet.getByRole("checkbox", { name: "3 böcker lästa" }).click();
  await atWidths("A goal");
  await until(async () => { const { measure, milestones } = (await yearly()).goals[2]; return measure.now === 1 && !!milestones[0].done; }, "The goal did not move");
  await button("Stäng", sheet).click();
  await button("Ändra med egna ord").click();
  await sheet.getByRole("textbox").fill("Mindre löpning");
  await button("Gör ett förslag", sheet).click();
  await button("Använd", sheet).click();
  await until(async () => (await yearly()).goals[2].tasks[0].title === "Läs 20 min", "The changed plan was not saved");
  const changed = await yearly();
  assert.ok(changed.goals[2].measure.now === 1 && changed.goals[2].milestones[0].done && changed.goals[0].measure.kind === "weight", "A changed plan must keep what is done");

  // The day's steps: a tap ticks one, a sentence ticks another, and the log ticks the run by itself.
  await button("Idag").click();
  const steps = page.getByRole("region", { name: "Dagens plan" });
  await steps.scrollIntoViewIfNeeded();
  await atWidths("Today with steps");
  await until(async () => await steps.getByRole("checkbox", { name: "Löpning 30 min", checked: true }).count() === 1, "The run from this morning should tick the step");
  const reading = steps.getByRole("checkbox", { name: /Läs/ });
  if (await reading.count()) {
    await reading.click();
    await until(() => saved("task").then(n => n === 1), "The step was not saved");
    await reading.click();
    await until(() => saved("task").then(n => n === 0), "The step was not taken back");
  }
  const before = asked.length;
  await button("Skriv här…").click();
  await sheet.getByLabel("Beskriv med egna ord").fill("läste 20 min och träffade en vän");
  await button("Räkna ut").click();
  for (const name of ["Läs 20 min", "Träffa en vän"]) await sheet.getByRole("region", { name }).getByText("Klart").waitFor();
  await button("Spara", sheet).click();
  await until(() => saved("task", "body->>'task'='read1'").then(n => n === 1), "The sentence did not tick the step");
  assert.equal(asked.length, before, "Steps are read on the phone");
  await button("Resan").click();
  await page.locator(".goal-row", { hasText: "Träffa vännerna oftare" }).getByText("1 av 20 träffar").waitFor();
  assert.equal((await rpc("halsa_get_year")).ticked.close, 1, "A goal must count its own steps");
  await button("Idag").click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator(".messages .message").waitFor({ state: "detached" });
  await portrait("idag-med-steg");

  // On Sunday afternoon the week is looked back at.
  const week = addDays(mondayOf(today), 7);
  await page.clock.setFixedTime(new Date(`${addDays(week, 6)}T17:10:00`));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await button(/Veckan som gick/).click();
  await sheet.getByLabel("Vad gick bra?").fill("Läsningen");
  await atWidths("The week in review", "veckan-som-gick");
  await button("Spara och börja en ny vecka", sheet).click();
  await until(async () => (await yearly()).weeks[week]?.good === "Läsningen", "The week was not saved");
  await button(/Veckan som gick/).waitFor({ state: "detached" });
  await page.clock.setFixedTime(new Date(`${today}T08:15:00`));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.getByRole("heading", { name: "God morgon" }).waitFor();

  await page.locator(".daily-tip").click();
  await sheet.getByText(/din median/).waitFor();
  await sheet.getByRole("searchbox").fill("Hur mycket har jag druckit idag?");
  await button("Visa svar").click();
  await sheet.getByText(/liter loggat/).waitFor();
  await noOverflow("Reading");
  await button("Stäng", sheet).click();

  // Asking for the latest gives a clear answer: what is new, or that nothing is and how to send more.
  const deliver = values => handle(new Request("https://server.test/halsa", { method: "POST", headers: { Authorization: header }, body: JSON.stringify({ day: today, ...values }) }));
  await page.locator(".contact-chip").click();
  await button("Hämta senaste värden", sheet).click();
  await sheet.getByText(/^Hämtat kl\. 08:15$/).waitFor();
  await sheet.getByText(/värden har kommit in för idag/).waitFor();
  await sheet.getByText(/^Alla värden för idag \(\d+\)$/).click();
  await sheet.getByText("72 cm", { exact: true }).waitFor();
  await noOverflow("All values");
  await button("Hämta senaste värden", sheet).click();
  await sheet.getByText("Inget nytt från telefonen sedan du tittade förra gången.").waitFor();
  await deliver({ resting_hr: 66, hrv: 29 });
  await button("Hämta senaste värden", sheet).click();
  await sheet.getByText("2 nya värden för idag.").waitFor();
  await sheet.locator(".sync-answer li", { hasText: "Vilopuls" }).getByText("förut 56 slag/min").waitFor();
  await sheet.evaluate(element => element.scrollTo(0, 0));
  await portrait("hamta");
  online = false;
  await button("Hämta senaste värden", sheet).click();
  await sheet.getByText("Fick ingen kontakt med servern").waitFor();
  online = true;
  await button("Hämta senaste värden", sheet).click();
  await sheet.getByText(/^Hämtat kl\./).waitFor();
  await button("Stäng", sheet).click();

  // Two values far from the usual give a calm signal. It can be put away for the day.
  await portrait("signaler");
  await button(/Kroppen jobbar hårdare än vanligt/).click();
  await sheet.getByText("Vilopulsen är 66. Vanligt för dig är 56.").waitFor();
  await sheet.getByText(/Ring 112/).waitFor();
  await noOverflow("Signal");
  await portrait("signal");
  await button(/göm i dag/, sheet).click();
  assert.equal(await page.getByText("Kroppen jobbar hårdare än vanligt").count(), 0);
  await page.getByRole("region", { name: "Kroppen" }).getByText("10 över det vanliga").waitFor();
  await deliver({ resting_hr: 56, hrv: 50 });

  // The same field takes the night, in the owner's own words. Half a night waits for the other half.
  const say = async words => { await button("Skriv här…").click(); await sheet.getByLabel("Beskriv med egna ord").fill(words); await button("Räkna ut", sheet).click(); };
  await say("gick och la mig 21 och vaknade 07");
  await sheet.getByRole("region", { name: "Sömn 21:00 till 07:00" }).getByText("10 h", { exact: true }).waitFor();
  await noOverflow("The night in words");
  await portrait("natten");
  await button("Stäng", sheet).click();
  await say("vaknade 06:30");
  await sheet.getByText(/Skriv båda tiderna/).waitFor();
  await button("Stäng", sheet).click();
  await say("la mig 23");
  await page.getByText("Läggdags 23:00. Skriv när du vaknar, så räknas sömnen ut.").waitFor();
  await button("Skriv här…").click();
  await button("Vaknade nu", sheet).click();
  await button("Räkna ut", sheet).click();
  await sheet.getByRole("region", { name: "Sömn 23:00 till 08:15" }).waitFor();
  await button("Stäng", sheet).click();
  await page.evaluate(() => ["bed", "draft"].forEach(name => localStorage.removeItem(`halsa.${name}`)));
  assert.equal(asked.length, localCalls, "Sleep in the owner's own words stays on the phone");

  // The owner's shift times are typed once and kept with the goal. Then one tap puts a shift in,
  // and the app works out when to sleep.
  await button(/Mitt schema/).click();
  await sheet.getByLabel("Dag börjar").fill("06:45");
  await sheet.getByLabel("Dag slutar").fill("15:15");
  await button("Spara mina tider", sheet).click();
  await until(async () => (await rpc("halsa_export")).profile.shifts?.day?.join() === "06:45,15:15", "The shift times were not saved");
  const tomorrow = addDays(today, 1), dayChip = sheet.getByRole("button", { name: new RegExp(`^Dag 06:45 till 15:15, \\S+ ${Number(tomorrow.slice(8))} `) });
  if (!await dayChip.count()) await button("Nästa schemavecka", sheet).click();
  for (const width of [320, 390]) { await page.setViewportSize({ width, height: 844 }); assert.equal(await sheet.evaluate(el => el.scrollWidth - el.clientWidth), 0, `Quick shifts at ${width} px`); }
  await sheet.evaluate(element => element.scrollTo(0, 0));
  await portrait("passtider");
  await dayChip.click();
  await sheet.getByText(/Tidigt pass · 06:45–15:15/).waitFor();
  await button("Stäng", sheet).click();
  await button(/Din sömn · inför dagpasset/).click();
  await sheet.getByText("Sov 22:00–05:30", { exact: true }).waitFor();
  await sheet.getByText("Sista kaffet 16:00").waitFor();
  await noOverflow("Sleep plan");
  await portrait("somn");
  await sheet.getByText("Anpassa efter din resväg").click();
  await sheet.getByRole("group", { name: "Från att du vaknar tills passet börjar" }).getByRole("radio", { name: "1 h", exact: true }).check();
  await sheet.getByText("Sov 22:15–05:45", { exact: true }).waitFor();
  await until(async () => (await rpc("halsa_export")).profile.lead === 60, "The owner's journey was not saved");
  await button("Stäng", sheet).click();
  await button(/Mitt schema/).click();
  if (!await sheet.locator(".shift-defined").count()) await button("Nästa schemavecka", sheet).click();
  await sheet.locator(".shift-defined").first().click();
  await button("Ta bort raden", sheet).click();
  await button("Ja, ta bort raden", sheet).click();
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
  await feel("Tungt");
  await page.getByText("En tung dag räcker det med något litet.").waitFor();
  assert.ok(await page.locator(".day-steps .steps li:not(.done)").count() <= 1, "A heavy day asks for one small step at most");
  await page.locator(".daily-tip").getByText("Gör det lite lättare i dag").waitFor();
  await button("Lugn vy").click();
  assert.equal(await page.locator(".ring, .reading-strip, .cards, .day-steps").count(), 0);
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
  await feel("Toppen");
  await until(() => saved("mood", "body->>'level'='5'").then(n => n === 1), "Mood after support");
  assert.equal(asked.length, localCalls, "Private work times and support must not call AI");
  await page.clock.setFixedTime(new Date());
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  await button("Skriv här…").click();
  await sheet.getByText("Andra sätt och AI").click();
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
  await button("Skriv här…").click();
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
  await button("Skriv här…").click();
  await sheet.getByLabel("Beskriv med egna ord").fill("två bananer");
  await button("Räkna ut").click();
  await sheet.getByText(/Banan 250 g/).waitFor();
  await button("Stäng", sheet).click();
  assert.equal(asked.length, localCalls, "Reference data, local advice and saved meals must never call AI");
  await button("Resan").click();
  await page.getByRole("radio", { name: "Kurvor" }).check();
  await button("Visa fler kurvor").click();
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
  assert.ok(await page.evaluate(() => ["key", "draft", "meals", "portions", "state", "roster", "companion", "quiet-day", "rhythm", "apple-seen", "signals-seen", "bed", "year-2027", "skips", "year-later", "interview"].every(k => !localStorage.getItem("halsa." + k))));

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
  console.log(`Hälsa OK. Sign-in, own password, another device, one-time link, goal, movement in the target, one field for food and activity, photo, water, sleep, steps, mood, repeat, offline queue, Apple Health, verified sleep on return, answer to a fetch, signals, shift times, sleep plan, morning, flexible shifts, wake time, support, quiet mode, interview, year plan, daily steps, week in review, meal bank, privacy, history, undo and offline start.${shots ? ` Pictures in ${shots}.` : ""}`);
} catch (error) {
  if (shots) await page.screenshot({ path: `${shots}/fel.png` }).catch(() => {});
  throw error;
} finally { await browser.close(); server.close(); await db.close(); }
