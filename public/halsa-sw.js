// Keeps the /halsa app on the phone so it opens without coverage. Health data is never stored here:
// requests to the server go straight through.
const CACHE = "halsa-1";
const PAGE = "/halsa/index.html";

// A redirected answer cannot be used to open the app, so the page is wrapped again.
async function store(cache) {
  const html = await (await fetch(PAGE, { cache: "no-cache" })).text();
  if (!html.includes('id="halsa"')) return;
  await cache.put(PAGE, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  const files = [...html.matchAll(/(?:src|href)="(\/halsa\/[^"]+)"/g)].map(match => match[1]);
  for (const file of files) if (!(await cache.match(file))) await cache.add(file).catch(() => {});
  // Older builds of the script and stylesheet have new names and are no longer used.
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (/\.(js|css)$/.test(pathname) && !files.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    await store(await caches.open(CACHE));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith("halsa-") && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const network = fetch(request);
      try {
        // After four seconds on a poor line, the saved page opens instead.
        const page = await Promise.race([network, new Promise((_, stop) => setTimeout(stop, 4000))]);
        if (page.ok) event.waitUntil(store(cache).catch(() => {}));
        return page;
      } catch {
        network.catch(() => {});
        return (await cache.match(PAGE)) ?? network;
      }
    })());
  } else if (url.pathname.startsWith("/halsa/")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const known = await cache.match(request);
      if (known) return known;
      const file = await fetch(request);
      if (file.ok) event.waitUntil(cache.put(request, file.clone()));
      return file;
    })());
  }
});
