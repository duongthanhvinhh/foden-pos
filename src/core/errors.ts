export type ErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INFRASTRUCTURE"
  | "EXTERNAL_SERVICE";

/**
 * What the user is told, as a key in the "errors" message namespace (plus values). The
 * presentation layer translates it into the visitor's language; `publicMessage` is the English
 * fallback (logs, API clients, translation unavailable).
 */
export interface ErrorText {
  key: string;
  values?: Record<string, string | number>;
}

const defaultKeys: Record<ErrorCode, string> = {
  VALIDATION: "validation",
  NOT_FOUND: "notFound",
  UNAUTHORIZED: "unauthorized",
  FORBIDDEN: "forbidden",
  CONFLICT: "conflict",
  RATE_LIMITED: "rateLimited",
  INFRASTRUCTURE: "infrastructure",
  EXTERNAL_SERVICE: "external",
};

/** Base class for all expected (handled) application errors. */
export abstract class AppError extends Error {
  abstract readonly code: ErrorCode;
  /** Message that is safe to show to end users. */
  readonly publicMessage: string;
  private readonly textOverride?: ErrorText;

  constructor(message: string, options?: { cause?: unknown; publicMessage?: string; text?: ErrorText }) {
    super(message, { cause: options?.cause });
    this.name = new.target.name;
    this.publicMessage = options?.publicMessage ?? message;
    this.textOverride = options?.text;
  }

  /** The user-facing message as an i18n key; defaults to a generic message for the error code. */
  get text(): ErrorText {
    return this.textOverride ?? { key: defaultKeys[this.code] };
  }
}

export class ValidationError extends AppError {
  readonly code = "VALIDATION" as const;
  constructor(
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
    text?: ErrorText,
  ) {
    super(message, { text });
  }
}

export class NotFoundError extends AppError {
  readonly code = "NOT_FOUND" as const;
  constructor(entity: string, id?: string) {
    super(`${entity}${id ? ` (${id})` : ""} was not found`, { publicMessage: `${entity} was not found.` });
  }
}

export class UnauthorizedError extends AppError {
  readonly code = "UNAUTHORIZED" as const;
  constructor(message = "Authentication required") {
    super(message, { publicMessage: "Please sign in to continue." });
  }
}

export class ForbiddenError extends AppError {
  readonly code = "FORBIDDEN" as const;
  constructor(message = "Access denied", text?: ErrorText) {
    super(message, { publicMessage: "You do not have access to this resource.", text });
  }
}

export class ConflictError extends AppError {
  readonly code = "CONFLICT" as const;
}

export class RateLimitedError extends AppError {
  readonly code = "RATE_LIMITED" as const;
  constructor(message = "Too many requests") {
    super(message, { publicMessage: "Too many requests. Please try again shortly." });
  }
}

export class InfrastructureError extends AppError {
  readonly code = "INFRASTRUCTURE" as const;
  constructor(message: string, cause?: unknown) {
    super(message, { cause, publicMessage: "Something went wrong while saving your data." });
  }
}

export class ExternalServiceError extends AppError {
  readonly code = "EXTERNAL_SERVICE" as const;
  constructor(service: string, cause?: unknown, text?: ErrorText) {
    super(`${service} request failed`, { cause, publicMessage: `${service} is temporarily unavailable.`, text: text ?? { key: "external", values: { service } } });
  }
}

export const isAppError = (error: unknown): error is AppError => error instanceof AppError;
