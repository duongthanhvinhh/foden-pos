"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, optionalId, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { sportInputSchema, sportMetricInputSchema, sportSessionInputSchema } from "../domain/sport";

const paths = ["/dashboard", "/dashboard/habits", "/dashboard/sports", "/dashboard/analytics"];

export const saveSport = createFormAction(
  withOptionalId(sportInputSchema),
  async ({ id, ...input }) => void (await (await getAppContainer()).sports.saveSport(id ?? null, input)),
  { name: "sports.saveSport", revalidate: paths },
);

export const saveMetric = createFormAction(
  withOptionalId(sportMetricInputSchema),
  async ({ id, ...input }) => void (await (await getAppContainer()).sports.saveMetric(id ?? null, input)),
  { name: "sports.saveMetric", revalidate: paths },
);

/** Base fields are validated statically; `metric.<key>` fields against the sport's definitions. */
export const saveSession = createFormAction(
  // passthrough schema: extend instead of intersect so metric.* fields survive
  sportSessionInputSchema.extend(optionalId.shape),
  async (raw) => {
    const { id, sportId, sessionDate, durationMinutes, location, notes, ...rest } = raw as typeof raw & Record<string, unknown>;
    const metrics = Object.fromEntries(
      Object.entries(rest)
        .filter(([k]) => k.startsWith("metric."))
        .map(([k, v]) => [k.slice("metric.".length), v]),
    );
    await (await getAppContainer()).sports.saveSession(id ?? null, { sportId, sessionDate, durationMinutes, location, notes }, metrics);
  },
  { name: "sports.saveSession", revalidate: paths },
);

export async function deleteSport(id: string) {
  return runAction("sports.deleteSport", async () => (await getAppContainer()).sports.deleteSport(uuidArg.parse(id)), { revalidate: paths });
}
export async function deleteMetric(id: string) {
  return runAction("sports.deleteMetric", async () => (await getAppContainer()).sports.deleteMetric(uuidArg.parse(id)), { revalidate: paths });
}
export async function deleteSession(id: string) {
  return runAction("sports.deleteSession", async () => (await getAppContainer()).sports.deleteSession(uuidArg.parse(id)), { revalidate: paths });
}
