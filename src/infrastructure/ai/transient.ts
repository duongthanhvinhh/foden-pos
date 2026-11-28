/** Overload / rate-limit / transient server errors worth retrying (the free tier sees these often). */
export function isTransientGeminiError(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === "number") return status === 429 || status === 500 || status === 503;
  const message = error instanceof Error ? error.message : String(error);
  return /"code":\s*(429|500|503)|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand/i.test(message);
}

/** The requested model does not exist or is retired for this key (404) - try another model instead. */
export function isModelUnavailableError(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 404) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /"code":\s*404|NOT_FOUND|no longer available|is not found/i.test(message);
}
