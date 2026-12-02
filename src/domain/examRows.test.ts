import { describe, expect, it } from 'vitest';
import { examRows } from './examRows';
import { healthy, m, TODAY } from './fitness/testSnapshots';
import type { FitnessSnapshot } from './fitness/types';
import { examValidity } from './validity';

const rows = (s: FitnessSnapshot, extra = {}) => examRows(s, extra, examValidity(s, TODAY), TODAY);
const row = (s: FitnessSnapshot, key: string, extra = {}) =>
  rows(s, extra).find((r) => r.key === key);

describe('examRows (R7, DS72)', () => {
  it('lists the 6 kinds in order', () =>
    expect(rows(healthy()).map((r) => r.exam)).toEqual([
      'Occupational exam',
      'Chest X-ray',
      'Stress test',
      'ECG',
      'Hemoglobin',
      'Sleep (PSQI)',
    ]));

  it('occupational exam: type, completed, validity and status', () =>
    expect(row(healthy(), 'occupational')).toEqual({
      key: 'occupational',
      exam: 'Occupational exam',
      sub: 'Periodic',
      date: '2026-01-15',
      value: 'Completed',
      validUntil: '2029-01-15',
      status: 'valid',
      encounter: 'exam',
    }));

  it('an expired periodic exam (52 years, 2 years and 2 months) is expired', () =>
    expect(
      row(
        healthy({
          birthDate: '1974-06-01',
          lastExam: { type: 'periodic', date: '2024-10-01', ref: 'Encounter/e' },
        }),
        'occupational',
      ),
    ).toMatchObject({ status: 'expired', validUntil: '2026-10-01' }));

  it('chest X-ray: valid 5 years; older → expired with the subtitle', () => {
    expect(row(healthy(), 'chest-xray')).toMatchObject({
      value: 'Normal',
      validUntil: '2030-01-10',
      status: 'valid',
    });
    expect(
      row(
        healthy({
          chestXray: { date: '2020-06-10', result: 'normal', source: 'sample', ref: 'x' },
        }),
        'chest-xray',
      ),
    ).toMatchObject({ sub: 'Older than 5 years', validUntil: '2025-06-10', status: 'expired' });
  });

  it('nothing recorded → "Not recorded" without status', () => {
    const r = rows(healthy({ lastExam: undefined, chestXray: undefined, hemoglobin: undefined }));
    for (const x of r) {
      expect(x.value, x.key).toBe('Not recorded');
      expect(x.status, x.key).toBe('none');
    }
  });

  it.each([
    ['no test', {}, 'required'],
    [
      'normal test of 11 months',
      {
        stressTest: {
          date: '2026-01-02',
          result: 'normal' as const,
          source: 'app' as const,
          ref: 'x',
        },
      },
      'none',
    ],
    [
      'abnormal test',
      {
        stressTest: {
          date: '2026-06-01',
          result: 'abnormal' as const,
          source: 'app' as const,
          ref: 'x',
        },
      },
      'required',
    ],
  ])('stress test at an extreme worksite, %s → %s', (_, extra, status) =>
    expect(
      row(
        healthy({
          exposure: { worksite: 'Cumbre Andina', altitude: 5520, extreme: true },
          ...extra,
        }),
        'stress-test',
      )?.status,
    ).toBe(status),
  );

  it('a stress test is not required below 5,500 m', () =>
    expect(row(healthy(), 'stress-test')).toMatchObject({ value: 'Not recorded', status: 'none' }));

  it('ECG, hemoglobin and PSQI show value and date without validity', () => {
    const extra = {
      ecg: {
        date: '2026-10-14',
        result: 'normal' as const,
        source: 'app' as const,
        ref: 'DiagnosticReport/ecg',
      },
      psqi: { value: 6, date: '2026-10-14' },
    };
    const r = rows(healthy({ hemoglobin: m(18.9, 'g/dL') }), extra);
    expect(r.slice(3).map((x) => [x.exam, x.value, x.date, x.validUntil, x.status])).toEqual([
      ['ECG', 'Normal', '2026-10-14', undefined, 'none'],
      ['Hemoglobin', '18.9 g/dL', '2026-10-01', undefined, 'none'],
      ['Sleep (PSQI)', '6 / 21', '2026-10-14', undefined, 'none'],
    ]);
  });
});
