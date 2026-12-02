import { describe, expect, it } from 'vitest';
import type { ExamFact, StudyFact } from './fitness/types';
import { ageAt, examValidity, intervalYears, validityReasons } from './validity';

const TODAY = '2026-12-01';
const exam = (type: ExamFact['type'], date: string): ExamFact => ({
  type,
  date,
  ref: 'Encounter/e1',
});
const xray = (date: string): StudyFact => ({
  date,
  result: 'normal',
  source: 'app',
  ref: 'DiagnosticReport/x',
});
const recentXray = xray('2025-01-10');

describe('ageAt', () => {
  it.each([
    ['1986-12-01', '2026-12-01', 40],
    ['1986-12-02', '2026-12-01', 39],
    [undefined, '2026-12-01', undefined],
  ])('%s at %s → %s', (birth, date, age) => expect(ageAt(birth, date)).toBe(age));
});

describe('intervalYears (FR-011)', () => {
  it.each([
    ['1985-06-01', '2024-05-31', 3], // 38 at the exam → < 40
    ['1985-06-01', '2025-05-31', 3], // 39
    ['1985-06-01', '2025-06-01', 2], // 40
    ['1970-06-01', '2025-06-01', 2], // 55
    ['1969-06-01', '2025-06-01', 1], // 56
  ])('periodic, born %s, exam %s → %d years', (birth, date, years) =>
    expect(intervalYears(exam('periodic', date), birth)).toBe(years),
  );

  it.each(['pre-employment', 'sporadic', 'extreme-altitude'] as const)(
    '%s → 1 year at any age',
    (t) => expect(intervalYears(exam(t, '2026-01-01'), '1995-01-01')).toBe(1),
  );

  it('periodic without a birth date is not evaluable', () =>
    expect(intervalYears(exam('periodic', '2026-01-01'))).toBeUndefined());
});

describe('examValidity (US2)', () => {
  it('52 years, periodic 2 years and 2 months ago → expired', () => {
    const v = examValidity(
      { birthDate: '1974-06-01', lastExam: exam('periodic', '2024-10-01'), chestXray: recentXray },
      TODAY,
    );
    expect(v).toMatchObject({ status: 'expired', intervalYears: 2, expiresOn: '2026-10-01' });
  });

  it('35 years, periodic expiring in 10 days → due soon', () => {
    const v = examValidity(
      { birthDate: '1991-01-01', lastExam: exam('periodic', '2023-12-11'), chestXray: recentXray },
      TODAY,
    );
    expect(v).toMatchObject({ status: 'due-soon', intervalYears: 3, expiresOn: '2026-12-11' });
  });

  it.each(['pre-employment', 'sporadic', 'extreme-altitude'] as const)(
    '%s 13 months ago → expired',
    (t) =>
      expect(
        examValidity({ birthDate: '1995-01-01', lastExam: exam(t, '2025-11-01') }, TODAY).status,
      ).toBe('expired'),
  );

  it.each([
    ['2025-12-01', 'due-soon'], // expires today: 0 days left
    ['2025-11-30', 'expired'], // expired yesterday
    ['2025-12-31', 'due-soon'], // 30 days left
    ['2026-01-01', 'valid'], // 31 days left
  ])('58 years, periodic on %s → %s', (date, status) =>
    expect(
      examValidity({ birthDate: '1968-01-01', lastExam: exam('periodic', date) }, TODAY).status,
    ).toBe(status),
  );

  it('February 29 + 1 year → February 28', () =>
    expect(examValidity({ lastExam: exam('sporadic', '2024-02-29') }, TODAY).expiresOn).toBe(
      '2025-02-28',
    ));

  it('no exam → none', () => expect(examValidity({}, TODAY).status).toBe('none'));

  it.each([
    ['2021-12-01', 'ok'], // exactly 5 years
    ['2021-11-30', 'older-than-5-years'], // 5 years and 1 day
  ])('chest X-ray on %s → %s', (date, status) =>
    expect(examValidity({ chestXray: xray(date) }, TODAY).chestXray).toBe(status),
  );
});

describe('validityReasons', () => {
  it('reports an expired exam and a missing chest X-ray in yellow', () => {
    const v = examValidity(
      { birthDate: '1974-06-01', lastExam: exam('periodic', '2024-10-01') },
      TODAY,
    );
    expect(validityReasons(v).map((r) => [r.rule, r.color, r.text])).toEqual([
      ['exam-expired', 'yellow', 'Occupational exam expired on 2026-10-01'],
      ['chest-xray-none', 'yellow', 'No chest X-ray recorded'],
    ]);
  });

  it('reports nothing for a valid exam and a recent chest X-ray', () => {
    const v = examValidity(
      { birthDate: '1990-01-01', lastExam: exam('periodic', '2026-01-01'), chestXray: recentXray },
      TODAY,
    );
    expect(validityReasons(v)).toEqual([]);
  });

  it.each([
    [{}, 'No occupational exam recorded'],
    [{ lastExam: exam('periodic', '2026-01-01') }, 'Validity not evaluable: add the birth date'],
  ])('exam-none: %o', (s, text) =>
    expect(validityReasons(examValidity({ ...s, chestXray: recentXray }, TODAY))[0]).toMatchObject({
      rule: 'exam-none',
      text,
    }),
  );
});
