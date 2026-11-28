const statusOf = (error: unknown) => (error as { status?: unknown } | null)?.status;
const messageOf = (error: unknown) => (error instanceof Error ? `${error.name} ${error.message}` : String(error));

/** Overload / rate-limit / transient server errors worth retrying (the free tier sees these often). */
export function isTransientGeminiError(error: unknown): boolean {
  const status = statusOf(error);
  if (typeof status === "number") return status === 429 || status === 500 || status === 503;
  return /"code":\s*(429|500|503)|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand/i.test(messageOf(error));
}

/**
 * The model is too slow to answer in time: Google's 504 DEADLINE_EXCEEDED or our own request timeout.
 * Retrying the same model just burns the time budget, so callers switch to the fallback model instead.
 */
export function isSlowModelError(error: unknown): boolean {
  if (statusOf(error) === 504) return true;
  return /"code":\s*504|DEADLINE_EXCEEDED|AbortError|TimeoutError|timed? ?out|aborted/i.test(messageOf(error));
}

/** The requested model does not exist or is retired for this key (404) - try another model instead. */
export function isModelUnavailableError(error: unknown): boolean {
  if (statusOf(error) === 404) return true;
  return /"code":\s*404|NOT_FOUND|no longer available|is not found/i.test(messageOf(error));
}
