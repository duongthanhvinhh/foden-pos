import type { MetadataRoute } from "next";
import { getPublicContainer } from "@/infrastructure/container";
import { siteUrl } from "@/infrastructure/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entries: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "weekly", priority: 1, alternates: { languages: { en: base, vi: `${base}/vi` } } },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.8, alternates: { languages: { en: `${base}/blog`, vi: `${base}/vi/blog` } } },
  ];
  const container = getPublicContainer();
  const posts = container ? await container.blog.listPublished({}).catch(() => []) : [];
  for (const post of posts) {
    const prefix = post.locale === "en" ? "" : `/${post.locale}`;
    entries.push({ url: `${base}${prefix}/blog/${post.slug}`, lastModified: post.updatedAt, changeFrequency: "monthly", priority: 0.6 });
  }
  return entries;
}
