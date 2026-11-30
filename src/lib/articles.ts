import editorialArticles from '../content/editorial/articles.json';
import { redirectDestination } from "./routePolicy";
import type { Article } from "./articleTypes";
import { articles1to6 } from "./articlesData1";
import { articles7to12 } from "./articlesData2";
import { articles13to18 } from "./articlesData3";
import { articles19to24 } from "./articlesData4";
import { articles25to30 } from "./articlesData5";
import { articles31to33 } from "./articlesData6";
import { articles31to40 } from "./articlesData7";

export type { Article } from "./articleTypes";

export const articles: Article[] = [
  ...editorialArticles,
  ...articles31to40,
  ...articles31to33,
  ...articles25to30,
  ...articles19to24,
  ...articles13to18,
  ...articles1to6,
  ...articles7to12,
].filter(article => !redirectDestination("/blogg/" + article.slug));

export const getArticle = (slug: string): Article | undefined =>
  articles.find((a) => a.slug === slug);

export const getRelatedArticles = (slugs: string[]): Article[] =>
  slugs.map((s) => articles.find((a) => a.slug === s)).filter((a): a is Article => Boolean(a));

export const articleCategories = Array.from(new Set(articles.map((a) => a.category)));
