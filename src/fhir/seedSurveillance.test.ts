import type {
  Condition,
  Encounter,
  MedicationRequest,
  Observation,
  DiagnosticReport,
} from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { evaluateFitness } from '@/domain/fitness/evaluate';
import { lakeLouiseTotal } from '@/domain/evaluationValues';
import { isValidRut } from '@/domain/rut';
import { toSnapshot } from './fitnessSnapshot';
import {
  rutCondition,
  SEED_WORKERS,
  seedAssignment,
  seedEvaluationBundle,
  seedEvaluationValues,
  seedPatient,
} from './seedSurveillance';
import { PROJECT_TAG_SYSTEM } from './tags';

const BASE = '2026-12-02';
const worksite = (key: string, altitude: number) => ({
  resourceType: 'Location' as const,
  id: key,
  name: key,
  position: { latitude: -21, longitude: -68, altitude },
});
const employer = { resourceType: 'Organization' as const, id: 'org', name: 'Employer' };
const ALT: Record<string, number> = {
  'pampa-norte': 3100,
  'cerro-alto': 4200,
  'salar-blanco': 3800,
  'cumbre-andina': 5520,
  'cima-blanca': 5600,
};
const EXTREME = new Set(['valentina', 'ignacio']);

/** Values of one concept across a worker's evaluations, oldest first. */
function series(key: string, field: 'systolic' | 'diastolic' | 'weight') {
  const w = SEED_WORKERS.find((x) => x.key === key)!;
  return [...w.evaluations]
    .sort((a, b) => b.daysAgo - a.daysAgo)
    .map((e) => e.values[field])
    .filter(Boolean);
}

