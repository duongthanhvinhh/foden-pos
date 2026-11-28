import { z } from "zod";
import type { IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { percent } from "@/core/utils";
import { fd } from "@/core/validation";

export const bookStatuses = ["reading", "completed", "wishlist"] as const;
export type BookStatus = (typeof bookStatuses)[number];

export const bookSchema = z.object({
  ...entityBase,
  title: z.string(),
  author: nullableString,
  status: z.enum(bookStatuses),
  totalPages: z.number().int().nullable(),
  currentPage: z.number().int(),
  rating: z.number().int().nullable(),
  coverUrl: nullableString,
  startedAt: nullableString,
  finishedAt: nullableString,
});
export type Book = z.infer<typeof bookSchema>;

export const bookInputSchema = z
  .object({
    title: fd.text(300),
    author: fd.optionalText(200),
    status: z.enum(bookStatuses),
    totalPages: fd.optionalInt(1, 20000),
    currentPage: fd.int(0, 20000).default(0),
    rating: fd.optionalInt(1, 5),
    coverUrl: fd.url(),
    startedAt: fd.optionalDate(),
    finishedAt: fd.optionalDate(),
  })
  .refine((b) => b.totalPages === null || b.currentPage <= b.totalPages, {
    path: ["currentPage"],
    message: "Current page exceeds total pages",
  });
export type BookInput = z.infer<typeof bookInputSchema>;

export const bookNoteSchema = z.object({
  ...entityBase,
  bookId: z.string().uuid(),
  content: z.string(),
  page: z.number().int().nullable(),
});
export type BookNote = z.infer<typeof bookNoteSchema>;
export const bookNoteInputSchema = z.object({
  bookId: fd.uuid(),
  content: fd.text(5000),
  page: fd.optionalInt(0, 20000),
});
export type BookNoteInput = z.infer<typeof bookNoteInputSchema>;

export type BookRepository = CrudRepository<Book, Partial<BookInput>>;
export type BookNoteRepository = CrudRepository<BookNote, Partial<BookNoteInput>>;

// ───────────────────────────── Domain rules ─────────────────────────────

export function bookProgress(book: Pick<Book, "status" | "currentPage" | "totalPages">): number {
  if (book.status === "completed") return 100;
  if (!book.totalPages) return 0;
  return percent(book.currentPage, book.totalPages);
}

/**
 * Status transitions keep dates and pages consistent:
 * starting a book stamps startedAt; completing it stamps finishedAt and sets the last page.
 */
export function normalizeBook(input: BookInput, today: IsoDate): BookInput {
  const next = { ...input };
  if (next.status === "reading" && !next.startedAt) next.startedAt = today;
  if (next.status === "completed") {
    next.finishedAt ??= today;
    next.startedAt ??= next.finishedAt;
    if (next.totalPages) next.currentPage = next.totalPages;
  }
  if (next.status === "wishlist") next.finishedAt = null;
  return next;
}

export interface ReadingStats {
  reading: number;
  completed: number;
  wishlist: number;
  completedThisMonth: number;
  completedThisYear: number;
  pagesRead: number;
  monthlyGoal: number;
  monthlyGoalProgress: number;
  averageRating: number | null;
}

export function readingStats(books: readonly Book[], today: IsoDate, monthlyGoal: number): ReadingStats {
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);
  const completed = books.filter((b) => b.status === "completed");
  const completedThisMonth = completed.filter((b) => b.finishedAt?.startsWith(month)).length;
  const rated = completed.filter((b) => b.rating !== null);
  return {
    reading: books.filter((b) => b.status === "reading").length,
    completed: completed.length,
    wishlist: books.filter((b) => b.status === "wishlist").length,
    completedThisMonth,
    completedThisYear: completed.filter((b) => b.finishedAt?.startsWith(year)).length,
    pagesRead: books.reduce((s, b) => s + (b.status === "wishlist" ? 0 : b.currentPage), 0),
    monthlyGoal,
    monthlyGoalProgress: percent(completedThisMonth, monthlyGoal),
    averageRating: rated.length
      ? Math.round((rated.reduce((s, b) => s + (b.rating ?? 0), 0) / rated.length) * 10) / 10
      : null,
  };
}
