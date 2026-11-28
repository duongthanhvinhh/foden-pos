import type { z } from "zod";

/** The subset of a next-intl translator ("validation" namespace) needed here. */
export interface MessageLookup {
  (key: string, values?: Record<string, string | number>): string;
  has(key: string): boolean;
}

/** One zod issue as a translated message; custom messages are looked up as keys. */
export function issueMessage(issue: z.ZodIssue, tv: MessageLookup): string {
  const known = (key: string, values?: Record<string, string | number>) => (tv.has(key) ? tv(key, values) : null);
  switch (issue.code) {
    case "invalid_type":
      return issue.received === "undefined" || issue.received === "null" ? tv("required") : tv("invalid");
    case "too_small": {
      const min = Number(issue.minimum);
      if (issue.type === "string") return min <= 1 ? tv("required") : tv("minChars", { min });
      if (issue.type === "array") return tv("minItems", { min });
      return tv("minValue", { min });
    }
    case "too_big": {
      const max = Number(issue.maximum);
      if (issue.type === "string") return tv("maxChars", { max });
      if (issue.type === "array") return tv("maxItems", { max });
      return tv("maxValue", { max });
    }
    case "invalid_string":
      if (issue.validation === "email") return tv("invalidEmail");
      if (issue.validation === "url") return tv("invalidUrl");
      return tv("invalid");
    case "invalid_enum_value":
    case "invalid_union":
    case "invalid_literal":
      return tv("invalidOption");
    case "invalid_date":
      return tv("invalidDateTime");
    case "not_finite":
      return tv("invalidNumber");
    case "custom":
    default:
      return known(issue.message) ?? tv("invalid");
  }
}
