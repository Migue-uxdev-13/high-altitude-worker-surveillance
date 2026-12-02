import { describe, expect, it } from 'vitest';
import { codeParam, OBSERVATION_STATUSES } from './chartSearch';
import { ALTITUDE_SCORES_SYSTEM } from './profiles';
import {
  CONTROL_READS,
  controlReadParams,
  TREND_TOPICS,
  trendCountParams,
  trendSeriesFilter,
} from './trendSearch';

describe('trend searches (contracts/fhir-interactions.md)', () => {
  it.each(TREND_TOPICS)('counts %s by patient, code and valid status without resources', (t) => {
    expect(trendCountParams('p1', t)).toEqual({
      patient: 'p1',
      code: codeParam(t),
      status: OBSERVATION_STATUSES,
      _summary: 'count',
    });
  });

  it('uses the same filter for the series, without paging (searchByOffset adds it)', () => {
    const f = trendSeriesFilter('p1', 'hemoglobin');
    expect(f).toEqual({ patient: 'p1', code: codeParam('hemoglobin'), status: OBSERVATION_STATUSES });
    expect(f).not.toHaveProperty('_count');
  });
});

describe('controlReadParams (research R5)', () => {
  it.each(CONTROL_READS)('reads %s of one evaluation, one result, valid status', (r) => {
    const p = controlReadParams('e1', r);
    expect(p.encounter).toBe('Encounter/e1');
    expect(p._count).toBe('1');
    expect(p.status).toBe(OBSERVATION_STATUSES);
    expect(p).not.toHaveProperty('patient');
  });

  it('codes Lake Louise with the local score system', () => {
    expect(controlReadParams('e1', 'lake-louise').code).toBe(
      `${ALTITUDE_SCORES_SYSTEM}|lake-louise-total`,
    );
    expect(controlReadParams('e1', 'spo2').code).toBe(codeParam('spo2'));
  });
});
