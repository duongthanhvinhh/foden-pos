import { z } from "zod";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";

export const noteSchema = z.object({
  ...entityBase,
  categoryId: nullableString,
  title: z.string(),
  contentHtml: z.string(),
  contentText: z.string(),
  tags: z.array(z.string()),
  pinned: z.boolean(),
});
export type Note = z.infer<typeof noteSchema>;

export const noteInputSchema = z.object({
  title: fd.text(200),
  categoryId: fd.optionalUuid(),
  contentHtml: z.string().max(500_000).default(""),
  tags: fd.tags(),
  pinned: fd.checkbox(),
});
export type NoteInput = z.infer<typeof noteInputSchema>;
export type NoteWrite = NoteInput & { contentText: string };

export const noteCategorySchema = z.object({
  ...entityBase,
  name: z.string(),
  icon: nullableString,
  sortOrder: z.number().int(),
});
export type NoteCategory = z.infer<typeof noteCategorySchema>;
export const noteCategoryInputSchema = z.object({ name: fd.text(80), icon: fd.optionalText(8) });

export interface NoteSearch {
  query?: string;
  categoryId?: string;
  tag?: string;
}

export interface NoteRepository extends CrudRepository<Note, Partial<NoteWrite>> {
  search(criteria: NoteSearch): Promise<Note[]>;
}

/** Tag cloud with counts, most used first. */
export function tagCloud(notes: readonly Pick<Note, "tags">[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const n of notes) for (const t of n.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
