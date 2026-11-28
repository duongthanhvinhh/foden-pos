import { z } from "zod";

/**
 * Write-once bilingual content.
 *
 * Public content is written in one language (its `contentLocale`); the other language is
 * produced by machine translation and stored as TranslationRecords. A record made by hand
 * (`manual`) is never overwritten automatically; an `auto` record is refreshed whenever the
 * source text changes (detected through `sourceHash`).
 */

export const contentLocales = ["en", "vi"] as const;
export type ContentLocale = (typeof contentLocales)[number];
export const contentLocaleSchema = z.enum(contentLocales);

export const otherLocale = (locale: ContentLocale): ContentLocale => (locale === "en" ? "vi" : "en");

/** Which fields of which public entities are translated. Private data is never translated. */
export const translatableFields = {
  profile: ["headline", "bio", "careerSummary"],
  interest_area: ["title", "description"],
  focus_area: ["title", "description", "currentLabel", "targetLabel"],
  timeline_event: ["title", "description"],
  education: ["degree", "field", "description"],
  achievement: ["title", "description"],
  blog: ["title", "excerpt", "contentHtml", "seoTitle", "seoDescription"],
  learning_track: ["currentLevel", "targetLevel"],
} as const satisfies Record<string, readonly string[]>;

export type TranslatableEntity = keyof typeof translatableFields;
export type TranslatableField<E extends TranslatableEntity> = (typeof translatableFields)[E][number];

/** An entity's translatable fields as plain strings (non-strings become null). */
export function pickFields(entity: object, fields: readonly string[]): Record<string, string | null> {
  const record = entity as Record<string, unknown>;
  return Object.fromEntries(fields.map((f) => [f, typeof record[f] === "string" ? (record[f] as string) : null]));
}

/** Fields that contain rich-text HTML (sanitised, tags preserved by the translator). */
export const htmlFields: ReadonlySet<string> = new Set(["contentHtml"]);

/** Fields longer than this are not sent for automatic translation. */
export const MAX_AUTO_TRANSLATE_CHARS = 100_000;

export interface TranslationRecord {
  entityType: TranslatableEntity;
  entityId: string;
  field: string;
  locale: ContentLocale;
  sourceLocale: ContentLocale;
  value: string;
  source: "auto" | "manual";
  sourceHash: string | null;
  isPublic: boolean;
}

/** Deterministic, dependency-free 32-bit FNV-1a hash (hex) used to detect source changes. */
export function hashSource(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export interface PlanInput {
  sourceFields: Record<string, string | null | undefined>;
  existing: readonly TranslationRecord[];
  targetLocale: ContentLocale;
  /** Re-translate everything, including manual edits ("Translate again"). */
  force?: boolean;
}

export interface TranslationPlan {
  /** Fields that need a (new) machine translation. */
  toTranslate: string[];
  /** Fields whose source became empty: their translation must be removed. */
  toDelete: string[];
  /** Manual translations whose source changed since they were written (kept, but flagged). */
  staleManual: string[];
}

export function planTranslations({ sourceFields, existing, targetLocale, force = false }: PlanInput): TranslationPlan {
  const plan: TranslationPlan = { toTranslate: [], toDelete: [], staleManual: [] };
  for (const [field, raw] of Object.entries(sourceFields)) {
    const text = (raw ?? "").trim();
    const current = existing.find((r) => r.field === field && r.locale === targetLocale);
    if (!text) {
      if (current) plan.toDelete.push(field);
      continue;
    }
    if (text.length > MAX_AUTO_TRANSLATE_CHARS && !current) continue;
    const changed = !current || current.sourceHash !== hashSource(text);
    if (current?.source === "manual" && !force) {
      if (changed) plan.staleManual.push(field);
      continue;
    }
    if (force || changed) plan.toTranslate.push(field);
  }
  return plan;
}

/**
 * Returns the entity as it should be shown in `locale`: the original when the entity was
 * written in that language, otherwise each translated field replaces the original
 * (fields without a translation fall back to the original text).
 */
export function localizeEntity<T extends object>(
  entity: T,
  sourceLocale: ContentLocale,
  locale: ContentLocale,
  records: readonly TranslationRecord[],
): T {
  if (locale === sourceLocale) return entity;
  const out = { ...entity } as Record<string, unknown>;
  for (const r of records) {
    if (r.locale === locale && r.value.trim() !== "" && r.field in out) out[r.field] = r.value;
  }
  return out as T;
}

/** What the edit form shows for each translated field. */
export interface TranslationView {
  value: string;
  source: "auto" | "manual";
  stale: boolean;
}

export function translationViews(
  sourceFields: Record<string, string | null | undefined>,
  records: readonly TranslationRecord[],
  targetLocale: ContentLocale,
): Record<string, TranslationView> {
  const out: Record<string, TranslationView> = {};
  for (const [field, raw] of Object.entries(sourceFields)) {
    const r = records.find((x) => x.field === field && x.locale === targetLocale);
    if (!r) continue;
    out[field] = { value: r.value, source: r.source, stale: r.sourceHash !== hashSource((raw ?? "").trim()) };
  }
  return out;
}

/**
 * Hand edits submitted with a form: inputs `tr.<field>` plus hidden `tr_orig.<field>` (the value
 * shown when the form opened). Only fields the user actually changed count as manual edits.
 */
export function extractManualEdits(raw: Record<string, unknown>, fields: readonly string[]): Record<string, string> {
  const edits: Record<string, string> = {};
  for (const field of fields) {
    const next = raw[`tr.${field}`];
    const before = raw[`tr_orig.${field}`];
    if (typeof next === "string" && next.trim() !== (typeof before === "string" ? before.trim() : "")) edits[field] = next.trim();
  }
  return edits;
}

// ───────────────────────────── Ports ─────────────────────────────

export interface TranslationRepository {
  list(entityType: TranslatableEntity, entityIds: readonly string[], locale?: ContentLocale): Promise<TranslationRecord[]>;
  upsert(records: readonly TranslationRecord[]): Promise<void>;
  remove(entityType: TranslatableEntity, entityId: string, fields?: readonly string[]): Promise<void>;
  setPublic(entityType: TranslatableEntity, entityId: string, isPublic: boolean): Promise<void>;
}

/** Translates a batch of named texts in one call. Keys in the result match the input keys. */
export interface Translator {
  translate(input: {
    texts: Record<string, string>;
    from: ContentLocale;
    to: ContentLocale;
    htmlKeys: readonly string[];
  }): Promise<Record<string, string>>;
}
