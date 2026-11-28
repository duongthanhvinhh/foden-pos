import { z } from "zod";

/**
 * FormData coercion helpers. HTML forms only send strings, so empty strings
 * become `undefined`/`null` and checkboxes arrive as "on".
 */
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const fd = {
  text: (max = 500) => z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().min(1).max(max)),
  optionalText: (max = 5000) =>
    z.preprocess(
      (v) => {
        const value = emptyToUndefined(v);
        return typeof value === "string" ? value.trim() : (value ?? null);
      },
      z.string().max(max).nullable(),
    ),
  /** Empty string allowed and kept as "" (for NOT NULL text columns with default ''). */
  textOrEmpty: (max = 5000) =>
    z.preprocess((v) => (typeof v === "string" ? v.trim() : (v ?? "")), z.string().max(max)),
  int: (min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER) =>
    z.preprocess(emptyToUndefined, z.coerce.number().int().min(min).max(max)),
  optionalInt: (min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER) =>
    z.preprocess((v) => emptyToUndefined(v) ?? null, z.coerce.number().int().min(min).max(max).nullable()),
  optionalNumber: (min = -Infinity, max = Infinity) =>
    z.preprocess((v) => emptyToUndefined(v) ?? null, z.coerce.number().min(min).max(max).nullable()),
  checkbox: () => z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  date: () => z.preprocess(emptyToUndefined, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")),
  optionalDate: () =>
    z.preprocess((v) => emptyToUndefined(v) ?? null, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  dateTime: () =>
    z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date/time")
        .transform((v) => new Date(v).toISOString()),
    ),
  url: () => z.preprocess((v) => emptyToUndefined(v) ?? null, z.string().url().max(500).nullable()),
  uuid: () => z.string().uuid(),
  optionalUuid: () => z.preprocess((v) => emptyToUndefined(v) ?? null, z.string().uuid().nullable()),
  /** "a, b ,c" → ["a","b","c"] (deduplicated, lower-cased). */
  tags: () =>
    z.preprocess(
      (v) =>
        typeof v === "string"
          ? [...new Set(v.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))]
          : (v ?? []),
      z.array(z.string().max(40)).max(20),
    ),
  json: <T extends z.ZodTypeAny>(schema: T) =>
    z.preprocess((v) => {
      if (typeof v !== "string" || v === "") return v;
      try {
        return JSON.parse(v);
      } catch {
        return v;
      }
    }, schema),
};

/** Converts FormData to a plain object; repeated keys become arrays. */
export function formDataToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    const existing = result[key];
    if (existing === undefined) result[key] = value;
    else result[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
  }
  return result;
}

export function zodFieldErrors(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
