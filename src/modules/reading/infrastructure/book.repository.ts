import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import { bookNoteSchema, bookSchema, type Book, type BookInput, type BookNote, type BookNoteInput, type BookNoteRepository, type BookRepository } from "../domain/book";

export const createBookRepository = (db: SupabaseClient): BookRepository =>
  new SupabaseCrudRepository<Book, Partial<BookInput>>(db, "books", bookSchema, "Book");
export const createBookNoteRepository = (db: SupabaseClient): BookNoteRepository =>
  new SupabaseCrudRepository<BookNote, Partial<BookNoteInput>>(db, "book_notes", bookNoteSchema, "Book note");
