import { describe, expect, it } from 'vitest';
import { ACTIVE_COUNT_PARAMS, buildPatientSearchParams } from './patientSearch';

describe('buildPatientSearchParams', () => {
  it('builds the default list query', () => {
    expect(buildPatientSearchParams({})).toEqual({
      _count: '20',
      _sort: 'family',
      _total: 'accurate',
      'active:not': 'false',
    });
  });
  it('drops active:not when showing archived', () => {
    expect(buildPatientSearchParams({ showArchived: true })).not.toHaveProperty('active:not');
  });
  it('adds a trimmed name term (prefix match; :contains is disabled on the server)', () => {
    const p = buildPatientSearchParams({ term: '  ana  ' });
    expect(p.name).toBe('ana');
    expect(p).not.toHaveProperty('name:contains');
  });

  it('ignores empty or whitespace terms', () => {
    for (const term of ['', '   ', undefined]) {
      const p = buildPatientSearchParams({ term });
      expect(p).not.toHaveProperty('name:contains');
      expect(p).not.toHaveProperty('name');
    }
  });
});

describe('ACTIVE_COUNT_PARAMS', () => {
  it('requests only the active count', () => {
    expect(ACTIVE_COUNT_PARAMS).toEqual({ 'active:not': 'false', _summary: 'count' });
  });
});
