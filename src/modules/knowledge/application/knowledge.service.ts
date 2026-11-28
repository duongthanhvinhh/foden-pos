import { NotFoundError } from "@/core/errors";
import type { CrudRepository } from "@/core/repository";
import { stripHtml } from "@/core/utils";
import type { HtmlSanitizer } from "@/modules/blog/application/blog.service";
import { tagCloud, type Note, type NoteCategory, type NoteInput, type NoteRepository, type NoteSearch } from "../domain/note";

export class KnowledgeService {
  constructor(
    private readonly notes: NoteRepository,
    private readonly categories: CrudRepository<NoteCategory, { name: string; icon: string | null }>,
    private readonly sanitize: HtmlSanitizer,
  ) {}

  search(criteria: NoteSearch): Promise<Note[]> {
    return this.notes.search(criteria);
  }

  async get(id: string): Promise<Note> {
    const note = await this.notes.findById(id);
    if (!note) throw new NotFoundError("Note", id);
    return note;
  }

  save(id: string | null, input: NoteInput): Promise<Note> {
    const contentHtml = this.sanitize(input.contentHtml);
    const write = { ...input, contentHtml, contentText: stripHtml(contentHtml) };
    return id ? this.notes.update(id, write) : this.notes.create(write);
  }

  delete(id: string): Promise<void> {
    return this.notes.delete(id);
  }

  listCategories(): Promise<NoteCategory[]> {
    return this.categories.list({ orderBy: [{ field: "sortOrder" }, { field: "name" }] });
  }

  createCategory(input: { name: string; icon: string | null }): Promise<NoteCategory> {
    return this.categories.create(input);
  }

  deleteCategory(id: string): Promise<void> {
    return this.categories.delete(id);
  }

  async tags() {
    return tagCloud(await this.notes.search({}));
  }
}
