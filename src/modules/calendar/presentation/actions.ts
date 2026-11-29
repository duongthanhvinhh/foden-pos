"use server";

import { z } from "zod";
import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, withOptionalId } from "@/infrastructure/http/create-action";
import { calendarEventInputSchema, deleteEventSchema, eventTargetSchema, moveEventSchema, type EditScope } from "../domain/event";

const paths = ["/dashboard", "/dashboard/calendar"];

export const saveEvent = createFormAction(
  z.intersection(withOptionalId(calendarEventInputSchema), eventTargetSchema),
  async ({ id, occurrenceStart, scope, ...input }) => {
    const e = await (await getAppContainer()).calendar.save(id ? { id, occurrenceStart, scope } : null, input);
    return { id: e.id };
  },
  { name: "calendar.save", revalidate: paths },
);

export async function moveEvent(input: { id: string; startAt: string; endAt: string; occurrenceStart?: string; scope?: EditScope }) {
  return runAction(
    "calendar.move",
    async () => {
      const { id, startAt, endAt, occurrenceStart, scope } = moveEventSchema.parse(input);
      await (await getAppContainer()).calendar.move({ id, occurrenceStart, scope }, startAt, endAt);
    },
    { revalidate: paths },
  );
}

export async function deleteEvent(input: { id: string; occurrenceStart?: string; scope?: EditScope }) {
  return runAction("calendar.delete", async () => (await getAppContainer()).calendar.delete(deleteEventSchema.parse(input)), { revalidate: paths });
}
