/**
 * Hedged requests: if the first attempt has not settled after `delayMs`, a second identical attempt
 * starts; the first one to succeed wins and the other is aborted. The challenge server stalls about
 * 7% of requests for 10–24 s at random, while concurrent requests answer in ~0.14 s (see
 * docs/HANDOFF.md §3). Only for idempotent reads.
 */

/** Hedge delay for reads that normally answer in well under a second (patient list, a patient). */
export const FAST_READ_HEDGE_MS = 2000;

function abortError(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('Aborted', 'AbortError');
}

export function hedge<T>(
  attempt: (signal: AbortSignal) => Promise<T>,
  delayMs: number,
  outer?: AbortSignal | null,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (outer?.aborted) {
      reject(abortError(outer));
      return;
    }
    const controllers: AbortController[] = [];
    let settled = false;
    let failures = 0;
    let firstError: unknown;

    // Abort every attempt except the winner: the winner's response body is still to be read.
    const finish = (winner: AbortController | null, settle: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      outer?.removeEventListener('abort', onOuterAbort);
      for (const c of controllers) if (c !== winner) c.abort();
      settle();
    };

    function onOuterAbort() {
      finish(null, () => reject(abortError(outer as AbortSignal)));
    }

    const launch = () => {
      const controller = new AbortController();
      controllers.push(controller);
      attempt(controller.signal).then(
        (value) => finish(controller, () => resolve(value)),
        (error: unknown) => {
          if (settled) return;
          failures += 1;
          if (failures === 1) firstError = error;
          // Fail only when no attempt is left in flight (a failure before the delay fails fast).
          if (failures === controllers.length) finish(null, () => reject(firstError));
        },
      );
    };

    outer?.addEventListener('abort', onOuterAbort, { once: true });
    launch();
    // Declared last; `finish` only runs asynchronously, after this line.
    const timer = setTimeout(() => {
      if (!settled) launch();
    }, delayMs);
  });
}
