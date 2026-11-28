import { describe, expect, it } from "vitest";
import { preparePost, type BlogPostInput } from "./blog";

const input = (o: Partial<BlogPostInput> = {}): BlogPostInput => ({
  title: "Học AI mỗi ngày",
  slug: "",
  locale: "vi",
  categoryId: null,
  excerpt: null,
  contentHtml: "<p>Hello world</p>",
  coverUrl: null,
  status: "draft",
  tags: [],
  seoTitle: null,
  seoDescription: null,
  ...o,
});
const now = new Date("2026-11-28T00:00:00Z");

describe("preparePost", () => {
  it("derives slug, text, excerpt and reading time", () => {
    const p = preparePost(input(), "<p>Hello world</p>", null, now);
    expect(p).toMatchObject({ slug: "hoc-ai-moi-ngay", contentText: "Hello world", excerpt: "Hello world", readingTime: 1, publishedAt: null });
  });
  it("sets publishedAt on first publish only", () => {
    expect(preparePost(input({ status: "published" }), "", null, now).publishedAt).toBe(now.toISOString());
    expect(preparePost(input({ status: "published" }), "", { publishedAt: "2026-01-01T00:00:00.000Z" }, now).publishedAt).toBe("2026-01-01T00:00:00.000Z");
  });
  it("normalises a custom slug", () => expect(preparePost(input({ slug: "My Custom Slug!" }), "", null, now).slug).toBe("my-custom-slug"));
});
