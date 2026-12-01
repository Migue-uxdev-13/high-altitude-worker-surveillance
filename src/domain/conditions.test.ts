import { describe, expect, it } from 'vitest';
import type { Bundle, Condition } from 'fhir/r4';
import bundle from '../fhir/__fixtures__/synthea-conditions.json';
import {
  CONDITION_PROMOTED,
  classifyCondition,
  groupConditions,
  isListedCondition,
  semanticTag,
  stripSemanticTag,
  toConditionItem,
} from './conditions';

const SCT = 'http://snomed.info/sct';
const fixture = ((bundle as unknown as Bundle).entry ?? []).map((e) => e.resource as Condition);

function cond(display: string | undefined, extra: Partial<Condition> = {}, code = '1', system = SCT): Condition {
  return {
    resourceType: 'Condition',
    id: 'c1',
    subject: { reference: 'Patient/p' },
    code: { coding: [{ system, code, ...(display !== undefined ? { display } : {}) }] },
    ...extra,
  };
}
const status = (code: string) => ({ coding: [{ code }] });

describe('semanticTag / stripSemanticTag', () => {
  it.each([
    ['Stress (finding)', 'finding', 'Stress'],
    ['Essential hypertension (disorder)', 'disorder', 'Essential hypertension'],
    ['Thing (Social Concept)', 'social concept', 'Thing'],
    ['Pain (a) (finding)', 'finding', 'Pain (a)'],
    ['No tag', undefined, 'No tag'],
    ['', undefined, ''],
  ])('%j', (text, tag, stripped) => {
    expect(semanticTag(text)).toBe(tag);
    expect(stripSemanticTag(text)).toBe(stripped);
  });
  it('handles undefined', () => expect(semanticTag(undefined)).toBeUndefined());
});

describe('CONDITION_PROMOTED', () => {
  it('contains the promoted SNOMED codes', () => {
    for (const c of ['714628002', '82423001', '1121000119107', '278860009']) {
      expect(CONDITION_PROMOTED.has(c)).toBe(true);
    }
  });
});

describe('Synthea fixture', () => {
  const groups = groupConditions(fixture);
  it('splits disorders and findings', () => {
    expect(groups.disorders.map((i) => i.name)).toEqual([
      'Chronic low back pain',
      'Chronic pain',
      'Essential hypertension',
    ]);
    expect(groups.findings.map((i) => i.name).sort()).toEqual(
      [
        'Limited social contact',
        'Has a criminal record',
        'Body mass index 30+ - obesity',
        'Stress',
        'Received higher education',
        'Full-time employment',
      ].sort(),
    );
  });
  it('has no parenthesised suffix in names', () => {
    for (const i of [...groups.disorders, ...groups.findings]) expect(i.name).not.toMatch(/\(.*\)\s*$/);
  });
  it('orders by onset descending, ties by name', () => {
    expect(groups.findings.map((i) => i.name)).toEqual([
      'Full-time employment',
      'Limited social contact',
      'Has a criminal record',
      'Stress',
      'Body mass index 30+ - obesity',
      'Received higher education',
    ]);
    for (const g of [groups.disorders, groups.findings]) {
      const onsets = g.map((i) => i.onset ?? '');
      expect(onsets).toEqual([...onsets].sort().reverse());
    }
  });
});

describe('classifyCondition', () => {
  it.each([
    ['situation tag', cond('Thing (situation)'), 'finding'],
    ['finding tag', cond('Thing (finding)'), 'finding'],
    ['disorder tag', cond('Thing (disorder)'), 'disorder'],
    ['no tag', cond('Thing'), 'disorder'],
    ['unknown tag', cond('Thing (weird)'), 'disorder'],
    ['non-SNOMED without tag', cond('Thing', {}, '1', 'http://other'), 'disorder'],
    ['promoted prediabetes', cond('Prediabetes (finding)', {}, '714628002'), 'disorder'],
    ['text fallback finding', { ...cond(undefined), code: { text: 'Foo (finding)' } }, 'finding'],
  ] as [string, Condition, string][])('%s', (_n, c, kind) => {
    expect(classifyCondition(c)).toBe(kind);
  });
});

