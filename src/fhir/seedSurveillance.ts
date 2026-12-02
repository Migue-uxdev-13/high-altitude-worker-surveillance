import dayjs from 'dayjs';
import type { Bundle, Location, Observation, Organization, Patient } from 'fhir/r4';
import {
  emptyEvaluationValues,
  type EvaluationFormValues,
  type LakeLouiseValues,
} from '@/domain/evaluationValues';
import { normalizeRut } from '@/domain/rut';
import { buildAssignment } from './assignmentTransactions';
import { buildEvaluationTransaction } from './evaluationTransaction';
import { newPatientFromForm } from './patientWrite';
import type { EvaluationType, ExposureType, WorkShift } from './profiles';
import { RUN_SYSTEM } from './profiles';
import { projectTag } from './tags';

/**
 * Test workers of specs 008 and 010: seven fictitious, enrolled patients that cover the cases of
 * the brief §8 (spec 010 data-model §2). Built with the app's own builders and tagged `seed`. Evaluations have fixed
 * identifiers, so a second run creates nothing; dates are relative to the day of the first run.
 */

export const SEED_PROFESSIONAL = 'Dr. Paula Vergara Ríos';

type Partial2 = Partial<Omit<EvaluationFormValues, 'lls' | 'ecg' | 'chestXray' | 'stressTest'>> & {
  lls?: Partial<LakeLouiseValues>;
  chestXray?: 'normal';
  stressTest?: 'normal';
};

export interface SeedEvaluation {
  uuid: string;
  type: EvaluationType;
  daysAgo: number;
  values: Partial2;
}

export interface SeedWorker {
  key: string;
  given: string;
  family: string;
  gender: 'male' | 'female';
  age: number;
  rut: string;
  worksite: string;
  employer: string;
  shift: WorkShift;
  exposureType: ExposureType;
  jobTitle: string;
  startDaysAgo: number;
  /** Fitness light the engine must give (checked in tests). */
  expected: 'green' | 'yellow' | 'red';
  /** Main rule of that color (spec 010 data-model §1); undefined for green. */
  expectedRule?: string;
  evaluations: SeedEvaluation[];
}

const vitals = (o: Partial2): Partial2 => ({
  systolic: '118',
  diastolic: '76',
  heartRate: '72',
  spo2: '95',
  ...o,
});

/** Framingham typed by the clinician (needed at any age, spec 010 FR-015) and smoking status. */
const framinghamOnly = (uuid: string, daysAgo: number, risk: string): SeedEvaluation => ({
  uuid,
  type: 'surveillance',
  daysAgo,
  values: { smoking: 'never', framingham: risk, framinghamOverridden: true },
});

/** Normal laboratory, smoking status and chest X-ray for the spec 010 workers. */
const labs = (o: Partial2 = {}): Partial2 => ({
  glucose: '90',
  creatinine: '0.9',
  hba1c: '5.3',
  totalCholesterol: '185',
  hdl: '50',
  triglycerides: '130',
  smoking: 'never',
  framinghamOverridden: true,
  chestXray: 'normal',
  ...o,
});

