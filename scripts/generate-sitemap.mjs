#!/usr/bin/env node
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadArticles } from "./article-catalog.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const PUBLIC_DIR = resolve(ROOT, "public");
const SITE_URL = "https://auroramedia.se";
const BUILD_DATE = new Date().toISOString().slice(0, 10);

const { indexableCities } = JSON.parse(readFileSync(resolve(ROOT, "src/data/route-policy.json"), "utf8"));

const workflows = JSON.parse(readFileSync(resolve(ROOT, "src/data/automationExamples.json"), "utf8"));
const STATIC_ROUTES = [
  { path: "/ai-bibliotek", changefreq: "weekly", priority: "0.85" },
  ...workflows.map(({ slug }) => ({ path: `/ai-bibliotek/${slug}`, changefreq: "monthly", priority: "0.7" })),
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/ai-byra-linkoping", changefreq: "weekly", priority: "0.95" },
  { path: "/ai-konsult-sverige", changefreq: "weekly", priority: "0.95" },
  { path: "/ai-automation-foretag", changefreq: "weekly", priority: "0.95" },
  { path: "/ai-karta", changefreq: "weekly", priority: "0.9" },
  { path: "/grok-bot", changefreq: "weekly", priority: "0.9" },
  { path: "/ai-snabbanalys", changefreq: "monthly", priority: "0.7" },
  { path: "/tjanster", changefreq: "weekly", priority: "0.9" },
  { path: "/tjanster/hemsidor", changefreq: "monthly", priority: "0.85" },
  { path: "/tjanster/ehandel", changefreq: "monthly", priority: "0.85" },
  { path: "/tjanster/mobilapp", changefreq: "monthly", priority: "0.85" },
  { path: "/tjanster/seo", changefreq: "monthly", priority: "0.85" },
  { path: "/tjanster/google-ads", changefreq: "monthly", priority: "0.8" },
  { path: "/tjanster/meta-ads", changefreq: "monthly", priority: "0.8" },
  { path: "/tjanster/content", changefreq: "monthly", priority: "0.8" },
  { path: "/tjanster/grafisk-profil", changefreq: "monthly", priority: "0.75" },
  { path: "/tjanster/fotografering", changefreq: "monthly", priority: "0.75" },
  { path: "/care", changefreq: "monthly", priority: "0.85" },
  { path: "/aurora-watch", changefreq: "monthly", priority: "0.85" },
  { path: "/mailguard", changefreq: "monthly", priority: "0.7" },
  { path: "/merchant-rescue", changefreq: "monthly", priority: "0.7" },
  { path: "/app-release", changefreq: "monthly", priority: "0.7" },
  { path: "/tillganglighet", changefreq: "monthly", priority: "0.9" },
  { path: "/cookie-samtycke", changefreq: "monthly", priority: "0.9" },
  { path: "/ai-synlighet", changefreq: "monthly", priority: "0.85" },
  { path: "/lokal-synlighet", changefreq: "monthly", priority: "0.85" },
  { path: "/ai-personal", changefreq: "monthly", priority: "0.8" },
  { path: "/aurora-ops", changefreq: "monthly", priority: "0.8" },
  { path: "/ai-receptionist", changefreq: "monthly", priority: "0.85" },
  { path: "/arbete", changefreq: "monthly", priority: "0.85" },
  { path: "/oppna-siffror", changefreq: "monthly", priority: "0.7" },
  { path: "/produkter", changefreq: "monthly", priority: "0.8" },
  { path: "/process", changefreq: "monthly", priority: "0.8" },
  { path: "/priser", changefreq: "monthly", priority: "0.85" },
  { path: "/om", changefreq: "monthly", priority: "0.75" },
  { path: "/kontakt", changefreq: "monthly", priority: "0.8" },
  { path: "/blogg", changefreq: "weekly", priority: "0.9" },
  { path: "/verktyg", changefreq: "monthly", priority: "0.85" },
  { path: "/verktyg/ai-roi-kalkylator", changefreq: "monthly", priority: "0.8" },
  { path: "/verktyg/app-prisraknare", changefreq: "monthly", priority: "0.8" },
  { path: "/verktyg/seo-kalkylator", changefreq: "monthly", priority: "0.8" },
  { path: "/verktyg/ai-mognadsanalys", changefreq: "monthly", priority: "0.8" },
  { path: "/verktyg/personalkostnad-vs-ai", changefreq: "monthly", priority: "0.8" },
  { path: "/verktyg/prompt-generator", changefreq: "monthly", priority: "0.8" },
  { path: "/metodik", changefreq: "monthly", priority: "0.75" },
  { path: "/webbyra-linkoping", changefreq: "monthly", priority: "0.9" },
  { path: "/digital-marknadsforing-linkoping", changefreq: "weekly", priority: "0.9" },
  { path: "/seo-byra-linkoping", changefreq: "weekly", priority: "0.9" },
  { path: "/ai-automation-linkoping", changefreq: "weekly", priority: "0.9" },
  { path: "/fortnox-integration", changefreq: "weekly", priority: "0.9" },
  { path: "/google-ads-linkoping", changefreq: "weekly", priority: "0.9" },
  { path: "/apputveckling-linkoping", changefreq: "weekly", priority: "0.9" },
  { path: "/en", changefreq: "monthly", priority: "0.65" },
  { path: "/redaktionell-policy", changefreq: "yearly", priority: "0.3" },
  { path: "/integritetspolicy", changefreq: "yearly", priority: "0.3" },
];

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) =>
    ({
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      "'": "&apos;",
      '"': "&quot;",
    })[character],
  );
}

