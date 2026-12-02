import dayjs from 'dayjs';
import type { ExamFact, ExamValidity, FitnessSnapshot, Reason, StudyFact } from './fitness/types';

/**
 * Validity of the last occupational exam (spec 007 FR-011 to FR-013, research R8). Computed when
 * shown, never stored (D15). Only the last exam counts.
 */

const DUE_SOON_DAYS = 30;
const CHEST_XRAY_YEARS = 5;

/** Whole years between a birth date and a date (both YYYY-MM-DD). */
export function ageAt(birthDate: string | undefined, date: string): number | undefined {
  if (!birthDate) return undefined;
  const age = dayjs(date.slice(0, 10)).diff(dayjs(birthDate.slice(0, 10)), 'year');
  return Number.isFinite(age) && age >= 0 ? age : undefined;
}

/** < 40 → 3 years, 40–55 → 2, > 55 → 1 (age at the exam date); other types → 1 year. */
export function intervalYears(exam: ExamFact, birthDate?: string): 1 | 2 | 3 | undefined {
  if (exam.type !== 'periodic') return 1;
  const age = ageAt(birthDate, exam.date);
  if (age === undefined) return undefined;
  if (age < 40) return 3;
  if (age <= 55) return 2;
  return 1;
}

function chestXrayStatus(xray: StudyFact | undefined, today: string): ExamValidity['chestXray'] {
  if (!xray) return 'none';
  const limit = dayjs(xray.date.slice(0, 10)).add(CHEST_XRAY_YEARS, 'year');
  return dayjs(today).isAfter(limit, 'day') ? 'older-than-5-years' : 'ok';
}

export function examValidity(
  s: Pick<FitnessSnapshot, 'lastExam' | 'birthDate' | 'chestXray'>,
  today: string,
): ExamValidity {
  const chestXray = chestXrayStatus(s.chestXray, today);
  const chestXrayDate = s.chestXray?.date.slice(0, 10);
  if (!s.lastExam) return { status: 'none', chestXray, chestXrayDate };
  const years = intervalYears(s.lastExam, s.birthDate);
  if (!years) return { exam: s.lastExam, status: 'none', chestXray, chestXrayDate };
  const expires = dayjs(s.lastExam.date.slice(0, 10)).add(years, 'year');
  const daysLeft = expires.diff(dayjs(today), 'day');
  const status = daysLeft < 0 ? 'expired' : daysLeft <= DUE_SOON_DAYS ? 'due-soon' : 'valid';
  return {
    exam: s.lastExam,
    intervalYears: years,
    expiresOn: expires.format('YYYY-MM-DD'),
    status,
    chestXray,
    chestXrayDate,
  };
}

const TYPE_LABEL: Record<ExamFact['type'], string> = {
  'pre-employment': 'pre-employment',
  periodic: 'periodic',
  sporadic: 'sporadic',
  'extreme-altitude': 'extreme altitude',
};

/** Yellow reasons of the validity (FR-006). */
export function validityReasons(v: ExamValidity): Reason[] {
  const reasons: Reason[] = [];
  const examValues = v.exam
    ? [
        {
          label: 'Last occupational exam',
          value: TYPE_LABEL[v.exam.type],
          date: v.exam.date.slice(0, 10),
          ref: v.exam.ref,
        },
      ]
    : [];
  if (v.status === 'expired')
    reasons.push({
      rule: 'exam-expired',
      color: 'yellow',
      text: `Occupational exam expired on ${v.expiresOn}`,
      values: examValues,
    });
  else if (v.status === 'due-soon')
    reasons.push({
      rule: 'exam-due-soon',
      color: 'yellow',
      text: `Occupational exam due on ${v.expiresOn}`,
      values: examValues,
    });
  else if (v.status === 'none')
    reasons.push({
      rule: 'exam-none',
      color: 'yellow',
      text: v.exam ? 'Validity not evaluable: add the birth date' : 'No occupational exam recorded',
      values: examValues,
    });
  if (v.chestXray === 'older-than-5-years')
    reasons.push({
      rule: 'chest-xray-old',
      color: 'yellow',
      text: `Chest X-ray older than 5 years (${v.chestXrayDate})`,
      values: [{ label: 'Chest X-ray', value: 'older than 5 years', date: v.chestXrayDate }],
    });
  else if (v.chestXray === 'none')
    reasons.push({
      rule: 'chest-xray-none',
      color: 'yellow',
      text: 'No chest X-ray recorded',
      values: [],
    });
  return reasons;
}