export const SEED_WORKERS: readonly SeedWorker[] = [
  {
    key: 'camila',
    given: 'Camila Fernanda',
    family: 'Rojas Tapia',
    gender: 'female',
    age: 32,
    rut: '15.234.567-4',
    worksite: 'pampa-norte',
    employer: 'minera-altiplano',
    shift: '7x7',
    exposureType: 'chronic',
    jobTitle: 'Plant operator',
    startDaysAgo: 400,
    expected: 'green',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0001',
        type: 'periodic',
        daysAgo: 40,
        values: vitals({
          weight: '62',
          height: '165',
          hemoglobin: '13.4',
          glucose: '88',
          creatinine: '0.8',
          hba1c: '5.2',
          triglycerides: '110',
          chestXray: 'normal',
        }),
      },
      framinghamOnly('6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0017', 39, '1'),
    ],
  },
  {
    key: 'rodrigo',
    given: 'Rodrigo Andrés',
    family: 'Muñoz Pérez',
    gender: 'male',
    age: 41,
    rut: '16.345.678-8',
    worksite: 'cerro-alto',
    employer: 'servicios-andinos',
    shift: '4x3',
    exposureType: 'chronic',
    jobTitle: 'Haul truck driver',
    startDaysAgo: 900,
    expected: 'red',
    expectedRule: 'hb-high',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0002',
        type: 'surveillance',
        daysAgo: 400,
        values: { hemoglobin: '17.2' },
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0003',
        type: 'surveillance',
        daysAgo: 200,
        values: { hemoglobin: '18.0' },
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0004',
        type: 'periodic',
        daysAgo: 20,
        values: vitals({
          systolic: '124',
          diastolic: '80',
          weight: '80',
          height: '175',
          hemoglobin: '18.9',
          glucose: '92',
          creatinine: '1.0',
          hba1c: '5.4',
          totalCholesterol: '190',
          hdl: '45',
          triglycerides: '150',
          smoking: 'never',
          framingham: '4',
          framinghamOverridden: true,
          chestXray: 'normal',
        }),
      },
    ],
  },
  {
    key: 'valentina',
    given: 'Valentina Isidora',
    family: 'Díaz Fuentes',
    gender: 'female',
    age: 29,
    rut: '18.456.789-K',
    worksite: 'cumbre-andina',
    employer: 'minera-del-salar',
    shift: '14x14',
    exposureType: 'sporadic',
    jobTitle: 'Geologist',
    startDaysAgo: 12,
    expected: 'green',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0005',
        type: 'extreme-altitude',
        daysAgo: 60,
        values: vitals({
          weight: '58',
          height: '162',
          hemoglobin: '13.8',
          glucose: '84',
          creatinine: '0.7',
          hba1c: '5.1',
          triglycerides: '95',
          chestXray: 'normal',
          stressTest: 'normal',
        }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0006',
        type: 'acclimatization-arrival',
        daysAgo: 10,
        values: vitals({
          spo2: '89',
          lls: { headache: '1', gastrointestinal: '0', fatigue: '1', dizziness: '0' },
        }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0007',
        type: 'acclimatization-24h',
        daysAgo: 9,
        values: vitals({
          spo2: '86',
          systolic: '128',
          diastolic: '84',
          lls: { headache: '3', gastrointestinal: '1', fatigue: '2', dizziness: '1' },
        }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0008',
        type: 'acclimatization-48h',
        daysAgo: 8,
        values: vitals({
          spo2: '90',
          lls: { headache: '1', gastrointestinal: '0', fatigue: '1', dizziness: '0' },
        }),
      },
      framinghamOnly('6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0018', 59, '1'),
    ],
  },
  {
    key: 'matias',
    given: 'Matías Ignacio',
    family: 'Soto Herrera',
    gender: 'male',
    age: 45,
    rut: '17.567.890-5',
    worksite: 'salar-blanco',
    employer: 'minera-del-salar',
    shift: '7x7',
    exposureType: 'chronic',
    jobTitle: 'Maintenance technician',
    startDaysAgo: 700,
    expected: 'yellow',
    expectedRule: 'bp-high-undiagnosed',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0009',
        type: 'surveillance',
        daysAgo: 400,
        values: vitals({ systolic: '134', diastolic: '84' }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0010',
        type: 'surveillance',
        daysAgo: 200,
        values: vitals({ systolic: '138', diastolic: '88' }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0011',
        type: 'periodic',
        daysAgo: 30,
        values: vitals({
          systolic: '145',
          diastolic: '92',
          weight: '78',
          height: '176',
          hemoglobin: '15.6',
          ...labs({ framingham: '5' }),
        }),
      },
    ],
  },
  {
    key: 'fernanda',
    given: 'Fernanda Andrea',
    family: 'Morales Vega',
    gender: 'female',
    age: 38,
    rut: '14.678.901-3',
    worksite: 'pampa-norte',
    employer: 'transportes-puna',
    shift: '4x3',
    exposureType: 'chronic',
    jobTitle: 'Warehouse supervisor',
    startDaysAgo: 600,
    expected: 'red',
    expectedRule: 'bmi-high',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0012',
        type: 'surveillance',
        daysAgo: 400,
        values: vitals({ weight: '91.2', height: '165' }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0013',
        type: 'surveillance',
        daysAgo: 200,
        values: vitals({ weight: '94.7', height: '165' }),
      },
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0014',
        type: 'periodic',
        daysAgo: 30,
        values: vitals({
          weight: '98',
          height: '165',
          hemoglobin: '13.6',
          ...labs({ creatinine: '0.7', framingham: '3' }),
        }),
      },
    ],
  },
  {
    key: 'jorge',
    given: 'Jorge Luis',
    family: 'Castillo Núñez',
    gender: 'male',
    age: 52,
    rut: '9.876.543-3',
    worksite: 'cerro-alto',
    employer: 'minera-altiplano',
    shift: '4x3',
    exposureType: 'chronic',
    jobTitle: 'Shift supervisor',
    startDaysAgo: 1500,
    expected: 'yellow',
    expectedRule: 'exam-expired',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0015',
        type: 'periodic',
        daysAgo: 790,
        values: vitals({
          weight: '80',
          height: '172',
          hemoglobin: '16.0',
          ...labs({ framingham: '5' }),
        }),
      },
    ],
  },
  {
    key: 'ignacio',
    given: 'Ignacio Andrés',
    family: 'Paredes Lagos',
    gender: 'male',
    age: 34,
    rut: '19.012.345-6',
    worksite: 'cima-blanca',
    employer: 'minera-del-salar',
    shift: '14x14',
    exposureType: 'sporadic',
    jobTitle: 'Drilling operator',
    startDaysAgo: 15,
    expected: 'red',
    expectedRule: 'extreme-altitude-stress-test',
    evaluations: [
      {
        uuid: '6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0016',
        type: 'extreme-altitude',
        daysAgo: 20,
        values: vitals({
          weight: '74',
          height: '174',
          hemoglobin: '15.4',
          ...labs({ framingham: '1' }),
        }),
      },
    ],
  },
];

