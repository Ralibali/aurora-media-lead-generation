import policy from "@/data/route-policy.json";

const redirects: Record<string, string> = policy.redirects;

export function redirectDestination(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const blogPath = path.replace(/^\/artiklar\/(?=[^/]+$)/, "/blogg/");
  return redirects[blogPath] ?? (path !== pathname || blogPath !== path ? blogPath : undefined);
}

export function indexableCity(slug: string) {
  return policy.indexableCities.includes(slug);
}
