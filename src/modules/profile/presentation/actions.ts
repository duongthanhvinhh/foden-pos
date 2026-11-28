"use server";

import { z } from "zod";
import { ValidationError } from "@/core/errors";
import { formDataToObject, zodFieldErrors } from "@/core/validation";
import type { ActionState } from "@/core/action-state";
import { getAppContainer } from "@/infrastructure/container";
import { createFormAction, revalidateApp, runAction, toErrorState, uuidArg } from "@/infrastructure/http/create-action";
import { scheduleTranslation } from "@/modules/translation/presentation/schedule";
import { translatableFields } from "@/modules/translation/domain/translation";
import { getLocale } from "next-intl/server";
import { defaultFocusAreas, defaultInterestAreas, defaultTimeline } from "../application/sample-content";
import { profileCollectionKeys, profileCollections, profileInputSchema, type ProfileCollectionKey } from "../domain/profile";

const paths = ["/", "/dashboard/profile"];
const collectionKey = z.enum(profileCollectionKeys as [ProfileCollectionKey, ...ProfileCollectionKey[]]);

/** Picks an entity's translatable fields (e.g. title/description) as plain strings. */
const pickFields = (entity: Record<string, unknown>, fields: readonly string[]) =>
  Object.fromEntries(fields.map((f) => [f, typeof entity[f] === "string" ? (entity[f] as string) : null]));

export const saveProfile = createFormAction(
  profileInputSchema,
  async (input, raw) => {
    const c = await getAppContainer();
    const profile = await c.profile.updateProfile(input);
    // The tagline is deliberately not translated: it is always shown in English.
    scheduleTranslation(
      c.translations,
      { entityType: "profile", entityId: profile.id, sourceLocale: profile.contentLocale, sourceFields: pickFields(profile, translatableFields.profile), isPublic: profile.isPublic },
      raw,
      paths,
    );
  },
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
    const c = await getAppContainer();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const saved = (await c.profile.saveCollectionItem(key, id, parsed.data as any)) as unknown as Record<string, unknown> & { id: string; isPublic: boolean; contentLocale?: "en" | "vi" };
    const entityType = profileCollections[key].translation;
    if (entityType && saved.contentLocale) {
      scheduleTranslation(
        c.translations,
        { entityType, entityId: saved.id, sourceLocale: saved.contentLocale, sourceFields: pickFields(saved, translatableFields[entityType]), isPublic: saved.isPublic },
        raw,
        paths,
      );
    }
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

const storageUrl = z.string().url().max(1000);
const uploadSchema = z.object({ kind: z.enum(["avatar", "cv"]), url: storageUrl, originalUrl: storageUrl.optional() });

/**
 * The browser uploads straight to Storage (RLS-protected); this persists the public URL.
 * For the avatar, `originalUrl` is the full photo the crop (`url`) was made from.
 */
export async function setProfileAsset(kind: "avatar" | "cv", url: string, originalUrl?: string) {
  return runAction(
    "profile.setAsset",
    async () => {
      const c = await getAppContainer();
      const data = uploadSchema.parse({ kind, url, originalUrl });
      for (const u of [data.url, data.originalUrl]) {
        if (u && !u.includes(`/${c.user.id}/`)) throw new ValidationError("File is outside your storage folder");
      }
      if (data.kind === "avatar") await c.profile.setAvatar(data.url, data.originalUrl ?? null);
      else await c.profile.setCv(data.url);
    },
    { revalidate: paths },
  );
}

const sampleCollections = {
  focusAreas: { entityType: "focus_area", items: defaultFocusAreas },
  interestAreas: { entityType: "interest_area", items: defaultInterestAreas },
  timelineEvents: { entityType: "timeline_event", items: defaultTimeline },
} as const;
const sampleKey = z.enum(Object.keys(sampleCollections) as [keyof typeof sampleCollections, ...(keyof typeof sampleCollections)[]]);

/**
 * Copies the sample items (what the public site shows while a collection is empty) into the
 * owner's database as a starting point to edit. Written in the dashboard language; the other
 * language is stored as a hand-made translation, since the samples carry both.
 * Refuses when the collection already has items, so it can never duplicate.
 */
export async function importSampleContent(collection: string) {
  return runAction(
    "profile.importSampleContent",
    async () => {
      const key = sampleKey.parse(collection);
      const c = await getAppContainer();
      if ((await c.profile.listCollection(key)).length > 0) throw new ValidationError("This section already has items.");
      const locale = (await getLocale()) === "vi" ? "vi" : "en";
      const other = locale === "vi" ? "en" : "vi";
      const { entityType, items } = sampleCollections[key];
      const mine = items(locale);
      const theirs = items(other);
      const fields = translatableFields[entityType];
      for (const [i, sample] of mine.entries()) {
        const { id: _id, createdAt: _c, updatedAt: _u, ...input } = sample as Record<string, unknown>;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const saved = (await c.profile.saveCollectionItem(key, null, { ...input, sortOrder: i + 1 } as any)) as unknown as Record<string, unknown> & { id: string; isPublic: boolean };
        const translation = theirs[i] as Record<string, unknown> | undefined;
        const raw = Object.fromEntries(fields.map((f) => [`tr.${f}`, typeof translation?.[f] === "string" ? translation[f] : ""]));
        scheduleTranslation(
          c.translations,
          { entityType, entityId: saved.id, sourceLocale: locale, sourceFields: pickFields(saved, fields), isPublic: saved.isPublic },
          raw,
          paths,
        );
      }
      return { created: mine.length };
    },
    { revalidate: paths },
  );
}
