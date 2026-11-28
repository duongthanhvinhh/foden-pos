import type { Clock } from "@/core/clock";
import { ConflictError, NotFoundError } from "@/core/errors";
import type { CrudRepository } from "@/core/repository";
import { slugify } from "@/core/utils";
import { blogStats, preparePost, type BlogCategory, type BlogPost, type BlogPostInput, type BlogPostSummary, type BlogRepository } from "../domain/blog";

export type HtmlSanitizer = (html: string) => string;

export class BlogService {
  constructor(
    private readonly posts: BlogRepository & { listSummaries(): Promise<BlogPostSummary[]> },
    private readonly categories: CrudRepository<BlogCategory, { name: string; slug: string }>,
    private readonly sanitize: HtmlSanitizer,
    private readonly clock: Clock,
  ) {}

  list(): Promise<BlogPostSummary[]> {
    return this.posts.listSummaries();
  }

  async get(id: string): Promise<BlogPost> {
    const post = await this.posts.findById(id);
    if (!post) throw new NotFoundError("Post", id);
    return post;
  }

  async save(id: string | null, input: BlogPostInput): Promise<BlogPost> {
    const existing = id ? await this.get(id) : null;
    const write = preparePost(input, this.sanitize(input.contentHtml), existing, this.clock.now());
    const clash = await this.posts.findBySlug(write.slug);
    if (clash && clash.id !== id) throw new ConflictError(`Slug "${write.slug}" is already used`, { publicMessage: `The slug "${write.slug}" is already used by another post.`, text: { key: "slugTaken", values: { slug: write.slug } } });
    return id ? this.posts.update(id, write) : this.posts.create(write);
  }

  delete(id: string): Promise<void> {
    return this.posts.delete(id);
  }

  listCategories(): Promise<BlogCategory[]> {
    return this.categories.list({ orderBy: [{ field: "name" }] });
  }

  createCategory(name: string): Promise<BlogCategory> {
    return this.categories.create({ name, slug: slugify(name) });
  }

  deleteCategory(id: string): Promise<void> {
    return this.categories.delete(id);
  }

  async stats() {
    return blogStats(await this.list());
  }
}
