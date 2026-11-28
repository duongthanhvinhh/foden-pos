"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { goalInputSchema, goalProgressInputSchema } from "../domain/goal";

// "/" because a public focus area can show a goal's progress.
const paths = ["/", "/dashboard", "/dashboard/goals", "/dashboard/analytics"];

export const saveGoal = createFormAction(
  withOptionalId(goalInputSchema),
  async ({ id, ...input }) => (await getAppContainer()).goals.save(id ?? null, input),
  { name: "goals.save", revalidate: paths },
);

export const recordGoalProgress = createFormAction(
  goalProgressInputSchema,
  async (input) => (await getAppContainer()).goals.recordProgress(input),
  { name: "goals.progress", revalidate: paths },
);

export async function deleteGoal(id: string) {
  return runAction("goals.delete", async () => (await getAppContainer()).goals.delete(uuidArg.parse(id)), { revalidate: paths });
}

export async function completeGoal(id: string) {
  return runAction("goals.complete", async () => void (await (await getAppContainer()).goals.complete(uuidArg.parse(id))), { revalidate: paths });
}

export async function setGoalArchived(id: string, archived: boolean) {
  return runAction("goals.archive", async () => void (await (await getAppContainer()).goals.setArchived(uuidArg.parse(id), archived)), { revalidate: paths });
}
