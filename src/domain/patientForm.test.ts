import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import fixture from '../fhir/__fixtures__/synthea-patient.json';
import { RUN_SYSTEM } from '../fhir/profiles';
import { formValuesFromPatient, makePatientFormSchema, patientFormSchema } from './patientForm';

const today = new Date(2026, 5, 15);
const schema = makePatientFormSchema(today);
const valid = { given: 'Ana', family: 'Lopez', gender: 'female', birthDate: '1990-01-01' };

function messages(input: unknown): string[] {
  const r = schema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

describe('patientFormSchema', () => {
  it('accepts a minimal valid form and empty optionals', () => {
    expect(schema.safeParse(valid).success).toBe(true);
    expect(schema.safeParse({ ...valid, rut: '', phone: '', email: '' }).success).toBe(true);
  });
  it('trims names', () => {
    const r = schema.parse({ ...valid, given: '  Ana  ', family: ' Lopez ' });
    expect(r.given).toBe('Ana');
    expect(r.family).toBe('Lopez');
  });
  it('rejects empty and whitespace-only names', () => {
    expect(messages({ ...valid, given: '' })).toContain('Given name is required');
    expect(messages({ ...valid, given: '   ' })).toContain('Given name is required');
    expect(messages({ ...valid, family: '   ' })).toContain('Family name is required');
  });
  it('limits names to 100 characters', () => {
    expect(schema.safeParse({ ...valid, given: 'a'.repeat(100) }).success).toBe(true);
    expect(schema.safeParse({ ...valid, given: 'a'.repeat(101) }).success).toBe(false);
    expect(schema.safeParse({ ...valid, family: 'a'.repeat(101) }).success).toBe(false);
  });
  it('requires male or female', () => {
    expect(messages({ ...valid, gender: undefined })).toContain('Select Male or Female');
    expect(messages({ ...valid, gender: 'other' })).toContain('Select Male or Female');
    expect(messages({ ...valid, gender: '' })).toContain('Select Male or Female');
  });
  it('requires a birth date', () => {
    expect(messages({ ...valid, birthDate: '' })).toContain('Birth date is required');
    expect(messages({ ...valid, birthDate: undefined })).toContain('Birth date is required');
  });
  it('rejects malformed birth dates', () => {
    expect(messages({ ...valid, birthDate: '1990-02-30' })).toContain('Invalid birth date');
    expect(messages({ ...valid, birthDate: '01/01/1990' })).toContain('Invalid birth date');
  });
  it('accepts today and rejects tomorrow', () => {
    expect(schema.safeParse({ ...valid, birthDate: '2026-06-15' }).success).toBe(true);
    expect(messages({ ...valid, birthDate: '2026-06-16' })).toContain('Birth date cannot be in the future');
  });
  it('accepts exactly 120 years and rejects 121', () => {
    expect(schema.safeParse({ ...valid, birthDate: '1906-06-15' }).success).toBe(true);
    expect(messages({ ...valid, birthDate: '1905-06-15' })).toContain('Age cannot be over 120 years');
    expect(messages({ ...valid, birthDate: '1905-06-16' })).toEqual([]);
  });
  it('validates the RUT check digit', () => {
    expect(schema.safeParse({ ...valid, rut: '15.236.327-3' }).success).toBe(true);
    expect(messages({ ...valid, rut: '15236327-K' })).toContain('Invalid RUT check digit');
    expect(messages({ ...valid, rut: 'abc' })).toContain('Invalid RUT check digit');
  });
  it('validates phone', () => {
    for (const ok of ['+56 9 1234 5678', '(02) 2345-6789', '1234567']) {
      expect(schema.safeParse({ ...valid, phone: ok }).success).toBe(true);
    }
    for (const bad of ['123456', 'abcdefgh', '1'.repeat(21)]) {
      expect(messages({ ...valid, phone: bad })).toContain('Invalid phone number');
    }
  });
  it('validates email', () => {
    expect(schema.safeParse({ ...valid, email: 'a@b.cl' }).success).toBe(true);
    expect(messages({ ...valid, email: 'nope' })).toContain('Invalid email address');
  });
  it('default schema uses the real date', () => {
    expect(patientFormSchema.safeParse(valid).success).toBe(true);
    expect(patientFormSchema.safeParse({ ...valid, birthDate: '2999-01-01' }).success).toBe(false);
  });
});

describe('formValuesFromPatient', () => {
  it('maps the Synthea fixture, forcing a gender choice only for other/unknown', () => {
    const v = formValuesFromPatient(fixture as unknown as Patient);
    expect(v).toMatchObject({
      given: 'Paul Francisco',
      family: 'Tremblay',
      gender: 'male',
      birthDate: '1977-09-04',
      phone: '555-481-6102',
    });
    expect(v.rut).toBeUndefined();
    expect(v.email).toBeUndefined();
  });
  it('gender other/unknown/missing becomes undefined', () => {
    for (const gender of ['other', 'unknown', undefined] as const) {
      expect(formValuesFromPatient({ resourceType: 'Patient', gender }).gender).toBeUndefined();
    }
  });
  it('formats the RUT and picks the first phone/email', () => {
    const p: Patient = {
      resourceType: 'Patient',
      identifier: [{ system: RUN_SYSTEM, value: '15236327-3' }],
      telecom: [
        { system: 'email', value: 'a@b.cl' },
        { system: 'phone', value: '1111111' },
        { system: 'phone', value: '2222222' },
        { system: 'email', value: 'c@d.cl' },
      ],
    };
    const v = formValuesFromPatient(p);
    expect(v.rut).toBe('15.236.327-3');
    expect(v.phone).toBe('1111111');
    expect(v.email).toBe('a@b.cl');
  });
});
