import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { PATIENT_ARCHIVE_EXT, RUN_SYSTEM } from '../fhir/profiles';
import fixture from '../fhir/__fixtures__/synthea-patient.json';
import {
  ageInYears,
  archiveInfo,
  displayName,
  genderLabel,
  isArchived,
  patientRut,
} from './patient';

const synthea = fixture as unknown as Patient;

describe('displayName', () => {
  it('uses the official name', () => {
    const p: Patient = {
      resourceType: 'Patient',
      name: [
        { use: 'usual', given: ['Pepe'], family: 'X' },
        { use: 'official', given: ['Ana', 'Maria'], family: 'Lopez' },
      ],
    };
    expect(displayName(p)).toBe('Ana Maria Lopez');
  });
  it('falls back to the first name', () => {
    const p: Patient = { resourceType: 'Patient', name: [{ use: 'usual', given: ['Pepe'], family: 'X' }] };
    expect(displayName(p)).toBe('Pepe X');
  });
  it('handles family-only and missing names', () => {
    expect(displayName({ resourceType: 'Patient', name: [{ family: 'Solo' }] })).toBe('Solo');
    expect(displayName({ resourceType: 'Patient' })).toBe('Unnamed patient');
    expect(displayName({ resourceType: 'Patient', name: [{}] })).toBe('Unnamed patient');
  });
  it('ignores the prefix on the Synthea fixture', () => {
    expect(displayName(synthea)).toBe('Paul Francisco Tremblay');
  });
});

describe('ageInYears', () => {
  const today = new Date(2026, 5, 15);
  it('counts completed years', () => {
    expect(ageInYears('2000-06-15', today)).toBe(26);
    expect(ageInYears('2000-06-16', today)).toBe(25);
    expect(ageInYears('2000-05-16', today)).toBe(26);
    expect(ageInYears('2026-06-15', today)).toBe(0);
  });
  it('returns undefined for missing, invalid or future dates', () => {
    expect(ageInYears(undefined, today)).toBeUndefined();
    expect(ageInYears('', today)).toBeUndefined();
    expect(ageInYears('nope', today)).toBeUndefined();
    expect(ageInYears('2026-02-30', today)).toBeUndefined();
    expect(ageInYears('2026-06-16', today)).toBeUndefined();
  });
  it('accepts partial FHIR dates', () => {
    expect(ageInYears('2000', today)).toBe(26);
  });
  it('defaults today to now', () => {
    expect(ageInYears('1900-01-01')).toBeGreaterThan(100);
  });
});

describe('genderLabel', () => {
  it('maps every value', () => {
    expect(genderLabel('male')).toBe('Male');
    expect(genderLabel('female')).toBe('Female');
    expect(genderLabel('other')).toBe('Other');
    expect(genderLabel('unknown')).toBe('Unknown');
    expect(genderLabel(undefined)).toBe('Unknown');
  });
});

describe('patientRut', () => {
  it('finds the RUN identifier', () => {
    const p: Patient = {
      resourceType: 'Patient',
      identifier: [{ system: 'other', value: 'x' }, { system: RUN_SYSTEM, value: '15236327-3' }],
    };
    expect(patientRut(p)).toBe('15236327-3');
  });
  it('is undefined without RUN (Synthea fixture)', () => {
    expect(patientRut(synthea)).toBeUndefined();
  });
});

describe('isArchived', () => {
  it('only active === false is archived', () => {
    expect(isArchived({ resourceType: 'Patient', active: false })).toBe(true);
    expect(isArchived({ resourceType: 'Patient', active: true })).toBe(false);
    expect(isArchived({ resourceType: 'Patient' })).toBe(false);
  });
});

describe('archiveInfo', () => {
  it('reads date and reason', () => {
    const p: Patient = {
      resourceType: 'Patient',
      extension: [
        {
          url: PATIENT_ARCHIVE_EXT,
          extension: [
            { url: 'date', valueDateTime: '2026-01-01T00:00:00.000Z' },
            { url: 'reason', valueString: 'moved' },
          ],
        },
      ],
    };
    expect(archiveInfo(p)).toEqual({ date: '2026-01-01T00:00:00.000Z', reason: 'moved' });
  });
  it('omits a missing reason', () => {
    const p: Patient = {
      resourceType: 'Patient',
      extension: [{ url: PATIENT_ARCHIVE_EXT, extension: [{ url: 'date', valueDateTime: 'd' }] }],
    };
    expect(archiveInfo(p)).toEqual({ date: 'd' });
  });
  it('is undefined without the extension', () => {
    expect(archiveInfo(synthea)).toBeUndefined();
  });
});
