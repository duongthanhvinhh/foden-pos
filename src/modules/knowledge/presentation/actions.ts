"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { noteCategoryInputSchema, noteInputSchema } from "../domain/note";

const paths = ["/dashboard/knowledge"];

export const saveNote = createFormAction(
  withOptionalId(noteInputSchema),
  async ({ id, ...input }) => {
    const note = await (await getAppContainer()).knowledge.save(id ?? null, input);
    return { id: note.id };
  },
  { name: "knowledge.save", revalidate: paths },
);

export const saveNoteCategory = createFormAction(
  noteCategoryInputSchema,
  async (input) => void (await (await getAppContainer()).knowledge.createCategory({ name: input.name, icon: input.icon })),
  { name: "knowledge.saveCategory", revalidate: paths },
);

export async function deleteNote(id: string) {
  return runAction("knowledge.delete", async () => (await getAppContainer()).knowledge.delete(uuidArg.parse(id)), { revalidate: paths });
}
export async function deleteNoteCategory(id: string) {
  return runAction("knowledge.deleteCategory", async () => (await getAppContainer()).knowledge.deleteCategory(uuidArg.parse(id)), { revalidate: paths });
}
