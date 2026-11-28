"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { habitInputSchema, toggleHabitSchema } from "../domain/habit";

const paths = ["/dashboard", "/dashboard/habits", "/dashboard/analytics"];

export const saveHabit = createFormAction(
  withOptionalId(habitInputSchema),
  async ({ id, ...input }) => void (await (await getAppContainer()).habits.save(id ?? null, input)),
  { name: "habits.save", revalidate: paths },
);

export async function toggleHabit(habitId: string, date: string) {
  return runAction(
    "habits.toggle",
    async () => {
      const args = toggleHabitSchema.parse({ habitId, date });
      return (await getAppContainer()).habits.toggle(args.habitId, args.date);
    },
    { revalidate: paths },
  );
}

export async function deleteHabit(id: string) {
  return runAction("habits.delete", async () => (await getAppContainer()).habits.delete(uuidArg.parse(id)), { revalidate: paths });
}
