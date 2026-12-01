/**
 * Clinical code catalog (data-model.md, CodeConcept). Every new clinical code goes here and must
 * pass `npm run validate-codes`.
 */

export const SYSTEM_LOINC = 'http://loinc.org';
export const SYSTEM_SNOMED = 'http://snomed.info/sct';
export const SYSTEM_RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
export const SYSTEM_ATC = 'http://www.whocc.no/atc';

export const ALLOWED_SYSTEMS = [SYSTEM_LOINC, SYSTEM_SNOMED, SYSTEM_RXNORM, SYSTEM_ATC] as const;
export type CodeSystem = (typeof ALLOWED_SYSTEMS)[number];

export const CODE_GROUPS = ['vital-sign', 'laboratory', 'condition', 'medication'] as const;
export type CodeGroup = (typeof CODE_GROUPS)[number];

export interface CodeRef {
  system: CodeSystem;
  code: string;
}

export interface CodeConcept {
  /** Unique identifier, e.g. `spo2`. */
  key: string;
  group: CodeGroup;
  system: CodeSystem;
  /** Primary code, used by the forms. */
  code: string;
  display: string;
  /** Codes accepted when reading; includes the primary one. */
  equivalents: CodeRef[];
  /** UCUM unit (vital signs and laboratory). */
  unit?: string;
}

const loinc = (code: string): CodeRef => ({ system: SYSTEM_LOINC, code });

function measured(
  group: 'vital-sign' | 'laboratory',
  key: string,
  code: string,
  display: string,
  unit: string,
  extra: string[] = [],
): CodeConcept {
  return {
    key,
    group,
    system: SYSTEM_LOINC,
    code,
    display,
    equivalents: [loinc(code), ...extra.map(loinc)],
    unit,
  };
}

function condition(key: string, code: string, display: string): CodeConcept {
  return {
    key,
    group: 'condition',
    system: SYSTEM_SNOMED,
    code,
    display,
    equivalents: [{ system: SYSTEM_SNOMED, code }],
  };
}

function medication(key: string, rxnorm: string, display: string, atc: string): CodeConcept {
  return {
    key,
    group: 'medication',
    system: SYSTEM_RXNORM,
    code: rxnorm,
    display,
    equivalents: [
      { system: SYSTEM_RXNORM, code: rxnorm },
      { system: SYSTEM_ATC, code: atc },
    ],
  };
}

const vital = (key: string, code: string, display: string, unit: string, extra?: string[]) =>
  measured('vital-sign', key, code, display, unit, extra);
const laboratory = (key: string, code: string, display: string, unit: string, extra?: string[]) =>
  measured('laboratory', key, code, display, unit, extra);

export const CODE_CATALOG: readonly CodeConcept[] = [
  // Vital signs
  vital('blood-pressure', '85354-9', 'Blood pressure panel with all children optional', 'mm[Hg]'),
  vital('systolic-bp', '8480-6', 'Systolic blood pressure', 'mm[Hg]'),
  vital('diastolic-bp', '8462-4', 'Diastolic blood pressure', 'mm[Hg]'),
  vital('heart-rate', '8867-4', 'Heart rate', '/min'),
  vital('body-temperature', '8310-5', 'Body temperature', 'Cel'),
  vital('respiratory-rate', '9279-1', 'Respiratory rate', '/min'),
  vital('spo2', '2708-6', 'Oxygen saturation in Arterial blood', '%', ['59408-5']),
  vital('body-height', '8302-2', 'Body height', 'cm'),
  vital('body-weight', '29463-7', 'Body weight', 'kg'),
  vital('bmi', '39156-5', 'Body mass index (BMI) [Ratio]', 'kg/m2'),

  // Laboratory
  laboratory('hemoglobin', '718-7', 'Hemoglobin [Mass/volume] in Blood', 'g/dL'),
  laboratory('hematocrit', '4544-3', 'Hematocrit [Volume Fraction] of Blood by Automated count', '%'),
  laboratory('glucose', '2345-7', 'Glucose [Mass/volume] in Serum or Plasma', 'mg/dL', ['2339-0']),
  laboratory('creatinine', '2160-0', 'Creatinine [Mass/volume] in Serum or Plasma', 'mg/dL', [
    '38483-4',
  ]),
  laboratory('hba1c', '4548-4', 'Hemoglobin A1c/Hemoglobin.total in Blood', '%'),
  laboratory('total-cholesterol', '2093-3', 'Cholesterol [Mass/volume] in Serum or Plasma', 'mg/dL'),
  laboratory(
    'hdl-cholesterol',
    '2085-9',
    'Cholesterol in HDL [Mass/volume] in Serum or Plasma',
    'mg/dL',
  ),
  laboratory(
    'ldl-cholesterol',
    '13457-7',
    'Cholesterol in LDL [Mass/volume] in Serum or Plasma by calculation',
    'mg/dL',
    ['18262-6'],
  ),
  laboratory('triglycerides', '2571-8', 'Triglyceride [Mass/volume] in Serum or Plasma', 'mg/dL'),

  // Conditions (SNOMED CT)
  condition('hypertension', '38341003', 'Hypertensive disorder'),
  condition('essential-hypertension', '59621000', 'Essential hypertension'),
  condition('diabetes-type-2', '44054006', 'Type 2 diabetes mellitus'),
  condition('sleep-apnea', '73430006', 'Sleep apnea'),
  condition('obstructive-sleep-apnea', '78275009', 'Obstructive sleep apnea syndrome'),
  condition('pregnancy', '77386006', 'Pregnancy'),
  condition('heart-failure', '84114007', 'Heart failure'),
  condition('epilepsy', '84757009', 'Epilepsy'),
  condition('anemia', '271737000', 'Anemia'),
  condition('obesity', '414916001', 'Obesity'),
  // Synthea tags these "(finding)" but they are clinically relevant: shown with the diseases
  // in the patient chart (spec 003, research R5).
  condition('prediabetes', '714628002', 'Prediabetes'),
  condition('chronic-pain', '82423001', 'Chronic pain'),
  condition('chronic-neck-pain', '1121000119107', 'Chronic neck pain'),
  condition('chronic-low-back-pain', '278860009', 'Chronic low back pain'),

  // Medications present in the Synthea data: RxNorm (primary) + ATC (equivalent)
  medication('lisinopril', '314076', 'lisinopril 10 MG Oral Tablet', 'C09AA03'),
  medication('amlodipine', '308136', 'amlodipine 2.5 MG Oral Tablet', 'C08CA01'),
  medication(
    'metoprolol-succinate',
    '866412',
    '24 HR metoprolol succinate 100 MG Extended Release Oral Tablet',
    'C07AB02',
  ),
  medication('simvastatin', '312961', 'simvastatin 20 MG Oral Tablet', 'C10AA01'),
  medication('hydrochlorothiazide', '310798', 'hydrochlorothiazide 25 MG Oral Tablet', 'C03AA03'),
];

export function conceptByKey(key: string): CodeConcept | undefined {
  return CODE_CATALOG.find((c) => c.key === key);
}

/** `system|code` tokens for FHIR token searches (all equivalents of the concept). */
export function codesFor(key: string): string[] {
  const concept = conceptByKey(key);
  return concept ? concept.equivalents.map((e) => `${e.system}|${e.code}`) : [];
}
