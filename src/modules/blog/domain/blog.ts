import { z } from "zod";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { readingTime, slugify, stripHtml, truncate } from "@/core/utils";
import { fd } from "@/core/validation";

export const blogStatuses = ["draft", "published"] as const;
export const blogLocales = ["en", "vi"] as const;

export const blogPostSchema = z.object({
  ...entityBase,
  categoryId: nullableString,
  title: z.string(),
  slug: z.string(),
  locale: z.enum(blogLocales),
  excerpt: nullableString,
  contentHtml: z.string(),
  contentJson: z.unknown().nullable(),
  contentText: z.string(),
  coverUrl: nullableString,
  status: z.enum(blogStatuses),
  tags: z.array(z.string()),
  seoTitle: nullableString,
  seoDescription: nullableString,
  readingTime: z.number().int(),
  viewCount: z.number().int(),
  publishedAt: nullableString,
});
export type BlogPost = z.infer<typeof blogPostSchema>;
export type BlogPostSummary = Omit<BlogPost, "contentHtml" | "contentJson" | "contentText">;

export const blogPostInputSchema = z.object({
  title: fd.text(200),
  slug: z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().max(80)).default(""),
  locale: z.enum(blogLocales),
  categoryId: fd.optionalUuid(),
  excerpt: fd.optionalText(500),
  contentHtml: z.string().max(500_000).default(""),
  contentJson: fd.json(z.unknown()).optional(),
  coverUrl: fd.url(),
  status: z.enum(blogStatuses),
  tags: fd.tags(),
  seoTitle: fd.optionalText(70),
  seoDescription: fd.optionalText(170),
});
export type BlogPostInput = z.infer<typeof blogPostInputSchema>;

export const blogCategorySchema = z.object({ ...entityBase, name: z.string(), slug: z.string() });
export type BlogCategory = z.infer<typeof blogCategorySchema>;
export const blogCategoryInputSchema = z.object({ name: fd.text(80) });

export type BlogPostWrite = Omit<BlogPostInput, "contentJson"> & {
  contentJson: unknown;
  contentText: string;
  readingTime: number;
  publishedAt: string | null;
};

export interface BlogRepository extends CrudRepository<BlogPost, Partial<BlogPostWrite>> {
  findBySlug(slug: string): Promise<BlogPost | null>;
}

/** A published post as shown in one language, with disclosure of machine translation. */
export interface LocalizedPost {
  post: BlogPost;
  /** Language the post was written in, when the reader sees a translation. */
  translatedFrom: "en" | "vi" | null;
  machineTranslated: boolean;
}

export interface PublicBlogReader {
  /** Every published post, shown in `locale` (translated when a translation exists). */
  listPublished(options: { locale: "en" | "vi"; limit?: number; tag?: string }): Promise<BlogPostSummary[]>;
  findPublishedBySlug(slug: string, locale: "en" | "vi"): Promise<LocalizedPost | null>;
}

// ───────────────────────────── Domain rules ─────────────────────────────

/**
 * Normalises a post before persistence: slug, plain text, reading time,
 * excerpt and the publish transition (publishedAt is set once, on first publish).
 */
export function preparePost(
  input: BlogPostInput,
  sanitizedHtml: string,
  existing: Pick<BlogPost, "publishedAt"> | null,
  now: Date,
): BlogPostWrite {
  const contentText = stripHtml(sanitizedHtml);
  const slug = slugify(input.slug || input.title);
  if (!slug) throw new Error("Unable to derive a slug from the title");
  const publishedAt =
    input.status === "published" ? (existing?.publishedAt ?? now.toISOString()) : (existing?.publishedAt ?? null);
  return {
    ...input,
    slug,
    contentHtml: sanitizedHtml,
    contentJson: input.contentJson ?? null,
    contentText,
    readingTime: readingTime(contentText),
    excerpt: input.excerpt ?? (contentText ? truncate(contentText, 200) : null),
    publishedAt,
  };
}

export function blogStats(posts: readonly Pick<BlogPost, "status" | "viewCount" | "readingTime">[]) {
  const published = posts.filter((p) => p.status === "published");
  return {
    total: posts.length,
    published: published.length,
    drafts: posts.length - published.length,
    views: published.reduce((s, p) => s + p.viewCount, 0),
    minutesWritten: posts.reduce((s, p) => s + p.readingTime, 0),
  };
}
