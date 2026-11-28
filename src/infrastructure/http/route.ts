import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAppError, type ErrorCode } from "@/core/errors";
import { correlationId, createLogger } from "@/infrastructure/logger";
import { getErrorLocalizer } from "./localize-errors";

const log = createLogger("route");

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION: 400,
  NOT_FOUND: 404,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INFRASTRUCTURE: 500,
  EXTERNAL_SERVICE: 503,
};

/** Maps any thrown error to a JSON response with a safe message. */
/**
 * API routes run outside the locale-prefixed pages, so the language is taken from the page that
 * made the request (Referer "/vi/..."), then the next-intl locale cookie.
 */
export function requestLocale(request: Request): string {
  const referer = request.headers.get("referer");
  const path = referer ? new URL(referer).pathname : "";
  if (/^\/vi(\/|$)/.test(path)) return "vi";
  if (referer) return "en";
  return /(?:^|;\s*)NEXT_LOCALE=vi\b/.test(request.headers.get("cookie") ?? "") ? "vi" : "en";
}

export async function errorResponse(error: unknown, route: string, request?: Request): Promise<NextResponse> {
  const l = await getErrorLocalizer(request ? requestLocale(request) : undefined);
  if (error instanceof ZodError) {
    return NextResponse.json({ error: l.validationSummary(), issues: Object.values(l.zodFieldErrors(error)).flat() }, { status: 400 });
  }
  if (isAppError(error)) {
    if (statusByCode[error.code] >= 500) log.error("route failed", { route, code: error.code, error });
    return NextResponse.json({ error: l.appError(error), code: error.code }, { status: statusByCode[error.code] });
  }
  const id = correlationId();
  log.error("unhandled route error", { route, correlationId: id, error });
  return NextResponse.json({ error: l.unexpected(id) }, { status: 500 });
}
