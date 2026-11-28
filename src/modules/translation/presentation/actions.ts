"use server";

import { ExternalServiceError, ValidationError } from "@/core/errors";
import { getAppContainer } from "@/infrastructure/container";
import { runAction } from "@/infrastructure/http/create-action";
import { profileCollectionKeys, profileCollections } from "@/modules/profile/domain/profile";
import type { SyncRequest, SyncResult } from "../application/translation.service";
import { translatableFields } from "../domain/translation";

const pick = (entity: Record<string, unknown>, fields: readonly string[]) =>
  Object.fromEntries(fields.map((f) => [f, typeof entity[f] === "string" ? (entity[f] as string) : null]));

/** Creates/refreshes translations for every piece of public content (backfill). Manual edits are kept. */
export async function translateAllPublicContent() {
  return runAction<SyncResult>(
    "translation.translateAll",
    async () => {
      const c = await getAppContainer();
      if (!c.translations.enabled) throw new ValidationError("GEMINI_API_KEY is not configured");

      const requests: SyncRequest[] = [];
      const me = await c.profile.getProfile();
      requests.push({ entityType: "profile", entityId: me.id, sourceLocale: me.contentLocale, sourceFields: pick(me, translatableFields.profile), isPublic: me.isPublic });

      const collections = await c.profile.listAllCollections();
      for (const key of profileCollectionKeys) {
        const entityType = profileCollections[key].translation;
        if (!entityType) continue;
        for (const item of collections[key] as unknown as (Record<string, unknown> & { id: string; isPublic: boolean; contentLocale: "en" | "vi" })[]) {
          requests.push({ entityType, entityId: item.id, sourceLocale: item.contentLocale, sourceFields: pick(item, translatableFields[entityType]), isPublic: item.isPublic });
        }
      }

      for (const summary of await c.blog.list()) {
        const post = await c.blog.get(summary.id);
        requests.push({
          entityType: "blog",
          entityId: post.id,
          sourceLocale: post.locale,
          sourceFields: pick(post, translatableFields.blog),
          isPublic: post.status === "published",
        });
      }

      const result = await c.translations.sync(requests);
      if (result.failed && result.translated === 0) throw new ExternalServiceError("Gemini");
      return result;
    },
    { revalidate: ["/", "/blog", "/blog/[slug]", "/dashboard/profile", "/dashboard/blog"] },
  );
}
