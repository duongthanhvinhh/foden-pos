"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { calendarEventInputSchema, moveEventSchema } from "../domain/event";

const paths = ["/dashboard", "/dashboard/calendar"];

export const saveEvent = createFormAction(
  withOptionalId(calendarEventInputSchema),
  async ({ id, ...input }) => {
    const e = await (await getAppContainer()).calendar.save(id ?? null, input);
    return { id: e.id };
  },
  { name: "calendar.save", revalidate: paths },
);

export async function moveEvent(input: { id: string; startAt: string; endAt: string }) {
  return runAction(
    "calendar.move",
    async () => {
      const { id, startAt, endAt } = moveEventSchema.parse(input);
      await (await getAppContainer()).calendar.move(id, startAt, endAt);
    },
    { revalidate: paths },
  );
}

export async function deleteEvent(id: string) {
  return runAction("calendar.delete", async () => (await getAppContainer()).calendar.delete(uuidArg.parse(id)), { revalidate: paths });
}
