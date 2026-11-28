import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAppError, type ErrorCode } from "@/core/errors";
import { correlationId, createLogger } from "@/infrastructure/logger";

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
export function errorResponse(error: unknown, route: string): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Invalid request", issues: error.issues.map((i) => i.message) }, { status: 400 });
  }
  if (isAppError(error)) {
    if (statusByCode[error.code] >= 500) log.error("route failed", { route, code: error.code, error });
    return NextResponse.json({ error: error.publicMessage, code: error.code }, { status: statusByCode[error.code] });
  }
  const id = correlationId();
  log.error("unhandled route error", { route, correlationId: id, error });
  return NextResponse.json({ error: `Unexpected error (ref ${id})` }, { status: 500 });
}
