import { describe, expect, it } from "vitest";
import { articles } from "@/lib/articles";
import { cities } from "@/lib/cityContent";
import { seoMap } from "@/App";
import { getPublicPortfolio } from "./portfolio";
import { ARTICLE_SERVICE_NOTES, CASE_SERVICE_LINKS } from "./serviceNotes";

const noteTargets = Object.values(ARTICLE_SERVICE_NOTES).flatMap(note =>
  [...note.matchAll(/\]\((\/[^)]+)\)/g)].map(match => match[1]));
const pages = new Set([...Object.keys(seoMap), ...cities.map(city => `/saas-utveckling-${city.slug}`)]);

describe("länkar från guider och kundcase till tjänster", () => {
  it("hör till artiklar som finns och har en länk var", () => {
    const slugs = articles.map(article => article.slug);
    expect(Object.keys(ARTICLE_SERVICE_NOTES).filter(slug => !slugs.includes(slug))).toEqual([]);
    expect(noteTargets).toHaveLength(Object.keys(ARTICLE_SERVICE_NOTES).length);
  });

  it("finns för varje publikt kundcase", () => {
    expect(getPublicPortfolio().filter(project => !CASE_SERVICE_LINKS[project.slug]).map(project => project.slug)).toEqual([]);
  });

  it("går till sidor som finns", () => {
    const targets = [...noteTargets, ...Object.values(CASE_SERVICE_LINKS).map(link => link.to)];
    expect(targets.filter(path => !pages.has(path))).toEqual([]);
  });
});
