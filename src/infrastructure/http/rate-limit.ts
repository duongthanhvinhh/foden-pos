import "server-only";
import { RateLimitedError } from "@/core/errors";

/**
 * Fixed-window, per-instance limiter. Good enough to protect the Gemini free tier
 * from accidental loops; swap for Upstash/Redis if traffic grows.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

export function assertRateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  current.count += 1;
  if (current.count > limit) throw new RateLimitedError();
}
