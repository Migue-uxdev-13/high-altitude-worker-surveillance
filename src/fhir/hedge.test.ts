import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hedge } from './hedge';

type Pending = {
  signal: AbortSignal;
  resolve: (v: string) => void;
  reject: (e: unknown) => void;
};

function controllable() {
  const attempts: Pending[] = [];
  const attempt = vi.fn(
    (signal: AbortSignal) =>
      new Promise<string>((resolve, reject) => {
        attempts.push({ signal, resolve, reject });
      }),
  );
  return { attempt, attempts };
}

describe('hedge', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('returns the first attempt when it answers before the delay (no second request)', async () => {
    const { attempt, attempts } = controllable();
    const p = hedge(attempt, 2000);
    attempts[0]!.resolve('a');
    await expect(p).resolves.toBe('a');
    await vi.advanceTimersByTimeAsync(5000);
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('starts a second attempt after the delay; the faster one wins and the loser is aborted', async () => {
    const { attempt, attempts } = controllable();
    const p = hedge(attempt, 2000);
    await vi.advanceTimersByTimeAsync(1999);
    expect(attempt).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempt).toHaveBeenCalledTimes(2);
    attempts[1]!.resolve('b');
    await expect(p).resolves.toBe('b');
    expect(attempts[0]!.signal.aborted).toBe(true);
    expect(attempts[1]!.signal.aborted).toBe(false);
  });

  it('keeps the original when it answers after the hedge started', async () => {
    const { attempt, attempts } = controllable();
    const p = hedge(attempt, 2000);
    await vi.advanceTimersByTimeAsync(2000);
    attempts[0]!.resolve('a');
    await expect(p).resolves.toBe('a');
    expect(attempts[0]!.signal.aborted).toBe(false);
    expect(attempts[1]!.signal.aborted).toBe(true);
  });

  it('fails fast when the first attempt fails before the delay', async () => {
    const { attempt, attempts } = controllable();
    const p = hedge(attempt, 2000);
    attempts[0]!.reject(new Error('404'));
    await expect(p).rejects.toThrow('404');
    await vi.advanceTimersByTimeAsync(5000);
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('waits for the other attempt when one fails while both are in flight', async () => {
    const { attempt, attempts } = controllable();
    const p = hedge(attempt, 2000);
    await vi.advanceTimersByTimeAsync(2000);
    attempts[0]!.reject(new Error('stalled then failed'));
    attempts[1]!.resolve('b');
    await expect(p).resolves.toBe('b');
  });

  it('rejects with the first error when both attempts fail', async () => {
    const { attempt, attempts } = controllable();
    const p = hedge(attempt, 2000);
    await vi.advanceTimersByTimeAsync(2000);
    attempts[1]!.reject(new Error('second'));
    attempts[0]!.reject(new Error('first'));
    await expect(p).rejects.toThrow('second');
  });

  it('aborts every attempt and rejects when the caller aborts', async () => {
    const { attempt, attempts } = controllable();
    const outer = new AbortController();
    const p = hedge(attempt, 2000, outer.signal);
    await vi.advanceTimersByTimeAsync(2000);
    outer.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(attempts.every((a) => a.signal.aborted)).toBe(true);
  });

  it('rejects immediately when the caller signal is already aborted', async () => {
    const { attempt } = controllable();
    const outer = new AbortController();
    outer.abort();
    await expect(hedge(attempt, 2000, outer.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(attempt).not.toHaveBeenCalled();
  });
});
