import { describe, expect, it } from "vitest";
import {
  extractManualEdits,
  hashSource,
  localizeEntity,
  MAX_AUTO_TRANSLATE_CHARS,
  otherLocale,
  planTranslations,
  translationViews,
  type TranslationRecord,
} from "./translation";

const rec = (o: Partial<TranslationRecord>): TranslationRecord => ({
  entityType: "interest_area",
  entityId: "e1",
  field: "title",
  locale: "vi",
  sourceLocale: "en",
  value: "Tiêu đề",
  source: "auto",
  sourceHash: hashSource("Title"),
  isPublic: true,
  ...o,
});

describe("hashSource", () => {
  it("is deterministic and sensitive to changes", () => {
    expect(hashSource("Hello")).toBe(hashSource("Hello"));
    expect(hashSource("Hello")).not.toBe(hashSource("Hello!"));
    expect(hashSource("")).toMatch(/^[0-9a-f]{8}$/);
  });
  it("otherLocale flips", () => {
    expect(otherLocale("en")).toBe("vi");
    expect(otherLocale("vi")).toBe("en");
  });
});

describe("planTranslations", () => {
  it("translates fields that have no translation yet", () => {
    const p = planTranslations({ sourceFields: { title: "Title", description: "Desc" }, existing: [], targetLocale: "vi" });
    expect(p.toTranslate.sort()).toEqual(["description", "title"]);
  });
  it("skips up-to-date auto translations and re-translates changed ones", () => {
    const p = planTranslations({ sourceFields: { title: "Title", description: "New desc" }, existing: [rec({}), rec({ field: "description", sourceHash: hashSource("Old desc") })], targetLocale: "vi" });
    expect(p.toTranslate).toEqual(["description"]);
  });
  it("never overwrites manual translations, but flags them when the source changed", () => {
    const p = planTranslations({ sourceFields: { title: "Changed title" }, existing: [rec({ source: "manual" })], targetLocale: "vi" });
    expect(p.toTranslate).toEqual([]);
    expect(p.staleManual).toEqual(["title"]);
  });
  it("force re-translates manual ones too", () => {
    const p = planTranslations({ sourceFields: { title: "Title" }, existing: [rec({ source: "manual" })], targetLocale: "vi", force: true });
    expect(p.toTranslate).toEqual(["title"]);
  });
  it("removes translations whose source became empty and ignores empty fields", () => {
    const p = planTranslations({ sourceFields: { title: "  ", description: null }, existing: [rec({})], targetLocale: "vi" });
    expect(p).toEqual({ toTranslate: [], toDelete: ["title"], staleManual: [] });
  });
  it("ignores translations into the other locale and skips oversized new fields", () => {
    const huge = "x".repeat(MAX_AUTO_TRANSLATE_CHARS + 1);
    const p = planTranslations({ sourceFields: { title: "Title", description: huge }, existing: [rec({ locale: "en" })], targetLocale: "vi" });
    expect(p.toTranslate).toEqual(["title"]);
  });
});

describe("localizeEntity", () => {
  const entity = { id: "e1", title: "Title", description: "Desc", icon: "*" };
  it("returns the original in its own language", () => {
    expect(localizeEntity(entity, "en", "en", [rec({})])).toBe(entity);
  });
  it("replaces translated fields and falls back for the rest", () => {
    expect(localizeEntity(entity, "en", "vi", [rec({})])).toEqual({ ...entity, title: "Tiêu đề" });
  });
  it("ignores empty translations and unknown fields", () => {
    expect(localizeEntity(entity, "en", "vi", [rec({ value: " " }), rec({ field: "nope" })])).toEqual(entity);
  });
});

describe("form helpers", () => {
  it("translationViews marks stale translations", () => {
    const v = translationViews({ title: "Title (edited)" }, [rec({ source: "manual" })], "vi");
    expect(v.title).toEqual({ value: "Tiêu đề", source: "manual", stale: true });
  });
  it("extractManualEdits only returns fields the user changed", () => {
    const raw = { "tr.title": "Tiêu đề mới", "tr_orig.title": "Tiêu đề", "tr.description": "Mô tả", "tr_orig.description": "Mô tả " };
    expect(extractManualEdits(raw, ["title", "description", "missing"])).toEqual({ title: "Tiêu đề mới" });
  });
});
