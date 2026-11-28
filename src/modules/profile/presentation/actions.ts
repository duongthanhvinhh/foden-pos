"use server";

import { z } from "zod";
import { ValidationError } from "@/core/errors";
import { formDataToObject, zodFieldErrors } from "@/core/validation";
import type { ActionState } from "@/core/action-state";
import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, revalidateApp, runAction, toErrorState, uuidArg } from "@/infrastructure/http/create-action";
import { profileCollectionKeys, profileCollections, profileInputSchema, type ProfileCollectionKey } from "../domain/profile";

const paths = ["/", "/dashboard/profile"];
const collectionKey = z.enum(profileCollectionKeys as [ProfileCollectionKey, ...ProfileCollectionKey[]]);

export const saveProfile = createFormAction(
  profileInputSchema,
  async (input) => void (await (await getAppContainer()).profile.updateProfile(input)),
  { name: "profile.save", revalidate: paths },
);

/** Generic create/update for every profile collection, validated by the registry schema. */
export async function saveCollectionItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const raw = formDataToObject(formData);
    const key = collectionKey.parse(raw.__collection);
    const id = typeof raw.id === "string" && raw.id ? uuidArg.parse(raw.id) : null;
    const parsed = profileCollections[key].input.safeParse(raw);
    if (!parsed.success) throw new ValidationError("Please check the highlighted fields.", zodFieldErrors(parsed.error));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (await getAppContainer()).profile.saveCollectionItem(key, id, parsed.data as any);
    revalidateApp(paths);
    return { status: "success" };
  } catch (error) {
    return toErrorState(error, "profile.saveCollectionItem");
  }
}

export async function deleteCollectionItem(collection: string, id: string) {
  return runAction(
    "profile.deleteCollectionItem",
    async () => (await getAppContainer()).profile.deleteCollectionItem(collectionKey.parse(collection), uuidArg.parse(id)),
    { revalidate: paths },
  );
}

const uploadSchema = z.object({ kind: z.enum(["avatar", "cv"]), url: z.string().url().max(1000) });

/** The browser uploads straight to Storage (RLS-protected); this persists the public URL. */
export async function setProfileAsset(kind: "avatar" | "cv", url: string) {
  return runAction(
    "profile.setAsset",
    async () => {
      const c = await getAppContainer();
      const data = uploadSchema.parse({ kind, url });
      if (!data.url.includes(`/${c.user.id}/`)) throw new ValidationError("File is outside your storage folder");
      if (data.kind === "avatar") await c.profile.setAvatar(data.url);
      else await c.profile.setCv(data.url);
    },
    { revalidate: paths },
  );
}
