import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { mapPostgrestError } from "@/infrastructure/supabase/repository";
import {
  contentLocaleSchema,
  translatableFields,
  type ContentLocale,
  type TranslatableEntity,
  type TranslationRecord,
  type TranslationRepository,
} from "../domain/translation";

const rowSchema = z.object({
  entity_type: z.enum(Object.keys(translatableFields) as [TranslatableEntity, ...TranslatableEntity[]]),
  entity_id: z.string().uuid(),
  field: z.string(),
  locale: contentLocaleSchema,
  source_locale: contentLocaleSchema,
  value: z.string(),
  source: z.enum(["auto", "manual"]),
  source_hash: z.string().nullable(),
  is_public: z.boolean(),
});

const toRecord = (row: z.infer<typeof rowSchema>): TranslationRecord => ({
  entityType: row.entity_type,
  entityId: row.entity_id,
  field: row.field,
  locale: row.locale,
  sourceLocale: row.source_locale,
  value: row.value,
  source: row.source,
  sourceHash: row.source_hash,
  isPublic: row.is_public,
});

const COLUMNS = "entity_type, entity_id, field, locale, source_locale, value, source, source_hash, is_public";

/** Works with both the owner client (all rows) and the anonymous client (RLS: public rows only). */
export class SupabaseTranslationRepository implements TranslationRepository {
  constructor(private readonly db: SupabaseClient) {}

  async list(entityType: TranslatableEntity, entityIds: readonly string[], locale?: ContentLocale): Promise<TranslationRecord[]> {
    if (entityIds.length === 0) return [];
    let q = this.db.from("content_translations").select(COLUMNS).eq("entity_type", entityType).in("entity_id", [...entityIds]);
    if (locale) q = q.eq("locale", locale);
    const { data, error } = await q;
    if (error) throw mapPostgrestError(error, "Translation");
    return (data ?? []).map((r) => toRecord(rowSchema.parse(r)));
  }

  async upsert(records: readonly TranslationRecord[]): Promise<void> {
    if (records.length === 0) return;
    const { error } = await this.db.from("content_translations").upsert(
      records.map((r) => ({
        entity_type: r.entityType,
        entity_id: r.entityId,
        field: r.field,
        locale: r.locale,
        source_locale: r.sourceLocale,
        value: r.value,
        source: r.source,
        source_hash: r.sourceHash,
        is_public: r.isPublic,
      })),
      { onConflict: "entity_type,entity_id,field,locale" },
    );
    if (error) throw mapPostgrestError(error, "Translation");
  }

  async remove(entityType: TranslatableEntity, entityId: string, fields?: readonly string[]): Promise<void> {
    let q = this.db.from("content_translations").delete().eq("entity_type", entityType).eq("entity_id", entityId);
    if (fields?.length) q = q.in("field", [...fields]);
    const { error } = await q;
    if (error) throw mapPostgrestError(error, "Translation");
  }

  async setPublic(entityType: TranslatableEntity, entityId: string, isPublic: boolean): Promise<void> {
    const { error } = await this.db
      .from("content_translations")
      .update({ is_public: isPublic })
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .neq("is_public", isPublic);
    if (error) throw mapPostgrestError(error, "Translation");
  }
}
