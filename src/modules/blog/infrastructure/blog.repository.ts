import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository, mapPostgrestError } from "@/infrastructure/supabase/repository";
import { rowToEntity } from "@/infrastructure/supabase/mapper";
import {
  blogCategorySchema,
  blogPostSchema,
  type BlogCategory,
  type BlogPost,
  type BlogPostSummary,
  type BlogPostWrite,
  type BlogRepository,
  type LocalizedPost,
  type PublicBlogReader,
} from "../domain/blog";
import type { TranslationService } from "@/modules/translation/application/translation.service";
import type { CrudRepository } from "@/core/repository";
import { readingTime, stripHtml } from "@/core/utils";

const summaryColumns =
  "id, created_at, updated_at, category_id, title, slug, locale, excerpt, cover_url, status, tags, seo_title, seo_description, reading_time, view_count, published_at";
const summarySchema = blogPostSchema.omit({ contentHtml: true, contentJson: true, contentText: true });

export class SupabaseBlogRepository extends SupabaseCrudRepository<BlogPost, Partial<BlogPostWrite>> implements BlogRepository {
  constructor(db: SupabaseClient) {
    super(db, "blogs", blogPostSchema, "Post");
  }

  async findBySlug(slug: string): Promise<BlogPost | null> {
    const { data, error } = await this.db.from("blogs").select("*").eq("slug", slug).maybeSingle();
    if (error) this.fail(error);
    return data ? this.parse(data) : null;
  }

  async listSummaries(): Promise<BlogPostSummary[]> {
    const { data, error } = await this.db.from("blogs").select(summaryColumns).order("updated_at", { ascending: false });
    if (error) this.fail(error);
    return (data ?? []).map((r) => summarySchema.parse(rowToEntity(r)));
  }
}

/** Anonymous reader for the public site, scoped to the site owner. */
export class SupabasePublicBlogReader implements PublicBlogReader {
  constructor(
    private readonly db: SupabaseClient,
    private readonly ownerId: string,
    private readonly translations: TranslationService,
  ) {}

  async listPublished(options: { locale: "en" | "vi"; limit?: number; tag?: string }): Promise<BlogPostSummary[]> {
    let q = this.db
      .from("blogs")
      .select(summaryColumns)
      .eq("user_id", this.ownerId)
      .eq("status", "published")
      .order("published_at", { ascending: false });
    if (options.tag) q = q.contains("tags", [options.tag]);
    if (options.limit) q = q.limit(options.limit);
    const { data, error } = await q;
    if (error) throw mapPostgrestError(error, "Post");
    const posts = (data ?? []).map((r) => summarySchema.parse(rowToEntity(r)));
    return this.translations.localize("blog", posts, options.locale, (p) => p.locale);
  }

  async findPublishedBySlug(slug: string, locale: "en" | "vi"): Promise<LocalizedPost | null> {
    const { data, error } = await this.db
      .from("blogs")
      .select("*")
      .eq("user_id", this.ownerId)
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    if (error) throw mapPostgrestError(error, "Post");
    if (!data) return null;
    const post = blogPostSchema.parse(rowToEntity(data));
    const shown = await this.translations.localizeOne("blog", post, locale, post.locale);
    return {
      post: shown.translated ? { ...shown.item, readingTime: readingTime(stripHtml(shown.item.contentHtml)) } : post,
      translatedFrom: shown.translated ? post.locale : null,
      machineTranslated: shown.machineTranslated,
    };
  }

  async incrementViews(id: string): Promise<void> {
    await this.db.rpc("increment_blog_view", { p_blog_id: id });
  }
}

export const createBlogCategoryRepository = (db: SupabaseClient): CrudRepository<BlogCategory, { name: string; slug: string }> =>
  new SupabaseCrudRepository<BlogCategory, { name: string; slug: string }>(db, "blog_categories", blogCategorySchema, "Category");

export class SupabaseBlogImageRepository {
  constructor(private readonly db: SupabaseClient) {}
  async register(input: { blogId: string | null; storagePath: string; url: string; alt: string | null }): Promise<void> {
    const { error } = await this.db
      .from("blog_images")
      .insert({ blog_id: input.blogId, storage_path: input.storagePath, url: input.url, alt: input.alt });
    if (error) throw mapPostgrestError(error, "Image");
  }
}
