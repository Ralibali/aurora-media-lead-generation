import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";

const site = "https://auroramedia.se";
const read = file => readFileSync(join("dist", file), "utf8");
const documentFor = route => new JSDOM(read(join(route, "index.html")));
const policy = JSON.parse(readFileSync("src/data/route-policy.json", "utf8"));
const servicePages = new Set([
  "/tjanster", "/fortnox-integration", "/ai-byra-linkoping", "/webbyra-linkoping",
  "/ai-konsult-sverige", "/ai-automation-foretag", "/digital-marknadsforing-linkoping",
  "/seo-byra-linkoping", "/google-ads-linkoping", "/ai-automation-linkoping", "/apputveckling-linkoping",
  "/care", "/aurora-watch", "/mailguard", "/merchant-rescue", "/app-release", "/tillganglighet",
  "/cookie-samtycke", "/ai-synlighet", "/lokal-synlighet", "/ai-personal", "/aurora-ops", "/ai-receptionist",
  "/saas-utveckling-linkoping", "/saas-utveckling-norrkoping", "/ai-byra-norrkoping",
]);
const sitemap = new Set();
for (const filename of ["sitemap-pages.xml", "sitemap-blog.xml"]) {
  const xml = new JSDOM(read(filename), { contentType: "text/xml" });
  for (const loc of xml.window.document.querySelectorAll("loc")) {
    const url = new URL(loc.textContent);
    assert.equal(url.origin, site);
    assert(!sitemap.has(url.pathname), "Duplicate sitemap entry: " + url.pathname);
    sitemap.add(url.pathname);
  }
  xml.window.close();
}

function wordsIn(main) {
  const body = main.cloneNode(true);
  for (const element of body.querySelectorAll("script, style, svg, nav, noscript")) element.remove();
  for (const el of body.querySelectorAll("p, li, dt, dd, h1, h2, h3, h4, span, div, summary, br, strong, a, button")) {
    el.before(" ");
    el.after(" ");
  }
  return body.textContent.trim().split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
}

for (const route of sitemap) {
  assert(!read(join(route, "index.html")).includes("\0"), route + ": null character in HTML");
  const dom = documentFor(route);
  const doc = dom.window.document;
  const main = doc.querySelector("main");
  assert.equal(doc.querySelector("#root")?.dataset.prerendered, route, route + ": missing rendered HTML");
  assert.equal(doc.querySelectorAll('link[rel="canonical"]').length, 1, route + ": canonical count");
  assert.equal(doc.querySelector('link[rel="canonical"]').href, site + route, route + ": canonical");
  assert.equal(doc.querySelectorAll('meta[name="robots"]').length, 1, route + ": robots count");
  assert.doesNotMatch(doc.querySelector('meta[name="robots"]').content, /noindex/i, route);
  assert.equal(doc.querySelectorAll("h1").length, 1, route + ": H1 count");
  assert(main?.querySelector("h1"), route + ": missing main heading");
  for (const a of doc.querySelectorAll('a[href^="/"]')) {
    const url = new URL(a.getAttribute("href"), site);
    assert(!Object.hasOwn(policy.redirects, url.pathname) && !url.pathname.startsWith("/artiklar/"), route + ": legacy link " + url.pathname);
  }
  if (route.startsWith("/tjanster/")) servicePages.add(route);
  if (servicePages.has(route)) {
    const words = wordsIn(main);
    assert(words >= 800, route + ": only " + words + " words in the main element");
    assert(main.querySelectorAll("h2").length >= 4, route + ": missing sections");
    const data = [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(el => {
      const node = JSON.parse(el.textContent);
      return node["@graph"] || node;
    });
    assert(data.some(node => node["@type"] === "FAQPage" && node.mainEntity.length), route + ": missing FAQ data");
  }
  if (route === "/priser") {
    const schemas = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(tag => JSON.parse(tag.textContent));
    const offers = schemas.find(node => node.hasOfferCatalog).hasOfferCatalog.itemListElement;
    assert.equal(offers.length, 4);
    for (const offer of offers) {
      const card = doc.getElementById(new URL(offer.url).hash.slice(1));
      assert.equal(card?.querySelector("h3")?.textContent, offer.name, "Offer must link to its own card");
      const spec = offer.priceSpecification;
      assert.equal(spec.priceCurrency, "SEK");
      assert.equal(spec.valueAddedTaxIncluded, false);
      assert.equal(card.querySelector(".vk-receipt-price").textContent.replace(/\s+/g, ""), "från" + spec.minPrice + "kr");
      assert.equal(offer.price, undefined, "A starting price is not a fixed offer");
    }
    assert(main.querySelector('tbody th[scope="row"]'));
  }
  if (route === "/") {
    assert.equal(doc.title, "Aurora Media AB – AI-byrå i Linköping för SaaS och system");
    assert(main.querySelector('a[href="/ai-byra-linkoping"]') && main.querySelector('a[href="/fortnox-integration"]'));
  }
  if (route === "/blogg/lovable-vs-bolt-vs-cursor-2026") {
    assert(main.querySelector("table") && main.querySelector("time[datetime]"), route + ": missing table or date");
  }
  dom.window.close();
}
for (const route of servicePages) assert(sitemap.has(route), route + ": expected in sitemap");
for (const [from, to] of Object.entries(policy.redirects)) {
  assert(!sitemap.has(from) && sitemap.has(to), from + ": incorrect alias destination");
}
for (const route of ["/ai-byra-stockholm", "/saas-utveckling-orebro"]) {
  assert(!read(join(route, "index.html")).includes("\0"), route + ": null character in HTML");
  const dom = documentFor(route);
  assert(!sitemap.has(route) && /noindex/.test(dom.window.document.querySelector('meta[name="robots"]').content), route);
  dom.window.close();
}
for (const file of ["app-shell.html", "404.html", "410.html"]) {
  const dom = new JSDOM(read(file));
  assert.match(dom.window.document.querySelector('meta[name="robots"]').content, /noindex/);
  dom.window.close();
}
console.log("Static HTML verified for " + sitemap.size + " canonical URLs, including " + servicePages.size + " service pages.");
