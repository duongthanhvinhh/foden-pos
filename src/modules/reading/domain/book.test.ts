import { describe, expect, it } from "vitest";
import { bookProgress, normalizeBook, readingStats, type Book, type BookInput } from "./book";

const input = (o: Partial<BookInput>): BookInput => ({ title: "Deep Work", author: null, status: "reading", totalPages: 300, currentPage: 0, rating: null, coverUrl: null, startedAt: null, finishedAt: null, ...o });
const book = (o: Partial<Book>): Book => ({ id: crypto.randomUUID(), createdAt: "", updatedAt: "", ...input({}), ...o }) as Book;

describe("reading rules", () => {
  it("progress", () => {
    expect(bookProgress({ status: "reading", currentPage: 150, totalPages: 300 })).toBe(50);
    expect(bookProgress({ status: "completed", currentPage: 0, totalPages: null })).toBe(100);
  });
  it("completing stamps dates and last page", () => expect(normalizeBook(input({ status: "completed" }), "2026-11-28")).toMatchObject({ finishedAt: "2026-11-28", startedAt: "2026-11-28", currentPage: 300 }));
  it("starting stamps startedAt", () => expect(normalizeBook(input({}), "2026-11-28").startedAt).toBe("2026-11-28"));
  it("monthly goal", () => {
    const s = readingStats([book({ status: "completed", finishedAt: "2026-11-03", rating: 4 }), book({ status: "completed", finishedAt: "2026-10-03", rating: 5 }), book({ status: "wishlist" })], "2026-11-28", 2);
    expect(s).toMatchObject({ completed: 2, completedThisMonth: 1, monthlyGoalProgress: 50, wishlist: 1, averageRating: 4.5 });
  });
});
