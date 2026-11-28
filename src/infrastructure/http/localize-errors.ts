import "server-only";
import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import type { AppError } from "@/core/errors";
import { issueMessage } from "./issue-message";

type Translate = Awaited<ReturnType<typeof getTranslations>>;

/**
 * Turns errors into messages in the visitor's language (the "errors" and "validation"
 * namespaces). Domain code stays language-free: it throws AppErrors carrying an i18n key, and
 * validation messages are either zod issue codes or keys such as "endAfterStart".
 */
export interface ErrorLocalizer {
  appError(error: AppError): string;
  unexpected(ref: string): string;
  validationSummary(): string;
  saved(): string;
  /** Field errors from zod, keyed by field path. */
  zodFieldErrors(error: z.ZodError): Record<string, string[]>;
  /** Field errors already collected as message keys (or plain text, kept as is). */
  fieldErrors(errors: Record<string, string[]>): Record<string, string[]>;
}

/** English fallbacks, used when translations cannot be loaded (e.g. outside a request). */
const fallback: ErrorLocalizer = {
  appError: (e) => e.publicMessage,
  unexpected: (ref) => `Unexpected error (ref ${ref}). Please try again.`,
  validationSummary: () => "Please check the highlighted fields.",
  saved: () => "Saved.",
  zodFieldErrors: (error) => group(error.issues.map((i) => [i.path.join(".") || "_form", i.message])),
  fieldErrors: (errors) => errors,
};

function group(entries: [string, string][]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [key, message] of entries) (out[key] ??= []).push(message);
  return out;
}

/**
 * Server-side: messages in `locale`, or in the locale of the current request (pages and Server
 * Actions). Never throws.
 */
export async function getErrorLocalizer(locale?: string): Promise<ErrorLocalizer> {
  const load = (namespace: string): Promise<Translate> => (locale ? getTranslations({ locale, namespace }) : getTranslations(namespace));
  let te: Translate, tv: Translate, tc: Translate;
  try {
    [te, tv, tc] = await Promise.all([load("errors"), load("validation"), load("common")]);
  } catch {
    return fallback;
  }
  return {
    appError: (e) => (te.has(e.text.key) ? te(e.text.key, e.text.values) : e.publicMessage),
    unexpected: (ref) => te("unexpected", { ref }),
    validationSummary: () => te("validation"),
    saved: () => tc("saved"),
    zodFieldErrors: (error) => group(error.issues.map((i) => [i.path.join(".") || "_form", issueMessage(i, tv)])),
    fieldErrors: (errors) =>
      Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, messages.map((m) => (tv.has(m) ? tv(m) : m))])),
  };
}
