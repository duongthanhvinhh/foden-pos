import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/core/action-state";
import { isAppError, ValidationError } from "@/core/errors";
import { routeFilePath } from "@/core/routes";
import { formDataToObject } from "@/core/validation";
import { correlationId, createLogger } from "@/infrastructure/logger";
import { getErrorLocalizer } from "./localize-errors";

const log = createLogger("action");

/**
 * Paths are app paths without the locale segment (e.g. "/dashboard/goals").
 * They are revalidated for every locale via the dynamic [locale] segment.
 */
export function revalidateApp(paths: readonly string[]): void {
  for (const path of paths) revalidatePath(routeFilePath(path), "page");
}

/** Maps any thrown error to an ActionState with a message in the visitor's language. */
export async function toErrorState(error: unknown, name: string): Promise<ActionState<never>> {
  const l = await getErrorLocalizer();
  if (error instanceof ValidationError) {
    return { status: "error", message: l.appError(error), fieldErrors: l.fieldErrors(error.fieldErrors) };
  }
  if (isAppError(error)) {
    log.warn("handled action error", { action: name, code: error.code, message: error.message });
    return { status: "error", message: l.appError(error) };
  }
  const id = correlationId();
  log.error("unhandled action error", { action: name, correlationId: id, error });
  return { status: "error", message: l.unexpected(id) };
}

/** Field-level validation failure from a zod schema, localized. */
export async function validationErrorState(error: z.ZodError): Promise<ActionState<never>> {
  const l = await getErrorLocalizer();
  return { status: "error", message: l.validationSummary(), fieldErrors: l.zodFieldErrors(error) };
}

interface ActionOptions<TInput, TResult> {
  name: string;
  revalidate?: readonly string[] | ((input: TInput, result: TResult) => readonly string[]);
  successMessage?: string;
}

/**
 * Wraps a use case as a `useActionState`-compatible Server Action:
 * FormData → zod → handler → revalidate → ActionState.
 */
export function createFormAction<TSchema extends z.ZodTypeAny, TResult>(
  schema: TSchema,
  /** `raw` is the unvalidated form object, for extra fields outside the schema (e.g. `tr.*`). */
  handler: (input: z.output<TSchema>, raw: Record<string, unknown>) => Promise<TResult>,
  options: ActionOptions<z.output<TSchema>, TResult>,
) {
  return async (_prev: ActionState<TResult>, formData: FormData): Promise<ActionState<TResult>> => {
    const raw = formDataToObject(formData);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return validationErrorState(parsed.error);
    try {
      const result = await handler(parsed.data, raw);
      const paths = typeof options.revalidate === "function" ? options.revalidate(parsed.data, result) : options.revalidate;
      if (paths) revalidateApp(paths);
      return { status: "success", message: options.successMessage ?? (await getErrorLocalizer()).saved(), data: result };
    } catch (error) {
      return toErrorState(error, options.name);
    }
  };
}

/** For imperative calls (buttons, drag & drop) with typed arguments instead of FormData. */
export async function runAction<TResult>(
  name: string,
  fn: () => Promise<TResult>,
  options?: { revalidate?: readonly string[]; successMessage?: string },
): Promise<ActionState<TResult>> {
  try {
    const result = await fn();
    if (options?.revalidate) revalidateApp(options.revalidate);
    return { status: "success", message: options?.successMessage, data: result };
  } catch (error) {
    return toErrorState(error, name);
  }
}

export const idSchema = z.object({ id: z.string().uuid() });

export const optionalId = z.object({
  id: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().uuid().optional()),
});

/** Adds an optional `id` (hidden input) so one action handles create and update. */
export function withOptionalId<T extends z.ZodTypeAny>(schema: T) {
  return z.intersection(schema, optionalId);
}

export const uuidArg = z.string().uuid();
