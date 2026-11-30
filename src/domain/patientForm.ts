import type { Patient } from 'fhir/r4';
import { z } from 'zod';
import { ageInYears, patientRut } from './patient';
import { formatRut, isValidRut } from './rut';

export type PatientFormValues = {
  given: string;
  family: string;
  gender: 'male' | 'female';
  birthDate: string; // YYYY-MM-DD
  rut?: string;
  phone?: string;
  email?: string;
};

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRealDate(s: string): boolean {
  const m = ISO_DATE_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

const emailCheck = z.email();

/** Builds the form schema relative to a given "today" (injectable for tests). */
export function makePatientFormSchema(today: Date | (() => Date)) {
  return z.object({
    given: z.string().trim().min(1, 'Given name is required').max(100, 'Given name is too long'),
    family: z.string().trim().min(1, 'Family name is required').max(100, 'Family name is too long'),
    gender: z.enum(['male', 'female'], { error: 'Select Male or Female' }),
    birthDate: z
      .string({ error: 'Birth date is required' })
      .min(1, 'Birth date is required')
      .superRefine((value, ctx) => {
        if (!isRealDate(value)) {
          ctx.addIssue({ code: 'custom', message: 'Invalid birth date' });
          return;
        }
        const age = ageInYears(value, typeof today === 'function' ? today() : today);
        if (age === undefined) {
          ctx.addIssue({ code: 'custom', message: 'Birth date cannot be in the future' });
        } else if (age > 120) {
          ctx.addIssue({ code: 'custom', message: 'Age cannot be over 120 years' });
        }
      }),
    rut: z
      .string()
      .optional()
      .refine((v) => v === undefined || v.trim() === '' || isValidRut(v), 'Invalid RUT check digit'),
    phone: z
      .string()
      .optional()
      .refine((v) => v === undefined || v.trim() === '' || PHONE_RE.test(v.trim()), 'Invalid phone number'),
    email: z
      .string()
      .optional()
      .refine(
        (v) => v === undefined || v.trim() === '' || emailCheck.safeParse(v.trim()).success,
        'Invalid email address',
      ),
  });
}

export const patientFormSchema = makePatientFormSchema(() => new Date());

/** Values to preload the edit form. Other/unknown gender is left undefined to force a choice. */
export function formValuesFromPatient(p: Patient): Partial<PatientFormValues> {
  const name = p.name?.find((n) => n.use === 'official') ?? p.name?.[0];
  const rut = patientRut(p);
  const phone = p.telecom?.find((t) => t.system === 'phone')?.value;
  const email = p.telecom?.find((t) => t.system === 'email')?.value;
  const values: Partial<PatientFormValues> = {
    given: (name?.given ?? []).join(' '),
    family: name?.family ?? '',
    gender: p.gender === 'male' || p.gender === 'female' ? p.gender : undefined,
    birthDate: p.birthDate ?? '',
  };
  if (rut) values.rut = formatRut(rut);
  if (phone) values.phone = phone;
  if (email) values.email = email;
  return values;
}
