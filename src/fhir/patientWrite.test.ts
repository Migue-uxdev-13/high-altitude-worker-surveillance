import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import type { PatientFormValues } from '../domain/patientForm';
import fixture from './__fixtures__/synthea-patient.json';
import { applyPatientForm, newPatientFromForm } from './patientWrite';
import { CL_CORE_DNI_TYPE, RUN_SYSTEM } from './profiles';
import { projectTag } from './tags';

const synthea = fixture as unknown as Patient;

const base: PatientFormValues = {
  given: 'Ana  Maria',
  family: ' Lopez ',
  gender: 'female',
  birthDate: '1990-01-01',
};

describe('newPatientFromForm', () => {
  it('builds a minimal patient and omits empty optionals', () => {
    const p = newPatientFromForm({ ...base, rut: '', phone: '', email: '' });
    expect(p).toEqual({
      resourceType: 'Patient',
      active: true,
      meta: { tag: [projectTag('app')] },
      name: [{ use: 'official', family: 'Lopez', given: ['Ana', 'Maria'] }],
      gender: 'female',
      birthDate: '1990-01-01',
    });
  });
  it('adds normalized RUT, phone and email', () => {
    const p = newPatientFromForm({ ...base, rut: '15.236.327-3', phone: '+56 9 1234 5678', email: 'a@b.cl' });
    expect(p.identifier).toEqual([
      { use: 'official', type: { coding: [CL_CORE_DNI_TYPE] }, system: RUN_SYSTEM, value: '15236327-3' },
    ]);
    expect(p.telecom).toEqual([
      { system: 'phone', value: '+56 9 1234 5678', use: 'mobile' },
      { system: 'email', value: 'a@b.cl', use: 'home' },
    ]);
  });
});

describe('applyPatientForm', () => {
  const current: PatientFormValues = {
    given: 'Paul Francisco',
    family: 'Tremblay',
    gender: 'male',
    birthDate: '1977-09-04',
    phone: '555-481-6102',
  };

  it('is a no-op on the fixture when values are unchanged (round trip)', () => {
    expect(applyPatientForm(synthea, current)).toEqual(synthea);
  });

  it('does not mutate the original', () => {
    const snapshot = structuredClone(synthea);
    const out = applyPatientForm(synthea, {
      ...current,
      given: 'X',
      rut: '15236327-3',
      phone: '',
      email: 'a@b.cl',
    });
    expect(synthea).toEqual(snapshot);
    expect(out).not.toBe(synthea);
    expect(out.name).not.toBe(synthea.name);
  });

  it('changes name keeping prefix, and preserves unmanaged data', () => {
    const out = applyPatientForm(synthea, { ...current, given: 'Pablo', family: 'Tremble', gender: 'female', birthDate: '1980-01-02' });
    expect(out.name).toEqual([{ use: 'official', family: 'Tremble', given: ['Pablo'], prefix: ['Mr.'] }]);
    expect(out.gender).toBe('female');
    expect(out.birthDate).toBe('1980-01-02');
    const strip = (p: Patient) => {
      const { name, gender, birthDate, ...rest } = p;
      void name; void gender; void birthDate;
      return rest;
    };
    expect(strip(out)).toEqual(strip(synthea));
    expect(out.extension).toHaveLength(7);
    expect(out.identifier).toHaveLength(6);
  });

  it('keeps suffix, period and other names; edits the official one', () => {
    const p: Patient = {
      resourceType: 'Patient',
      name: [
        { use: 'maiden', family: 'Old', given: ['A'] },
        { use: 'official', family: 'F', given: ['G'], suffix: ['Jr'], period: { start: '2000' } },
      ],
    };
    const out = applyPatientForm(p, { ...base, given: 'New', family: 'Name' });
    expect(out.name?.[0]).toEqual(p.name?.[0]);
    expect(out.name?.[1]).toEqual({
      use: 'official',
      family: 'Name',
      given: ['New'],
      suffix: ['Jr'],
      period: { start: '2000' },
    });
  });

  it('edits the first name when none is official, and adds one when none exist', () => {
    const p: Patient = { resourceType: 'Patient', name: [{ use: 'usual', family: 'F', given: ['G'] }] };
    expect(applyPatientForm(p, base).name).toEqual([{ use: 'usual', family: 'Lopez', given: ['Ana', 'Maria'] }]);
    expect(applyPatientForm({ resourceType: 'Patient' }, base).name).toEqual([
      { use: 'official', family: 'Lopez', given: ['Ana', 'Maria'] },
    ]);
  });

  describe('RUT', () => {
    it('adds, changes and removes only the RUN identifier', () => {
      const added = applyPatientForm(synthea, { ...current, rut: '15.236.327-3' });
      expect(added.identifier).toHaveLength(7);
      expect(added.identifier?.slice(0, 6)).toEqual(synthea.identifier);
      expect(added.identifier?.[6]).toEqual({
        use: 'official',
        type: { coding: [CL_CORE_DNI_TYPE] },
        system: RUN_SYSTEM,
        value: '15236327-3',
      });

      const changed = applyPatientForm(added, { ...current, rut: '10000013-K' });
      expect(changed.identifier).toHaveLength(7);
      expect(changed.identifier?.[6]?.value).toBe('10000013-K');
      expect(changed.identifier?.[6]?.type).toEqual({ coding: [CL_CORE_DNI_TYPE] });

      const removed = applyPatientForm(changed, { ...current, rut: '' });
      expect(removed).toEqual(synthea);
      expect(applyPatientForm(changed, current).identifier).toEqual(synthea.identifier);
    });
    it('drops the identifier key when the RUT was the only identifier', () => {
      const p = newPatientFromForm({ ...base, rut: '15236327-3' });
      expect(applyPatientForm(p, { ...base, rut: '' })).not.toHaveProperty('identifier');
    });
  });

  describe('phone and email', () => {
    it('changes the first phone only', () => {
      const p: Patient = {
        resourceType: 'Patient',
        telecom: [
          { system: 'phone', value: '1111111', use: 'work' },
          { system: 'phone', value: '2222222' },
          { system: 'fax', value: '3' },
        ],
      };
      const out = applyPatientForm(p, { ...base, phone: '9999999' });
      expect(out.telecom).toEqual([
        { system: 'phone', value: '9999999', use: 'work' },
        { system: 'phone', value: '2222222' },
        { system: 'fax', value: '3' },
      ]);
    });
    it('adds, changes and removes phone and email', () => {
      const added = applyPatientForm(synthea, { ...current, phone: '', email: 'a@b.cl' });
      expect(added.telecom).toEqual([{ system: 'email', value: 'a@b.cl', use: 'home' }]);

      const both = applyPatientForm(added, { ...current, phone: '+56 9 1234 5678', email: 'c@d.cl' });
      expect(both.telecom).toEqual([
        { system: 'email', value: 'c@d.cl', use: 'home' },
        { system: 'phone', value: '+56 9 1234 5678', use: 'mobile' },
      ]);

      const noEmail = applyPatientForm(both, { ...current, phone: '+56 9 1234 5678', email: '' });
      expect(noEmail.telecom).toEqual([{ system: 'phone', value: '+56 9 1234 5678', use: 'mobile' }]);

      const none = applyPatientForm(noEmail, { ...current, phone: '', email: '' });
      expect(none).not.toHaveProperty('telecom');
    });
  });
});
