import { useEffect, useRef } from 'react';

/**
 * Calls `fn` every `intervalMs` while `active` is true. Never overlaps calls (a slow request skips
 * the next tick instead of stacking up) and always uses the latest `fn` without restarting the timer.
 */
export function usePollWhile(active: boolean, fn: () => Promise<unknown> | void, intervalMs: number) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!active) return;
    let inFlight = false;
    const id = setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        await fnRef.current();
      } finally {
        inFlight = false;
      }
    }, intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
}
