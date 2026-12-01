import { describe, expect, it } from 'vitest';
import {
  assignmentHistoryFilter,
  currentAssignmentParams,
  enrolledAtWorksiteFilter,
  enrolledCountParams,
  homeSummaryParams,
  localToday,
  organizationsFilter,
  patientByRutParams,
  worksitesFilter,
} from './occupationalSearch';
import { COMPANY_RUT_SYSTEM, RUN_SYSTEM, WORKSITE_IDENTIFIER_SYSTEM } from './profiles';
import { PROJECT_TAG_SYSTEM } from './tags';

const OCC = 'http://loinc.org|11341-5';

describe('occupational searches', () => {
  it('formats today in local time', () => {
    expect(localToday(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01');
  });

  it('finds the current assignment with date=gt today, two rows', () => {
    expect(currentAssignmentParams('p1', '2026-12-01')).toEqual({
      subject: 'Patient/p1',
      code: OCC,
      date: 'gt2026-12-01',
      _sort: '-date',
      _count: '2',
    });
    expect(assignmentHistoryFilter('p1')).toEqual({ subject: 'Patient/p1', code: OCC });
  });

  it('searches worksites and companies by their identifier system', () => {
    expect(worksitesFilter()).toEqual({ identifier: `${WORKSITE_IDENTIFIER_SYSTEM}|` });
    expect(organizationsFilter()).toEqual({ identifier: `${COMPANY_RUT_SYSTEM}|` });
  });

  it('finds and counts current assignments at a worksite by focus', () => {
    expect(enrolledAtWorksiteFilter('l1', '2026-12-01')).toEqual({
      code: OCC,
      focus: 'Location/l1',
      date: 'gt2026-12-01',
    });
    expect(enrolledCountParams('l1', '2026-12-01')._summary).toBe('count');
  });

  it('counts worksites and app enrollments for the Home card', () => {
    const s = homeSummaryParams('2026-12-01');
    expect(s.worksites).toEqual({
      identifier: `${WORKSITE_IDENTIFIER_SYSTEM}|`,
      _summary: 'count',
    });
    expect(s.enrolled).toEqual({
      code: OCC,
      date: 'gt2026-12-01',
      _tag: `${PROJECT_TAG_SYSTEM}|app`,
      _summary: 'count',
    });
  });

  it('looks a patient up by RUT', () => {
    expect(patientByRutParams('12345678-5')).toEqual({
      identifier: `${RUN_SYSTEM}|12345678-5`,
      _count: '1',
    });
  });
});