/** Resources of a bundle and single resources carry the `seed` tag instead of `app`. */
const SEED_META = { tag: [projectTag('seed')] };

export function seedPatient(w: SeedWorker, base: string): Patient {
  const birthDate = dayjs(base).subtract(w.age, 'year').subtract(100, 'day').format('YYYY-MM-DD');
  return {
    ...newPatientFromForm({
      given: w.given,
      family: w.family,
      gender: w.gender,
      birthDate,
      rut: w.rut,
    }),
    meta: SEED_META,
  };
}

export const rutCondition = (w: SeedWorker) => `identifier=${RUN_SYSTEM}|${normalizeRut(w.rut)}`;

export function seedEvaluationValues(e: SeedEvaluation, base: string): EvaluationFormValues {
  const day = dayjs(base).subtract(e.daysAgo, 'day');
  const v = emptyEvaluationValues({
    uuid: e.uuid,
    dateTime: `${day.format('YYYY-MM-DD')}T09:30`,
    professional: SEED_PROFESSIONAL,
  });
  const { lls, chestXray, stressTest, ...rest } = e.values;
  const study = (r?: 'normal') =>
    r ? { date: day.format('YYYY-MM-DD'), result: r, conclusion: '' } : v.ecg;
  return {
    ...v,
    ...rest,
    type: e.type,
    lls: { ...v.lls, ...lls },
    chestXray: study(chestXray),
    stressTest: study(stressTest),
  } as EvaluationFormValues;
}

export function seedEvaluationBundle(e: SeedEvaluation, patientId: string, base: string): Bundle {
  const bundle = buildEvaluationTransaction({
    values: seedEvaluationValues(e, base),
    patientId,
    now: dayjs(base).subtract(e.daysAgo, 'day').hour(10).toDate(),
  });
  for (const entry of bundle.entry ?? []) {
    if (entry.resource) (entry.resource as { meta?: unknown }).meta = SEED_META;
  }
  return bundle;
}

export function seedAssignment(
  w: SeedWorker,
  patientId: string,
  base: string,
  worksite: Location & { id: string },
  employer: Organization & { id: string },
): Observation {
  return {
    ...buildAssignment(patientId, {
      worksite,
      employer,
      shift: w.shift,
      exposureType: w.exposureType,
      jobTitle: w.jobTitle,
      start: dayjs(base).subtract(w.startDaysAgo, 'day').format('YYYY-MM-DD'),
    }),
    meta: SEED_META,
  };
}
