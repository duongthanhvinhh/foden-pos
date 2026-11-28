/**
 * Maps an app path ("/", "/blog/[slug]", "/dashboard/goals") to the route's *file-system*
 * path, which is what Next.js derives cache tags from. Route groups such as `(public)` are
 * part of it: revalidating `/[locale]` would miss the home page at `/[locale]/(public)`.
 */
export function routeFilePath(path: string): string {
  const isPublic = path === "/" || path === "/blog" || path.startsWith("/blog/");
  const normalized = path === "/" ? "" : path;
  return isPublic ? `/[locale]/(public)${normalized}` : `/[locale]${normalized}`;
}
