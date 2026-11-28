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
  const posts = container ? await container.blog.listPublished({ locale: "en" }).catch(() => []) : [];
  // Every post is available in both languages (original + translation).
  for (const post of posts) {
    const en = `${base}/blog/${post.slug}`;
    const vi = `${base}/vi/blog/${post.slug}`;
    entries.push({ url: en, lastModified: post.updatedAt, changeFrequency: "monthly", priority: 0.6, alternates: { languages: { en, vi } } });
  }
  return entries;
}
