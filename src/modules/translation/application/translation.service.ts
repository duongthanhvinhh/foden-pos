import {
  hashSource,
  htmlFields,
  localizeEntity,
  otherLocale,
  planTranslations,
  translationViews,
  type ContentLocale,
  type TranslatableEntity,
  type TranslationRecord,
  type TranslationRepository,
  type TranslationView,
  type Translator,
} from "../domain/translation";

export interface SyncRequest {
  entityType: TranslatableEntity;
  entityId: string;
  sourceLocale: ContentLocale;
  sourceFields: Record<string, string | null | undefined>;
  isPublic: boolean;
  /** Translations the owner edited by hand in the form. */
  manualEdits?: Record<string, string>;
  /** Re-translate everything, overwriting manual edits. */
  force?: boolean;
}

export interface SyncResult {
  translated: number;
  failed: boolean;
  /** No translator configured (GEMINI_API_KEY missing). */
  skipped: boolean;
}

/** Max short texts per model call (free-tier friendly: few, larger requests). */
const BATCH_SIZE = 40;

interface PendingText {
  key: string;
  request: SyncRequest;
  field: string;
  text: string;
}

export class TranslationService {
  constructor(
    private readonly repo: TranslationRepository,
    private readonly translator: Translator | null,
    private readonly sanitizeHtml: (html: string) => string,
    private readonly onError: (error: unknown) => void = () => {},
  ) {}

  get enabled(): boolean {
    return this.translator !== null;
  }

  /** Brings the stored translations of one or many entities up to date. Never throws. */
  async sync(requests: SyncRequest | readonly SyncRequest[]): Promise<SyncResult> {
    const list = Array.isArray(requests) ? requests : [requests as SyncRequest];
    const pending: PendingText[] = [];
    try {
      for (const [i, req] of list.entries()) pending.push(...(await this.prepare(req, i)));
    } catch (error) {
      this.onError(error);
      return { translated: 0, failed: true, skipped: false };
    }
    // Nothing to translate is not "skipped": skipped means work was needed but no translator exists.
    if (pending.length === 0) return { translated: 0, failed: false, skipped: false };
    if (!this.translator) return { translated: 0, failed: false, skipped: true };

    let translated = 0;
    let failed = false;
    for (const batch of this.batches(pending)) {
      try {
        translated += await this.translateBatch(batch);
      } catch (error) {
        failed = true;
        this.onError(error);
      }
    }
    return { translated, failed, skipped: false };
  }

  /** Stores manual edits, removes obsolete rows, refreshes visibility; returns texts to translate. */
  private async prepare(req: SyncRequest, index: number): Promise<PendingText[]> {
    const target = otherLocale(req.sourceLocale);
    let existing = await this.repo.list(req.entityType, [req.entityId]);

    // The entity is now written in the other language: old translations point the wrong way.
    if (existing.some((r) => r.locale !== target)) {
      await this.repo.remove(req.entityType, req.entityId);
      existing = [];
    }

    const manual = Object.entries(req.manualEdits ?? {})
      .filter(([field]) => field in req.sourceFields)
      .map(([field, value]): TranslationRecord => ({
        entityType: req.entityType,
        entityId: req.entityId,
        field,
        locale: target,
        sourceLocale: req.sourceLocale,
        value: htmlFields.has(field) ? this.sanitizeHtml(value) : value,
        source: "manual",
        sourceHash: hashSource((req.sourceFields[field] ?? "").trim()),
        isPublic: req.isPublic,
      }));
    if (manual.length) {
      await this.repo.upsert(manual);
      existing = [...existing.filter((r) => !manual.some((m) => m.field === r.field)), ...manual];
    }

    const plan = planTranslations({
      sourceFields: req.sourceFields,
      existing,
      targetLocale: target,
      force: req.force && manual.length === 0 ? true : false,
    });
    if (plan.toDelete.length) await this.repo.remove(req.entityType, req.entityId, plan.toDelete);
    await this.repo.setPublic(req.entityType, req.entityId, req.isPublic);

    return plan.toTranslate.map((field) => ({
      key: `k${index}_${field}`,
      request: req,
      field,
      text: (req.sourceFields[field] ?? "").trim(),
    }));
  }

