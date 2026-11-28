"use client";

import { useCallback, useEffect, useRef } from "react";

const FLASH_KEY = "pos:flash";

/**
 * Safety net for router updates that never commit.
 *
 * In production builds we observed that, intermittently, the router update triggered by a
 * successful Server Action (revalidatePath) or router.refresh() stays suspended forever: the
 * data is saved and the server returns the fresh tree, but React never commits it.
 *
 * Usage: call `arm()` right after a mutation succeeds, inside the transition whose `pending`
 * flag is passed in. If the transition commits, `pending` turns false and the timer is cleared.
 * If it is still pending after `timeoutMs`, the page reloads (showing `flash` afterwards),
 * which always renders the fresh server state. Pass `href` when the transition was a
 * navigation: the browser then loads that URL instead of reloading the current one.
 */
export function useCommitWatchdog(pending: boolean, timeoutMs = 2000) {
  const timer = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => {
    if (!pending) clear();
  }, [pending, clear]);

  useEffect(() => clear, [clear]);

  return useCallback(
    (flash?: string, href?: string) => {
      clear();
      timer.current = window.setTimeout(() => {
        try {
          if (flash) window.sessionStorage.setItem(FLASH_KEY, flash);
        } catch {
          // storage unavailable (private mode): reload without the message
        }
        if (href) window.location.assign(href);
        else window.location.reload();
      }, timeoutMs);
    },
    [clear, timeoutMs],
  );
}

/** Returns and clears the message stored before a watchdog reload. */
export function consumeFlash(): string | null {
  try {
    const message = window.sessionStorage.getItem(FLASH_KEY);
    if (message) window.sessionStorage.removeItem(FLASH_KEY);
    return message;
  } catch {
    return null;
  }
}