function urlBlock({ loc, lastmod, changefreq, priority }) {
  const modified = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
  return `  <url>\n    <loc>${escapeXml(loc)}</loc>${modified}\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}

function buildUrlset(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(urlBlock).join("\n")}\n</urlset>\n`;
}

function buildIndex(sitemaps) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps
    .map(
      (sitemap) =>
        `  <sitemap>\n    <loc>${escapeXml(`${SITE_URL}/${sitemap.file}`)}</loc>\n    <lastmod>${sitemap.lastmod}</lastmod>\n  </sitemap>`,
    )
    .join("\n")}\n</sitemapindex>\n`;
}

function write(file, content) {
  // Vite copies public/ into dist/ before this script runs. Write both so
  // the committed files stay current and the deploy output is not stale.
  const targets = [resolve(PUBLIC_DIR, file)];
  const distDir = resolve(ROOT, "dist");
  if (existsSync(distDir)) targets.push(resolve(distDir, file));

  for (const output of targets) {
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, content, "utf8");
  }
}

function extractObjectSlugs(relativeFile) {
  const source = resolve(ROOT, relativeFile);
  if (!existsSync(source)) return [];
  const text = readFileSync(source, "utf8");
  return [...text.matchAll(/\bslug:\s*"([^"]+)"/g)].map((match) => match[1]);
}

/** Skip draft/noindex portfolio objects so unpublished cases stay out of sitemap. */
function extractPublicPortfolioSlugs(relativeFile) {
  const source = resolve(ROOT, relativeFile);
  if (!existsSync(source)) return [];
  const text = readFileSync(source, "utf8");
  return text
    .split(/\n  \{/)
    .filter((block) => !/\bdraft:\s*true\b/.test(block) && !/\bnoindex:\s*true\b/.test(block))
    .flatMap((block) => [...block.matchAll(/\bslug:\s*"([^"]+)"/g)].map((match) => match[1]));
}

function extractArticles() {
  return dedupeByLocation(
    loadArticles().map((article) => ({
      loc: `${SITE_URL}/blogg/${article.slug}`,
      lastmod: article.updatedDate || article.publishedDate,
      changefreq: "monthly",
      priority: "0.8",
    })),
  );
}

function dedupeByLocation(entries) {
  const seen = new Set();
  return entries.filter((entry) => {
    if (seen.has(entry.loc)) return false;
    seen.add(entry.loc);
    return true;
  });
}

function buildPageEntries() {
  const entries = STATIC_ROUTES.map((route) => ({
    loc: `${SITE_URL}${route.path}`,
    changefreq: route.changefreq,
    priority: route.priority,
  }));

  const citySlugs = extractObjectSlugs("src/lib/cityContent.ts");
  for (const slug of citySlugs.filter(slug => indexableCities.includes(slug))) {
    entries.push({
      loc: `${SITE_URL}/saas-utveckling-${slug}`,
      changefreq: "monthly",
      priority: "0.7",
    });

    if (slug !== "linkoping") {
      entries.push({
        loc: `${SITE_URL}/ai-byra-${slug}`,
        changefreq: "monthly",
        priority: "0.7",
      });
    }
  }

  const portfolioSlugs = extractPublicPortfolioSlugs("src/data/portfolio.ts");
  for (const slug of portfolioSlugs) {
    entries.push({
      loc: `${SITE_URL}/arbete/${slug}`,
      changefreq: "monthly",
      priority: "0.75",
    });
  }

  return dedupeByLocation(entries);
}

function main() {
  const pages = buildPageEntries();
  const blog = extractArticles();

  write("sitemap-pages.xml", buildUrlset(pages));
  write("sitemap-blog.xml", buildUrlset(blog));
  write(
    "sitemap.xml",
    buildIndex([
      { file: "sitemap-pages.xml", lastmod: BUILD_DATE },
      { file: "sitemap-blog.xml", lastmod: BUILD_DATE },
    ]),
  );

  console.log(`Generated sitemap index with ${pages.length} pages and ${blog.length} blog posts.`);
}

main();