describe('SEED_WORKERS (research R8)', () => {
  it('has the seven workers of the brief §8 with valid, unique fictitious RUTs', () => {
    expect(SEED_WORKERS.map((w) => `${w.given} ${w.family}`)).toEqual([
      'Camila Fernanda Rojas Tapia',
      'Rodrigo Andrés Muñoz Pérez',
      'Valentina Isidora Díaz Fuentes',
      'Matías Ignacio Soto Herrera',
      'Fernanda Andrea Morales Vega',
      'Jorge Luis Castillo Núñez',
      'Ignacio Andrés Paredes Lagos',
    ]);
    for (const w of SEED_WORKERS) expect(isValidRut(w.rut), w.rut).toBe(true);
    expect(new Set(SEED_WORKERS.map((w) => w.rut)).size).toBe(7);
  });

  it('gives every evaluation a unique fixed identifier', () => {
    const ids = SEED_WORKERS.flatMap((w) => w.evaluations.map((e) => e.uuid));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(18);
  });

  it('records a Framingham score for every worker (needed at any age, FR-015)', () => {
    for (const w of SEED_WORKERS)
      expect(
        w.evaluations.some((e) => e.values.framingham),
        w.key,
      ).toBe(true);
  });

  it('Matías: blood pressure 134/84 → 138/88 → 145/92, only the last above 139/89', () => {
    expect(series('matias', 'systolic')).toEqual(['134', '138', '145']);
    expect(series('matias', 'diastolic')).toEqual(['84', '88', '92']);
  });

  it('Fernanda: BMI 33.5 → 34.8 → 36 at 165 cm, only the last above 35', () => {
    const bmi = series('fernanda', 'weight').map(
      (kg) => Math.round((Number(kg) / 1.65 ** 2) * 10) / 10,
    );
    expect(bmi).toEqual([33.5, 34.8, 36]);
  });

  it('Jorge: 52 years, last periodic exam 790 days ago (2 years and 2 months)', () => {
    const w = SEED_WORKERS.find((x) => x.key === 'jorge')!;
    expect(w.age).toBe(52);
    expect(w.evaluations).toEqual([expect.objectContaining({ type: 'periodic', daysAgo: 790 })]);
  });

  it('Ignacio: Cima Blanca at 5,600 m without a stress test', () => {
    const w = SEED_WORKERS.find((x) => x.key === 'ignacio')!;
    expect(ALT[w.worksite]).toBe(5600);
    expect(w.evaluations.some((e) => e.values.stressTest)).toBe(false);
  });

  it('patients are adults, tagged seed, with a conditional create by RUT', () => {
    const p = seedPatient(SEED_WORKERS[0]!, BASE);
    expect(p.meta?.tag).toEqual([{ system: PROJECT_TAG_SYSTEM, code: 'seed' }]);
    expect(p.birthDate).toBe('1994-08-24');
    expect(rutCondition(SEED_WORKERS[0]!)).toBe(
      'identifier=http://regcivil.cl/Validacion/RUN|15234567-4',
    );
  });

  it('Rodrigo has hemoglobin 17.2 → 18.0 → 18.9 in three evaluations', () => {
    const r = SEED_WORKERS.find((w) => w.key === 'rodrigo')!;
    expect(r.evaluations.map((e) => [e.daysAgo, e.values.hemoglobin])).toEqual([
      [400, '17.2'],
      [200, '18.0'],
      [20, '18.9'],
    ]);
  });

  it('Valentina has Lake Louise 7 at 24 h (3 points in headache)', () => {
    const e = SEED_WORKERS.find((w) => w.key === 'valentina')!.evaluations.find(
      (x) => x.type === 'acclimatization-24h',
    )!;
    const v = seedEvaluationValues(e, BASE);
    expect(lakeLouiseTotal(v.lls)).toBe(7);
    expect(v.lls.headache).toBe('3');
  });

  it('every resource of an evaluation bundle carries the seed tag and a fixed identifier', () => {
    const e = SEED_WORKERS[1]!.evaluations[2]!;
    const b = seedEvaluationBundle(e, 'p1', BASE);
    for (const entry of b.entry ?? [])
      expect((entry.resource as { meta?: { tag?: { code: string }[] } }).meta?.tag?.[0]?.code).toBe(
        'seed',
      );
    const enc = b.entry?.find((x) => x.resource?.resourceType === 'Encounter')
      ?.resource as Encounter;
    expect(enc.identifier?.[0]?.value).toBe(e.uuid);
    expect(enc.period?.start?.slice(0, 10)).toBe('2026-11-12');
  });

  it.each(SEED_WORKERS.map((w) => [w.key, w] as const))(
    '%s: the engine gives the expected light',
    (_, w) => {
      const id = 'p1';
      const resources = w.evaluations.flatMap((e) =>
        (seedEvaluationBundle(e, id, BASE).entry ?? []).map((x, i) => ({
          ...(x.resource as object),
          id: `${e.uuid}-${i}`,
        })),
      ) as (Observation | DiagnosticReport | Encounter)[];
      const obs = resources.filter((r): r is Observation => r.resourceType === 'Observation');
      const latest = (code: string) =>
        obs
          .filter((o) => o.code.coding?.some((c) => c.code === code) && o.valueQuantity)
          .sort((a, b) => (b.effectiveDateTime ?? '').localeCompare(a.effectiveDateTime ?? ''))[0];
      const panel = obs
        .filter((o) => o.code.coding?.some((c) => c.code === '85354-9'))
        .sort((a, b) => (b.effectiveDateTime ?? '').localeCompare(a.effectiveDateTime ?? ''))[0];
      const reports = resources.filter(
        (r): r is DiagnosticReport => r.resourceType === 'DiagnosticReport',
      );
      const study = (code: string) =>
        reports.find((d) => d.code.coding?.some((c) => c.code === code));
      const assignment = {
        ...seedAssignment(w, id, BASE, worksite(w.worksite, ALT[w.worksite]!), employer),
        id: 'a1',
      };
      const snapshot = toSnapshot({
        patient: { ...seedPatient(w, BASE), id },
        latest: {
          hemoglobin: latest('718-7'),
          'blood-pressure': panel,
          'body-weight': latest('29463-7'),
          'body-height': latest('8302-2'),
          bmi: latest('39156-5'),
          creatinine: latest('2160-0'),
          hba1c: latest('4548-4'),
          triglycerides: latest('2571-8'),
        },
        framingham: obs.find((o) => o.code.coding?.some((c) => c.code === 'framingham-cl')),
        conditions: [] as Condition[],
        medicationRequests: [] as MedicationRequest[],
        medicationStatements: [],
        stressTest: study('18752-6'),
        chestXray: study('30745-4'),
        encounters: resources.filter((r): r is Encounter => r.resourceType === 'Encounter'),
        assignments: [assignment],
      });
      const result = evaluateFitness(snapshot, BASE);
      expect(result.color).toBe(w.expected);
      // Only the case's finding sets the color; data older than 12 months is also yellow (Jorge)
      expect(result.reasons.map((r) => r.rule).filter((r) => r !== 'outdated-data')).toEqual(
        w.expectedRule ? [w.expectedRule] : [],
      );
      expect(result.notes.length > 0).toBe(EXTREME.has(w.key));
    },
  );
});