  /** Short texts are grouped; each HTML document is sent on its own. Grouped per language pair. */
  private batches(pending: readonly PendingText[]): PendingText[][] {
    const out: PendingText[][] = [];
    const pairs = new Map<string, PendingText[]>();
    for (const p of pending) {
      if (htmlFields.has(p.field)) {
        out.push([p]);
        continue;
      }
      const pair = p.request.sourceLocale;
      pairs.set(pair, [...(pairs.get(pair) ?? []), p]);
    }
    for (const group of pairs.values()) for (let i = 0; i < group.length; i += BATCH_SIZE) out.push(group.slice(i, i + BATCH_SIZE));
    return out;
  }

  private async translateBatch(batch: readonly PendingText[]): Promise<number> {
    const from = batch[0]!.request.sourceLocale;
    const result = await this.translator!.translate({
      texts: Object.fromEntries(batch.map((p) => [p.key, p.text])),
      from,
      to: otherLocale(from),
      htmlKeys: batch.filter((p) => htmlFields.has(p.field)).map((p) => p.key),
    });
    const records: TranslationRecord[] = [];
    for (const p of batch) {
      const value = result[p.key]?.trim();
      if (!value) continue;
      records.push({
        entityType: p.request.entityType,
        entityId: p.request.entityId,
        field: p.field,
        locale: otherLocale(from),
        sourceLocale: from,
        value: htmlFields.has(p.field) ? this.sanitizeHtml(value) : value,
        source: "auto",
        sourceHash: hashSource(p.text),
        isPublic: p.request.isPublic,
      });
    }
    if (records.length) await this.repo.upsert(records);
    return records.length;
  }

  // ───────────────────────────── Reading ─────────────────────────────

  /** Localizes a list of entities for display. Missing translations fall back to the original. */
  async localize<T extends { id: string }>(
    entityType: TranslatableEntity,
    items: readonly T[],
    locale: ContentLocale,
    sourceLocaleOf: (item: T) => ContentLocale,
  ): Promise<T[]> {
    const needed = items.filter((i) => sourceLocaleOf(i) !== locale);
    if (needed.length === 0) return [...items];
    const records = await this.repo.list(entityType, needed.map((i) => i.id), locale);
    return items.map((item) => localizeEntity(item, sourceLocaleOf(item), locale, records.filter((r) => r.entityId === item.id)));
  }

  /** One entity for display, plus whether what the reader sees is a (machine) translation. */
  async localizeOne<T extends { id: string }>(
    entityType: TranslatableEntity,
    item: T,
    locale: ContentLocale,
    sourceLocale: ContentLocale,
  ): Promise<{ item: T; translated: boolean; machineTranslated: boolean }> {
    if (locale === sourceLocale) return { item, translated: false, machineTranslated: false };
    const records = (await this.repo.list(entityType, [item.id], locale)).filter((r) => r.value.trim() !== "");
    return {
      item: localizeEntity(item, sourceLocale, locale, records),
      translated: records.length > 0,
      machineTranslated: records.some((r) => r.source === "auto"),
    };
  }

  /** Translation state per entity for edit forms: { [entityId]: { [field]: view } }. */
  async views<T extends { id: string }>(
    entityType: TranslatableEntity,
    items: readonly T[],
    fields: readonly string[],
    sourceLocaleOf: (item: T) => ContentLocale,
  ): Promise<Record<string, Record<string, TranslationView>>> {
    if (items.length === 0) return {};
    const records = await this.repo.list(entityType, items.map((i) => i.id));
    return Object.fromEntries(
      items.map((item) => {
        const source = Object.fromEntries(fields.map((f) => [f, (item as Record<string, unknown>)[f] as string | null]));
        return [item.id, translationViews(source, records.filter((r) => r.entityId === item.id), otherLocale(sourceLocaleOf(item)))];
      }),
    );
  }
}
