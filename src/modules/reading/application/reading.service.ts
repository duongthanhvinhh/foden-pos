import type { Clock } from "@/core/clock";
import { bookProgress, normalizeBook, readingStats, type BookInput, type BookNoteInput, type BookNoteRepository, type BookRepository } from "../domain/book";

export class ReadingService {
  constructor(
    private readonly books: BookRepository,
    private readonly notes: BookNoteRepository,
    private readonly clock: Clock,
  ) {}

  list() {
    return this.books.list({ orderBy: [{ field: "status" }, { field: "updatedAt", ascending: false }] });
  }

  save(id: string | null, input: BookInput) {
    const normalized = normalizeBook(input, this.clock.today());
    return id ? this.books.update(id, normalized) : this.books.create(normalized);
  }

  delete(id: string) {
    return this.books.delete(id);
  }

  saveNote(id: string | null, input: BookNoteInput) {
    return id ? this.notes.update(id, input) : this.notes.create(input);
  }

  deleteNote(id: string) {
    return this.notes.delete(id);
  }

  async overview(monthlyGoal: number) {
    const [books, notes] = await Promise.all([this.list(), this.notes.list({ orderBy: [{ field: "createdAt", ascending: false }] })]);
    return {
      books: books.map((book) => ({ book, progress: bookProgress(book), notes: notes.filter((n) => n.bookId === book.id) })),
      stats: readingStats(books, this.clock.today(), monthlyGoal),
    };
  }
}
