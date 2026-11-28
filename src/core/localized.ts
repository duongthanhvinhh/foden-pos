/**
 * Returns the locale-specific variant of a bilingual field (`title` / `titleVi`),
 * falling back to the default (English) value when the translation is empty.
 */
export function localized<T extends object>(entity: T, field: keyof T & string, locale: string): string {
  const record = entity as Record<string, unknown>;
  if (locale !== "en") {
    const suffix = locale.charAt(0).toUpperCase() + locale.slice(1);
    const translated = record[`${field}${suffix}`];
    if (typeof translated === "string" && translated.trim() !== "") return translated;
  }
  const value = record[field];
  return typeof value === "string" ? value : "";
}
