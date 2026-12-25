import { build } from "vite";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const out = resolve("dist");
const server = resolve("node_modules/.cache/aurora-static");
await build({
  logLevel: "warn",
  publicDir: false,
  build: {
    ssr: "scripts/render-static.tsx", outDir: server, emptyOutDir: true,
    rollupOptions: { output: { format: "cjs", entryFileNames: "render.cjs", chunkFileNames: "chunks/[name]-[hash].cjs" } },
  },
});
const { render, pagePaths, aliases } = await import(pathToFileURL(resolve(server, "render.cjs")).href);
const template = await readFile(resolve(out, "index.html"), "utf8");
const manifest = JSON.parse(await readFile(resolve(out, ".vite/manifest.json"), "utf8"));

// Session-dependent pages boot from an empty, non-indexable document.
const shell = new JSDOM(template);
shell.window.document.querySelector('meta[name="robots"]').content = "noindex, nofollow";
shell.window.document.querySelector('link[rel="canonical"]').remove();
await writeFile(resolve(out, "app-shell.html"), shell.serialize());
shell.window.close();

for (const route of new Set([...pagePaths, "/404"])) {
  try {
    const { html, head } = await render(route);
    const dom = new JSDOM(template);
    const doc = dom.window.document;
    const tags = JSDOM.fragment(head);
    for (const tag of tags.children) {
      const key = tag.getAttribute("name") || tag.getAttribute("property");
      let original;
      if (key) original = [...doc.head.querySelectorAll("meta")].find(el => el.name === key || el.getAttribute("property") === key);
      if (tag.tagName === "TITLE") original = doc.head.querySelector("title");
      if (tag.getAttribute("rel") === "canonical") original = doc.head.querySelector('link[rel="canonical"]');
      original?.remove();
    }
    doc.head.append(tags);
    if (route === "/en") doc.documentElement.lang = "en";
    const cssEntry = route === "/grok-bot" ? "src/pages/GrokBot.tsx"
      : route === "/ai-bibliotek" || route.startsWith("/ai-bibliotek/") ? "src/pages/AutomationLibrary.tsx" : null;
    if (cssEntry) {
      for (const css of manifest[cssEntry]?.css ?? []) {
        const link = doc.createElement("link");
        link.rel = "stylesheet"; link.href = "/" + css; doc.head.append(link);
      }
    }
    const root = doc.getElementById("root");
    root.setAttribute("data-prerendered", route);
    // Keep React's suspense boundaries and text separators intact for hydration.
    const file = resolve(out, route === "/404" ? "404.html" : "." + route + "/index.html");
    await mkdir(dirname(file), { recursive: true });
    const output = dom.serialize().replace(root.outerHTML, () => `<div id="root" data-prerendered="${route}">${html}</div>`);
    await writeFile(file, output);
    dom.window.close();
  } catch (error) { throw new Error("Could not prerender " + route, { cause: error }); }
}
console.log(`Prerendered ${new Set(pagePaths).size} public pages and the error page.`);

// Some static hosts only serve files. Give legacy links a canonical destination even without scripts.
for (const [source, target] of aliases) {
  const file = resolve(out, "." + source + "/index.html");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>Sidan har flyttat | Aurora Media AB</title><link rel="canonical" href="https://auroramedia.se${target}"><script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script><meta http-equiv="refresh" content="0;url=${target}"></head><body><p>Sidan har flyttat. <a href="${target}">Öppna den nya sidan</a>.</p></body></html>`);
}
