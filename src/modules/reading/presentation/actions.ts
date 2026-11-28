"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { bookInputSchema, bookNoteInputSchema } from "../domain/book";

const paths = ["/dashboard", "/dashboard/reading", "/dashboard/analytics"];

export const saveBook = createFormAction(
  withOptionalId(bookInputSchema),
  async ({ id, ...input }) => void (await (await getAppContainer()).reading.save(id ?? null, input)),
  { name: "reading.save", revalidate: paths },
);

export const saveBookNote = createFormAction(
  withOptionalId(bookNoteInputSchema),
  async ({ id, ...input }) => void (await (await getAppContainer()).reading.saveNote(id ?? null, input)),
  { name: "reading.saveNote", revalidate: paths },
);

export async function deleteBook(id: string) {
  return runAction("reading.delete", async () => (await getAppContainer()).reading.delete(uuidArg.parse(id)), { revalidate: paths });
}
export async function deleteBookNote(id: string) {
  return runAction("reading.deleteNote", async () => (await getAppContainer()).reading.deleteNote(uuidArg.parse(id)), { revalidate: paths });
}
