"use server";

import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, runAction, uuidArg, withOptionalId } from "@/infrastructure/http/create-action";
import { scheduleTranslation } from "@/modules/translation/presentation/schedule";
import { pickFields, translatableFields } from "@/modules/translation/domain/translation";
import { learningLogInputSchema, learningSubjectInputSchema, learningTrackInputSchema } from "../domain/learning";

const paths = ["/", "/dashboard", "/dashboard/habits", "/dashboard/learning", "/dashboard/analytics"];

export const saveTrack = createFormAction(
  withOptionalId(learningTrackInputSchema),
  async ({ id, ...input }, raw) => {
    const c = await getAppContainer();
    const track = await c.learning.saveTrack(id ?? null, input);
    // Level labels are public: translate them into the other language after the response.
    scheduleTranslation(
      c.translations,
      { entityType: "learning_track", entityId: track.id, sourceLocale: track.contentLocale, sourceFields: pickFields(track, translatableFields.learning_track), isPublic: track.isPublic },
      raw,
      paths,
    );
  },
  { name: "learning.saveTrack", revalidate: paths },
);

export const saveSubject = createFormAction(
  withOptionalId(learningSubjectInputSchema),
  async ({ id, ...input }) => void (await (await getAppContainer()).learning.saveSubject(id ?? null, input)),
  { name: "learning.saveSubject", revalidate: paths },
);

export const logStudy = createFormAction(
  learningLogInputSchema,
  async (input) => void (await (await getAppContainer()).learning.logStudy(input)),
  { name: "learning.log", revalidate: paths },
);

export async function deleteTrack(id: string) {
  return runAction("learning.deleteTrack", async () => (await getAppContainer()).learning.deleteTrack(uuidArg.parse(id)), { revalidate: paths });
}
export async function deleteSubject(id: string) {
  return runAction("learning.deleteSubject", async () => (await getAppContainer()).learning.deleteSubject(uuidArg.parse(id)), { revalidate: paths });
}
export async function deleteStudyLog(id: string) {
  return runAction("learning.deleteLog", async () => (await getAppContainer()).learning.deleteLog(uuidArg.parse(id)), { revalidate: paths });
}
