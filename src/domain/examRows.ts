import dayjs from 'dayjs';
import type { ExamValidity, FitnessSnapshot, StudyFact } from './fitness/types';
import { hasNormalStressTest } from './fitness/rules';

/**
 * Rows of the Exams table (spec 008 FR-013, FR-014, research R7, DS72): the latest record of each
 * kind. Status applies to the occupational exam and the chest X-ray only.
 */

export type ExamRowStatus = 'valid' | 'due-soon' | 'expired' | 'required' | 'none';

export interface ExamRow {
  key: 'occupational' | 'chest-xray' | 'stress-test' | 'ecg' | 'hemoglobin' | 'psqi';
  exam: string;
  sub?: string;
  date?: string;
  value: string;
  validUntil?: string;
  status: ExamRowStatus;
  /** Evaluation (Encounter) the record belongs to, for a link. */
  encounter?: string;
}

export interface ExamExtras {
  ecg?: StudyFact;
  psqi?: { value: number; date: string; encounter?: string };
}

const NOT_RECORDED = 'Not recorded';
const day = (iso: string) => iso.slice(0, 10);
const RESULT: Record<StudyFact['result'], string> = {
  normal: 'Normal',
  abnormal: 'Abnormal',
  unspecified: 'Result not specified',
};
const EXAM_TYPE: Record<string, string> = {
  'pre-employment': 'Pre-employment',
  periodic: 'Periodic',
  sporadic: 'Sporadic',
  'extreme-altitude': 'Extreme altitude',
};

function study(
  key: ExamRow['key'],
  exam: string,
  s: StudyFact | undefined,
  extra: Partial<ExamRow> = {},
): ExamRow {
  return s
    ? {
        key,
        exam,
        date: day(s.date),
        value: RESULT[s.result],
        status: 'none',
        encounter: s.encounter,
        ...extra,
      }
    : { key, exam, value: NOT_RECORDED, status: 'none', ...extra };
}

export function examRows(
  s: FitnessSnapshot,
  extra: ExamExtras,
  validity: ExamValidity,
  today: string,
): ExamRow[] {
  const exam = validity.exam;
  const occupational: ExamRow = exam
    ? {
        key: 'occupational',
        exam: 'Occupational exam',
        sub: EXAM_TYPE[exam.type],
        date: day(exam.date),
        value: 'Completed',
        validUntil: validity.expiresOn,
        status: validity.status,
        encounter: exam.ref.startsWith('Encounter/') ? exam.ref.slice(10) : undefined,
      }
    : { key: 'occupational', exam: 'Occupational exam', value: NOT_RECORDED, status: 'none' };

  const xrayUntil = s.chestXray
    ? dayjs(day(s.chestXray.date)).add(5, 'year').format('YYYY-MM-DD')
    : undefined;
  const xray = study('chest-xray', 'Chest X-ray', s.chestXray, {
    validUntil: xrayUntil,
    status: !s.chestXray
      ? 'none'
      : validity.chestXray === 'older-than-5-years'
        ? 'expired'
        : 'valid',
    ...(validity.chestXray === 'older-than-5-years' ? { sub: 'Older than 5 years' } : {}),
  });

  const required = !!s.exposure?.extreme && !hasNormalStressTest(s, today);
  const stress = study(
    'stress-test',
    'Stress test',
    s.stressTest,
    required ? { sub: 'Required above 5,500 m', status: 'required' } : {},
  );

  const hb: ExamRow = s.hemoglobin
    ? {
        key: 'hemoglobin',
        exam: 'Hemoglobin',
        date: day(s.hemoglobin.date),
        value: `${s.hemoglobin.value.toLocaleString('en-US', { maximumFractionDigits: 1 })} g/dL`,
        status: 'none',
        encounter: s.hemoglobin.encounter,
      }
    : { key: 'hemoglobin', exam: 'Hemoglobin', value: NOT_RECORDED, status: 'none' };

  const psqi: ExamRow = extra.psqi
    ? {
        key: 'psqi',
        exam: 'Sleep (PSQI)',
        date: day(extra.psqi.date),
        value: `${extra.psqi.value} / 21`,
        status: 'none',
        encounter: extra.psqi.encounter,
      }
    : { key: 'psqi', exam: 'Sleep (PSQI)', value: NOT_RECORDED, status: 'none' };

  return [occupational, xray, stress, study('ecg', 'ECG', extra.ecg), hb, psqi];
}
