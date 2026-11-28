import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CrudRepository } from "@/core/repository";
import { SupabaseCrudRepository } from "@/infrastructure/supabase/repository";
import {
  noteCategorySchema,
  noteSchema,
  type Note,
  type NoteCategory,
  type NoteRepository,
  type NoteSearch,
  type NoteWrite,
} from "../domain/note";

const noteColumns = "id, created_at, updated_at, category_id, title, content_html, content_text, tags, pinned";

export class SupabaseNoteRepository extends SupabaseCrudRepository<Note, Partial<NoteWrite>> implements NoteRepository {
  constructor(db: SupabaseClient) {
    super(db, "notes", noteSchema, "Note", noteColumns);
  }

  async search({ query, categoryId, tag }: NoteSearch): Promise<Note[]> {
    let q = this.db.from("notes").select(noteColumns);
    if (query?.trim()) q = q.textSearch("search_vector", query.trim(), { type: "websearch", config: "simple" });
    if (categoryId) q = q.eq("category_id", categoryId);
    if (tag) q = q.contains("tags", [tag]);
    const { data, error } = await q.order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(200);
    if (error) this.fail(error);
    return this.parseMany(data);
  }
}

export const createNoteCategoryRepository = (db: SupabaseClient): CrudRepository<NoteCategory, { name: string; icon: string | null }> =>
  new SupabaseCrudRepository<NoteCategory, { name: string; icon: string | null }>(db, "note_categories", noteCategorySchema, "Category");
