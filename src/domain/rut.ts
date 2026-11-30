/** Chilean RUT/RUN helpers (check digit by modulo 11). */

/**
 * Normalizes to `NNNNNNNN-D` (no dots or spaces, uppercase K, hyphen added if missing).
 * Returns `null` when the input is malformed.
 */
export function normalizeRut(input: string): string | null {
  const compact = input.replace(/[.\s]/g, '').toUpperCase();
  if (compact.length < 2) return null;
  let body: string;
  let dv: string;
  if (compact.includes('-')) {
    const parts = compact.split('-');
    if (parts.length !== 2) return null;
    [body, dv] = parts as [string, string];
  } else {
    body = compact.slice(0, -1);
    dv = compact.slice(-1);
  }
  if (!/^\d{1,8}$/.test(body) || !/^[0-9K]$/.test(dv)) return null;
  return `${body}-${dv}`;
}

function checkDigit(body: string): string {
  let sum = 0;
  let factor = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const dv = 11 - (sum % 11);
  if (dv === 11) return '0';
  if (dv === 10) return 'K';
  return String(dv);
}

export function isValidRut(input: string): boolean {
  const n = normalizeRut(input);
  if (!n) return false;
  const [body, dv] = n.split('-') as [string, string];
  return checkDigit(body) === dv;
}

/** `'15236327-3'` → `'15.236.327-3'` (for display). */
export function formatRut(normalized: string): string {
  const n = normalizeRut(normalized);
  if (!n) return normalized;
  const [body, dv] = n.split('-') as [string, string];
  return `${body.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${dv}`;
}
