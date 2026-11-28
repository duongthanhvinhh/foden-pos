import { describe, expect, it, vi } from "vitest";
import type { TranslationRecord, TranslationRepository, Translator } from "../domain/translation";
import { TranslationService } from "./translation.service";

class MemoryRepo implements TranslationRepository {
  rows: TranslationRecord[] = [];
  async list(type: string, ids: readonly string[], locale?: string) {
    return this.rows.filter((r) => r.entityType === type && ids.includes(r.entityId) && (!locale || r.locale === locale));
  }
  async upsert(records: readonly TranslationRecord[]) {
    for (const r of records) {
      this.rows = this.rows.filter((x) => !(x.entityType === r.entityType && x.entityId === r.entityId && x.field === r.field && x.locale === r.locale));
      this.rows.push({ ...r });
    }
  }
  async remove(type: string, id: string, fields?: readonly string[]) {
    this.rows = this.rows.filter((r) => !(r.entityType === type && r.entityId === id && (!fields || fields.includes(r.field))));
  }
  async setPublic(type: string, id: string, isPublic: boolean) {
    for (const r of this.rows) if (r.entityType === type && r.entityId === id) r.isPublic = isPublic;
  }
}

/** Fake translator: prefixes values so results are recognisable. */
const fakeTranslator = (): Translator & { calls: number } => {
  const t = {
    calls: 0,
    async translate({ texts, to }: { texts: Record<string, string>; to: string }) {
      t.calls += 1;
      return Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, `[${to}] ${v}`]));
    },
  };
  return t;
};

const sanitize = (html: string) => html.replace(/<script[\s\S]*?<\/script>/gi, "");

describe("TranslationService.sync", () => {
  it("translates new content in one batched call and stores it", async () => {
    const repo = new MemoryRepo();
    const tr = fakeTranslator();
    const svc = new TranslationService(repo, tr, sanitize);
    const res = await svc.sync([
      { entityType: "interest_area", entityId: "a", sourceLocale: "en", sourceFields: { title: "AI", description: "Exploring AI" }, isPublic: true },
      { entityType: "focus_area", entityId: "b", sourceLocale: "en", sourceFields: { title: "IELTS", description: "" }, isPublic: false },
    ]);
    expect(res).toEqual({ translated: 3, failed: false, skipped: false });
    expect(tr.calls).toBe(1);
    expect(repo.rows.find((r) => r.entityId === "a" && r.field === "title")).toMatchObject({ value: "[vi] AI", locale: "vi", source: "auto", isPublic: true });
  });

  it("does not call the model again when nothing changed", async () => {
    const repo = new MemoryRepo();
    const tr = fakeTranslator();
    const svc = new TranslationService(repo, tr, sanitize);
    const req = { entityType: "achievement" as const, entityId: "x", sourceLocale: "vi" as const, sourceFields: { title: "Giải nhất" }, isPublic: true };
    await svc.sync(req);
    await svc.sync(req);
    expect(tr.calls).toBe(1);
    expect(repo.rows[0]).toMatchObject({ locale: "en", value: "[en] Giải nhất" });
  });

  it("stores manual edits, keeps them when the source changes, and sanitises HTML", async () => {
    const repo = new MemoryRepo();
    const tr = fakeTranslator();
    const svc = new TranslationService(repo, tr, sanitize);
    await svc.sync({ entityType: "blog", entityId: "p", sourceLocale: "en", sourceFields: { title: "Hello", contentHtml: "<p>Hi</p>" }, isPublic: true, manualEdits: { contentHtml: "<p>Chào</p><script>x()</script>" } });
    expect(repo.rows.find((r) => r.field === "contentHtml")).toMatchObject({ value: "<p>Chào</p>", source: "manual" });
    await svc.sync({ entityType: "blog", entityId: "p", sourceLocale: "en", sourceFields: { title: "Hello", contentHtml: "<p>Hi there</p>" }, isPublic: true });
    expect(repo.rows.find((r) => r.field === "contentHtml")?.value).toBe("<p>Chào</p>");
  });

  it("removes old translations when the entity switches language", async () => {
    const repo = new MemoryRepo();
    const svc = new TranslationService(repo, fakeTranslator(), sanitize);
    await svc.sync({ entityType: "profile", entityId: "me", sourceLocale: "en", sourceFields: { bio: "Engineer" }, isPublic: true });
    await svc.sync({ entityType: "profile", entityId: "me", sourceLocale: "vi", sourceFields: { bio: "Kỹ sư" }, isPublic: true });
    expect(repo.rows).toHaveLength(1);
    expect(repo.rows[0]).toMatchObject({ locale: "en", sourceLocale: "vi", value: "[en] Kỹ sư" });
  });

  it("never throws: model failures are reported and the save can continue", async () => {
    const onError = vi.fn();
    const failing: Translator = { translate: async () => { throw new Error("quota exceeded"); } };
    const svc = new TranslationService(new MemoryRepo(), failing, sanitize, onError);
    const res = await svc.sync({ entityType: "focus_area", entityId: "f", sourceLocale: "en", sourceFields: { title: "Reading" }, isPublic: true });
    expect(res).toEqual({ translated: 0, failed: true, skipped: false });
    expect(onError).toHaveBeenCalledOnce();
  });

  it("is skipped without a translator but still records visibility and manual edits", async () => {
    const repo = new MemoryRepo();
    const svc = new TranslationService(repo, null, sanitize);
    const res = await svc.sync({ entityType: "focus_area", entityId: "f", sourceLocale: "en", sourceFields: { title: "Reading" }, isPublic: true, manualEdits: { title: "Đọc sách" } });
    expect(res.skipped).toBe(false); // nothing left to translate after the manual edit
    expect(repo.rows[0]).toMatchObject({ value: "Đọc sách", source: "manual" });
    const res2 = await svc.sync({ entityType: "interest_area", entityId: "i", sourceLocale: "en", sourceFields: { title: "AI" }, isPublic: true });
    expect(res2.skipped).toBe(true);
  });
});

describe("TranslationService.localize", () => {
  it("returns translated items for the other language and originals otherwise", async () => {
    const repo = new MemoryRepo();
    const svc = new TranslationService(repo, fakeTranslator(), sanitize);
    await svc.sync({ entityType: "timeline_event", entityId: "t1", sourceLocale: "en", sourceFields: { title: "Graduated" }, isPublic: true });
    const items = [{ id: "t1", title: "Graduated", contentLocale: "en" as const }, { id: "t2", title: "Vào đại học", contentLocale: "vi" as const }];
    const vi = await svc.localize("timeline_event", items, "vi", (i) => i.contentLocale);
    expect(vi.map((i) => i.title)).toEqual(["[vi] Graduated", "Vào đại học"]);
  });
});
