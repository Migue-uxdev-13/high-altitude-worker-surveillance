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
  'cumbre-andina': 5520,
};

describe('SEED_WORKERS (research R8)', () => {
  it('has the three workers of the designs with valid fictitious RUTs', () => {
    expect(SEED_WORKERS.map((w) => `${w.given} ${w.family}`)).toEqual([
      'Camila Fernanda Rojas Tapia',
      'Rodrigo Andrés Muñoz Pérez',
      'Valentina Isidora Díaz Fuentes',
    ]);
    for (const w of SEED_WORKERS) expect(isValidRut(w.rut), w.rut).toBe(true);
    expect(new Set(SEED_WORKERS.flatMap((w) => w.evaluations.map((e) => e.uuid))).size).toBe(8);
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
      expect(result.reasons.map((r) => r.rule)).toEqual(w.expected === 'red' ? ['hb-high'] : []);
      expect(result.color).toBe(w.expected);
      expect(result.notes.length > 0).toBe(w.key === 'valentina');
    },
  );
});
