import { describe, expect, it } from 'vitest';
import { formatRut, isValidRut, normalizeRut } from './rut';

describe('normalizeRut', () => {
  it('strips dots and keeps hyphen', () => {
    expect(normalizeRut('15.236.327-3')).toBe('15236327-3');
  });
  it('adds a missing hyphen', () => {
    expect(normalizeRut('152363273')).toBe('15236327-3');
  });
  it('uppercases k and trims spaces', () => {
    expect(normalizeRut(' 6.024.527-k ')).toBe('6024527-K');
  });
  it('returns null for empty or malformed input', () => {
    for (const bad of ['', ' ', '-', 'abc', '12a45678-9', '1-2-3', '123456789-0', '15236327-X']) {
      expect(normalizeRut(bad)).toBeNull();
    }
  });
});

describe('isValidRut', () => {
  it('accepts valid check digits', () => {
    expect(isValidRut('15.236.327-3')).toBe(true);
    expect(isValidRut('15236327-3')).toBe(true);
    expect(isValidRut('76.086.428-5')).toBe(true);
  });
  it('rejects wrong check digit', () => {
    expect(isValidRut('15236327-K')).toBe(false);
    expect(isValidRut('15236327-4')).toBe(false);
  });
  it('handles check digit K', () => {
    expect(isValidRut('10000013-k')).toBe(true);
    expect(isValidRut('10000013-K')).toBe(true);
    expect(isValidRut('10000013-0')).toBe(false);
  });
  it('rejects empty and letters', () => {
    expect(isValidRut('')).toBe(false);
    expect(isValidRut('abcdefgh-i')).toBe(false);
  });
});

describe('formatRut', () => {
  it('adds thousands dots', () => {
    expect(formatRut('15236327-3')).toBe('15.236.327-3');
    expect(formatRut('1-9')).toBe('1-9');
    expect(formatRut('10000013-K')).toBe('10.000.013-K');
  });
});