describe('isListedCondition', () => {
  it.each([
    ['refuted', cond('A', { verificationStatus: status('refuted') }), false],
    ['entered-in-error', cond('A', { verificationStatus: status('entered-in-error') }), false],
    ['confirmed', cond('A', { verificationStatus: status('confirmed') }), true],
    ['resolved', cond('A', { clinicalStatus: status('resolved') }), false],
    ['inactive', cond('A', { clinicalStatus: status('inactive') }), false],
    ['active', cond('A', { clinicalStatus: status('active') }), true],
    ['recurrence', cond('A', { clinicalStatus: status('recurrence') }), true],
    ['relapse', cond('A', { clinicalStatus: status('relapse') }), true],
    ['missing clinicalStatus', cond('A'), true],
  ] as [string, Condition, boolean][])('%s', (_n, c, listed) => {
    expect(isListedCondition(c)).toBe(listed);
  });
});

describe('toConditionItem', () => {
  it('uses onsetDateTime first', () => {
    const c = cond('A (disorder)', {
      onsetDateTime: '2020-01-01',
      onsetPeriod: { start: '2019-01-01' },
      recordedDate: '2018-01-01',
    });
    expect(toConditionItem(c)).toMatchObject({ id: 'c1', name: 'A', kind: 'disorder', onset: '2020-01-01', addedInThisApp: false });
  });
  it('falls back to onsetPeriod.start then recordedDate', () => {
    expect(toConditionItem(cond('A', { onsetPeriod: { start: '2019-01-01' }, recordedDate: '2018-01-01' })).onset).toBe('2019-01-01');
    expect(toConditionItem(cond('A', { recordedDate: '2018-01-01' })).onset).toBe('2018-01-01');
  });
  it('leaves onset undefined when no date', () => {
    expect(toConditionItem(cond('A')).onset).toBeUndefined();
  });
  it('uses Unnamed condition for empty display', () => {
    expect(toConditionItem(cond('')).name).toBe('Unnamed condition');
    expect(toConditionItem(cond(undefined)).name).toBe('Unnamed condition');
    expect(toConditionItem(cond('(finding)')).name).toBe('Unnamed condition');
  });
  it('prefers the SNOMED display over code.text', () => {
    const c = cond('Real (disorder)');
    c.code!.text = 'Other';
    expect(toConditionItem(c).name).toBe('Real');
  });
  it('shows the label of a condition created by the app (spec 005)', () => {
    const c = cond('Erythrocytosis');
    c.code!.text = 'Polycythemia';
    c.meta = { tag: [{ system: 'https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance', code: 'app' }] };
    expect(toConditionItem(c)).toMatchObject({ name: 'Polycythemia', addedInThisApp: true, kind: 'disorder' });
  });
});

describe('groupConditions', () => {
  it('excludes unlisted and sorts missing onset last', () => {
    const g = groupConditions([
      cond('NoOnset', { id: 'a' }),
      cond('Old', { id: 'b', onsetDateTime: '2010-01-01' }),
      cond('New', { id: 'c', onsetDateTime: '2020-01-01' }),
      cond('Gone', { id: 'd', clinicalStatus: status('resolved'), onsetDateTime: '2021-01-01' }),
      cond('Bad', { id: 'e', verificationStatus: status('refuted') }),
    ]);
    expect(g.disorders.map((i) => i.name)).toEqual(['New', 'Old', 'NoOnset']);
    expect(g.findings).toEqual([]);
  });
});

describe('onset ordering across offsets', () => {
  it('compares instants, not strings', () => {
    const c = (id: string, onsetDateTime: string): Condition => ({
      resourceType: 'Condition',
      id,
      subject: { reference: 'Patient/p' },
      code: { coding: [{ system: 'http://snomed.info/sct', code: id, display: `${id} (disorder)` }] },
      onsetDateTime,
    });
    // 2020-01-01T23:00-05:00 is 2020-01-02T04:00Z, later than 2020-01-02T01:00Z.
    const { disorders } = groupConditions([c('a', '2020-01-02T01:00:00Z'), c('b', '2020-01-01T23:00:00-05:00')]);
    expect(disorders.map((d) => d.id)).toEqual(['b', 'a']);
  });
});
