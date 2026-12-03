import { describe, expect, it } from 'vitest';
import {
  ACTIVE_COUNT_PARAMS,
  buildPatientCountParams,
  buildPatientFilterParams,
  pageOffsets,
} from './patientSearch';

describe('buildPatientFilterParams', () => {
  it('hides archived patients by default', () => {
    expect(buildPatientFilterParams({})).toEqual({ 'active:not': 'false' });
  });
  it('drops active:not when showing archived', () => {
    expect(buildPatientFilterParams({ showArchived: true })).toEqual({});
  });
  it('adds a trimmed name term (prefix match; :contains is disabled on the server)', () => {
    const p = buildPatientFilterParams({ term: '  ana  ' });
    expect(p.name).toBe('ana');
    expect(p).not.toHaveProperty('name:contains');
  });
  it('searches the RUN identifier when the term reads as a RUT', () => {
    const p = buildPatientFilterParams({ term: '12.345.678-5' });
    expect(p.identifier).toBe('http://regcivil.cl/Validacion/RUN|12345678-5');
    expect(p).not.toHaveProperty('name');
  });
  it('adds gender, birth date bounds and the id constraint as one comma-separated parameter', () => {
    expect(
      buildPatientFilterParams({
        gender: 'female',
        birthDate: ['le1986-12-02', 'gt1960-12-02'],
        ids: { mode: 'in', values: ['a', 'b'] },
      }),
    ).toEqual({
      'active:not': 'false',
      gender: 'female',
      birthdate: ['le1986-12-02', 'gt1960-12-02'],
      _id: 'a,b',
    });
    expect(buildPatientFilterParams({ ids: { mode: 'not-in', values: ['a', 'b'] } })).toEqual({
      'active:not': 'false',
      '_id:not': 'a,b',
    });
  });
  it('ignores empty or whitespace terms', () => {
    for (const term of ['', '   ', undefined])
      expect(buildPatientFilterParams({ term })).not.toHaveProperty('name');
  });
});

describe('count and row params', () => {
  it('counts with the same filters', () => {
    expect(buildPatientCountParams({ term: 'tre' })).toEqual({
      'active:not': 'false',
      name: 'tre',
      _summary: 'count',
    });
  });
  it('ACTIVE_COUNT_PARAMS requests only the active count', () => {
    expect(ACTIVE_COUNT_PARAMS).toEqual({ 'active:not': 'false', _summary: 'count' });
  });
});

describe('pageOffsets', () => {
  it.each([
    [0, 0, 20, []],
    [11, 0, 20, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    [25, 1, 20, [20, 21, 22, 23, 24]],
    [40, 1, 20, Array.from({ length: 20 }, (_, i) => 20 + i)],
    [25, 2, 20, []],
    [5, -1, 20, [0, 1, 2, 3, 4]],
  ])('total %i, page %i, size %i', (total, page, size, expected) => {
    expect(pageOffsets(total, page, size)).toEqual(expected);
  });
});
