import { PassThrough } from "node:stream";
import { text } from "node:stream/consumers";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { HelmetProvider, type HelmetServerState } from "react-helmet-async";
import { RoutedApp, seoMap } from "../src/App";
import examples from "../src/data/automationExamples.json";
import { articles } from "../src/lib/articles";
import { cities } from "../src/lib/cityContent";
import { PORTFOLIO } from "../src/data/portfolio";
import policy from "../src/data/route-policy.json";
import { redirectDestination } from "../src/lib/routePolicy";

export const pagePaths = [
  ...Object.entries(seoMap).filter(([path, seo]) => !seo.noindex && !redirectDestination(path)).map(([path]) => path),
  ...examples.map(item => `/ai-bibliotek/${item.slug}`),
  ...articles.map(article => `/blogg/${article.slug}`).filter(path => !redirectDestination(path)),
  ...PORTFOLIO.map(project => `/arbete/${project.slug}`),
  ...cities.flatMap(city => [`/ai-byra-${city.slug}`, `/saas-utveckling-${city.slug}`]),
];

export const aliases = new Map<string, string>();
for (const source of [...Object.keys(policy.redirects), ...articles.map(a => "/artiklar/" + a.slug),
  ...Object.keys(policy.redirects).filter(p => p.startsWith("/blogg/")).map(p => p.replace("/blogg/", "/artiklar/"))]) {
  aliases.set(source, redirectDestination(source)!);
}

export async function render(path: string) {
  const context: { helmet?: HelmetServerState } = {};
  const body = new PassThrough();
  const result = text(body);
  const stream = renderToPipeableStream(
    <HelmetProvider context={context}>
      <StaticRouter location={path}><RoutedApp /></StaticRouter>
    </HelmetProvider>,
    {
      onAllReady() { stream.pipe(body); },
      onError(error) { body.destroy(error instanceof Error ? error : new Error(String(error))); },
    },
  );
  const html = await result;
  const head = context.helmet!;
  return { html, head: [head.title, head.priority, head.meta, head.link, head.script].map(tag => tag.toString()).join("\n") };
}
