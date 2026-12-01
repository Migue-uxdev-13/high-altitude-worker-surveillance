import { describe, expect, it } from 'vitest';
import {
  evaluationByIdentifier,
  evaluationGroupQuery,
  evaluationListFilter,
  EVALUATION_GROUPS,
} from './evaluationSearch';
import { EVALUATION_IDENTIFIER_SYSTEM, EVALUATION_TYPE_SYSTEM } from './profiles';

describe('evaluation searches', () => {
  it('lists project evaluations of the patient, without annulled ones', () => {
    expect(evaluationListFilter('p1')).toEqual({
      subject: 'Patient/p1',
      type: `${EVALUATION_TYPE_SYSTEM}|`,
      'status:not': 'entered-in-error',
    });
  });

  it.each([
    [
      'vital-signs',
      'Observation',
      { encounter: 'Encounter/e1', category: 'vital-signs', status: 'final,amended,corrected' },
    ],
    [
      'laboratory',
      'Observation',
      { encounter: 'Encounter/e1', category: 'laboratory', status: 'final,amended,corrected' },
    ],
    [
      'survey',
      'Observation',
      {
        encounter: 'Encounter/e1',
        category: 'survey,social-history',
        status: 'final,amended,corrected',
      },
    ],
    [
      'studies',
      'DiagnosticReport',
      { encounter: 'Encounter/e1', status: 'final,amended,corrected' },
    ],
  ] as const)('group %s', (group, type, filter) => {
    expect(evaluationGroupQuery('e1', group)).toEqual({ type, filter });
  });

  it('has the four groups in display order', () => {
    expect(EVALUATION_GROUPS).toEqual(['vital-signs', 'laboratory', 'survey', 'studies']);
  });

  it('looks up an evaluation by its client id', () => {
    expect(evaluationByIdentifier('u-1')).toEqual({
      identifier: `${EVALUATION_IDENTIFIER_SYSTEM}|u-1`,
      _count: '1',
    });
  });
});
