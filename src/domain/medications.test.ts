import type { CodeableConcept, MedicationRequest, MedicationStatement, Reference } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import bundle from '../fhir/__fixtures__/synthea-medication-requests.json';
import {
  activeMedications,
  cleanDoseText,
  fromRequest,
  fromStatement,
  medicationName,
  SOURCE_LABEL,
} from './medications';

const fixtureRequests = (bundle as unknown as { entry: Array<{ resource: MedicationRequest }> }).entry.map(
  (e) => e.resource,
);

const req = (over: Partial<MedicationRequest>): MedicationRequest => ({
  resourceType: 'MedicationRequest',
  status: 'active',
  intent: 'order',
  subject: { reference: 'Patient/p1' },
  ...over,
});

const stmt = (over: Partial<MedicationStatement>): MedicationStatement => ({
  resourceType: 'MedicationStatement',
  status: 'active',
  subject: { reference: 'Patient/p1' },
  medicationCodeableConcept: { text: 'Drug' },
  ...over,
});

describe('SOURCE_LABEL', () => {
  it('labels both sources', () => {
    expect(SOURCE_LABEL.request).toBe('Prescription (MedicationRequest)');
    expect(SOURCE_LABEL.statement).toBe('Reported (MedicationStatement)');
  });
});

describe('cleanDoseText', () => {
  it.each([
    [undefined, undefined],
    ['', undefined],
    ['  ', undefined],
    ['Take as needed.', 'Take as needed.'],
    ['Every four to six hours (qualifier value)', 'Every four to six hours'],
    ['  Daily (qualifier value)  ', 'Daily'],
  ])('%j -> %j', (input, expected) => {
    expect(cleanDoseText(input)).toBe(expected);
  });
});

describe('medicationName', () => {
  const cases: Array<[string, CodeableConcept | undefined, Reference | undefined, string]> = [
    ['text first', { text: 'A', coding: [{ display: 'B' }] }, { display: 'C' }, 'A'],
    ['coding display', { coding: [{ code: 'x' }, { display: 'B' }] }, { display: 'C' }, 'B'],
    ['reference display', undefined, { display: 'C' }, 'C'],
    ['blank text falls through', { text: ' ', coding: [{ display: 'B' }] }, undefined, 'B'],
    ['nothing', undefined, undefined, 'Unnamed medication'],
  ];
  it.each(cases)('%s', (_label, concept, ref, expected) => {
    expect(medicationName(concept, ref)).toBe(expected);
  });
});

describe('Synthea fixture', () => {
  const items = activeMedications(fixtureRequests, []);

  it('maps the 5 active requests', () => {
    expect(items).toHaveLength(5);
    expect(items.every((i) => i.source === 'request')).toBe(true);
    expect(items.every((i) => i.id.startsWith('request/'))).toBe(true);
  });

  it('cleans the dose text', () => {
    const combo = items.find((i) => i.name.startsWith('Acetaminophen 300 MG / Hydrocodone'));
    expect(combo?.dose).toBe('Every four to six hours');
  });

  it('leaves dose undefined when no dosage exists', () => {
    expect(items.find((i) => i.name.startsWith('Hydrochlorothiazide'))?.dose).toBeUndefined();
  });
});

describe('statements', () => {
  it('keeps only active ones', () => {
    const statuses: MedicationStatement['status'][] = ['active', 'completed', 'stopped', 'entered-in-error'];
    const items = activeMedications(
      [],
      statuses.map((status, i) => stmt({ id: `s${i}`, status })),
    );
    expect(items.map((i) => i.id)).toEqual(['statement/s0']);
  });

  const dateCases: Array<[Partial<MedicationStatement>, string | undefined]> = [
    [
      { effectivePeriod: { start: '2024-01-01' }, effectiveDateTime: '2023-01-01', dateAsserted: '2022-01-01' },
      '2024-01-01',
    ],
    [{ effectiveDateTime: '2023-01-01', dateAsserted: '2022-01-01' }, '2023-01-01'],
    [{ dateAsserted: '2022-01-01' }, '2022-01-01'],
    [{}, undefined],
  ];
  it.each(dateCases)('date fallback %j', (over, expected) => {
    expect(fromStatement(stmt(over)).date).toBe(expected);
  });

  it('uses the first non-empty dosage text', () => {
    const item = fromStatement(stmt({ dosage: [{ text: ' ' }, { text: 'Once daily (qualifier value)' }] }));
    expect(item.dose).toBe('Once daily');
    expect(fromStatement(stmt({ id: 'z' })).dose).toBeUndefined();
    expect(fromStatement(stmt({ id: 'z' })).id).toBe('statement/z');
  });
});

describe('requests', () => {
  it('drops non-active statuses', () => {
    const statuses: MedicationRequest['status'][] = [
      'completed',
      'stopped',
      'cancelled',
      'draft',
      'on-hold',
      'entered-in-error',
    ];
    expect(activeMedications(statuses.map((status, i) => req({ id: `r${i}`, status })), [])).toEqual([]);
  });

  it('uses medicationReference.display and the fallback name', () => {
    expect(fromRequest(req({ medicationReference: { display: 'Ref drug' } })).name).toBe('Ref drug');
    expect(fromRequest(req({})).name).toBe('Unnamed medication');
  });

  it('reads authoredOn and dosage text', () => {
    const item = fromRequest(
      req({ id: 'a', authoredOn: '2024-05-01', dosageInstruction: [{ text: 'Take as needed.' }] }),
    );
    expect(item).toMatchObject({ id: 'request/a', date: '2024-05-01', dose: 'Take as needed.', source: 'request' });
  });
});

describe('activeMedications', () => {
  it('keeps the same drug from both sources', () => {
    const items = activeMedications(
      [req({ id: '1', medicationCodeableConcept: { text: 'Drug' } })],
      [stmt({ id: '1' })],
    );
    expect(items.map((i) => i.source).sort()).toEqual(['request', 'statement']);
  });

  it('sorts by date descending, undated last, ties by name', () => {
    const items = activeMedications(
      [
        req({ id: 'old', medicationCodeableConcept: { text: 'Old' }, authoredOn: '2020-01-01T00:00:00Z' }),
        req({ id: 'none', medicationCodeableConcept: { text: 'Undated' } }),
        req({ id: 'b', medicationCodeableConcept: { text: 'Beta' }, authoredOn: '2024-01-01' }),
      ],
      [
        stmt({ id: 'a', medicationCodeableConcept: { text: 'Alpha' }, effectiveDateTime: '2024-01-01' }),
        stmt({ id: 'new', medicationCodeableConcept: { text: 'New' }, dateAsserted: '2025-06-01' }),
      ],
    );
    expect(items.map((i) => i.name)).toEqual(['New', 'Alpha', 'Beta', 'Old', 'Undated']);
  });
});
