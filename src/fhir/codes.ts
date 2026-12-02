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

export const CODE_GROUPS = [
  'vital-sign',
  'laboratory',
  'condition',
  'medication',
  'study',
  'result',
  'social-history',
  'smoking',
] as const;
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

function coded(
  group: 'study' | 'result' | 'social-history' | 'smoking',
  system: CodeSystem,
  key: string,
  code: string,
  display: string,
): CodeConcept {
  return { key, group, system, code, display, equivalents: [{ system, code }] };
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
  laboratory(
    'hematocrit',
    '4544-3',
    'Hematocrit [Volume Fraction] of Blood by Automated count',
    '%',
  ),
  laboratory('glucose', '2345-7', 'Glucose [Mass/volume] in Serum or Plasma', 'mg/dL', ['2339-0']),
  laboratory('creatinine', '2160-0', 'Creatinine [Mass/volume] in Serum or Plasma', 'mg/dL', [
    '38483-4',
  ]),
  laboratory('hba1c', '4548-4', 'Hemoglobin A1c/Hemoglobin.total in Blood', '%'),
  laboratory(
    'total-cholesterol',
    '2093-3',
    'Cholesterol [Mass/volume] in Serum or Plasma',
    'mg/dL',
  ),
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
  // Closed list of the clinical data entry (spec 005, research R7)
  condition('diabetes', '73211009', 'Diabetes mellitus'),
  condition('arrhythmia', '698247007', 'Cardiac arrhythmia'),
  condition('hape', '233707008', 'High altitude pulmonary edema'),
  condition('hace', '230762003', 'High altitude cerebral edema'),
  condition('polycythemia', '127062003', 'Erythrocytosis'),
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
  // Curated list of the clinical data entry (spec 005, research R7)
  medication('losartan', '979492', 'losartan potassium 50 MG Oral Tablet', 'C09CA01'),
  medication('enalapril', '858817', 'enalapril maleate 10 MG Oral Tablet', 'C09AA02'),
  medication('atorvastatin', '617310', 'atorvastatin 20 MG Oral Tablet', 'C10AA05'),
  medication('metformin', '861007', 'metformin hydrochloride 500 MG Oral Tablet', 'A10BA02'),
  medication('acetazolamide', '197304', 'acetazolamide 250 MG Oral Tablet', 'S01EC01'),
  // Antihypertensive present in the Synthea data, outside the curated list (spec 007, research R2)
  medication('verapamil', '897685', 'verapamil hydrochloride 80 MG Oral Tablet [Calan]', 'C08DA01'),

  // Studies (DiagnosticReport.code) and their coded result (conclusionCode)
  coded('study', SYSTEM_LOINC, 'ecg', '11524-6', 'EKG study'),
  coded('study', SYSTEM_LOINC, 'chest-xray', '30745-4', 'XR Chest Views'),
  coded('study', SYSTEM_LOINC, 'stress-test', '18752-6', 'Exercise stress test study'),
  coded('result', SYSTEM_SNOMED, 'normal', '17621005', 'Normal'),
  coded('result', SYSTEM_SNOMED, 'abnormal', '263654008', 'Abnormal'),

  // Smoking status (Framingham input, D27): LOINC question + SNOMED answers
  coded('social-history', SYSTEM_LOINC, 'smoking-status', '72166-2', 'Tobacco smoking status'),
  // Occupational exposure (spec 006, research R7)
  coded('social-history', SYSTEM_LOINC, 'occupation-history', '11341-5', 'History of Occupation'),
  coded('social-history', SYSTEM_LOINC, 'work-schedule', '74159-5', 'Work schedule NIOSH'),
  coded('smoking', SYSTEM_SNOMED, 'current-smoker', '77176002', 'Smoker'),
  coded('smoking', SYSTEM_SNOMED, 'former-smoker', '8517006', 'Ex-smoker'),
  coded('smoking', SYSTEM_SNOMED, 'never-smoker', '266919005', 'Never smoked tobacco'),
];

/**
 * The 12 conditions offered by "Add condition" (spec 005 FR-018), in display order. `matches` are
 * the catalog keys that count as "already recorded as active" (FR-020, research R7).
 */
export const CONDITION_OPTIONS: readonly {
  key: string;
  label: string;
  matches: readonly string[];
}[] = [
  {
    key: 'hypertension',
    label: 'Hypertension',
    matches: ['hypertension', 'essential-hypertension'],
  },
  { key: 'diabetes', label: 'Diabetes mellitus', matches: ['diabetes', 'diabetes-type-2'] },
  { key: 'sleep-apnea', label: 'Sleep apnea', matches: ['sleep-apnea', 'obstructive-sleep-apnea'] },
  { key: 'pregnancy', label: 'Pregnancy', matches: ['pregnancy'] },
  { key: 'heart-failure', label: 'Heart failure', matches: ['heart-failure'] },
  { key: 'arrhythmia', label: 'Cardiac arrhythmia', matches: ['arrhythmia'] },
  { key: 'epilepsy', label: 'Epilepsy', matches: ['epilepsy'] },
  { key: 'hape', label: 'HAPE', matches: ['hape'] },
  { key: 'hace', label: 'HACE', matches: ['hace'] },
  { key: 'anemia', label: 'Anemia', matches: ['anemia'] },
  { key: 'polycythemia', label: 'Polycythemia', matches: ['polycythemia'] },
  { key: 'obesity', label: 'Obesity', matches: ['obesity'] },
];

/** The curated medications of "Add medication" by class (spec 005 FR-021, D10). */
export const MEDICATION_GROUPS: readonly {
  group: string;
  items: readonly { key: string; label: string }[];
}[] = [
  {
    group: 'Antihypertensives',
    items: [
      { key: 'losartan', label: 'Losartan' },
      { key: 'enalapril', label: 'Enalapril' },
      { key: 'amlodipine', label: 'Amlodipine' },
    ],
  },
  { group: 'Lipid-lowering', items: [{ key: 'atorvastatin', label: 'Atorvastatin' }] },
  { group: 'Antidiabetics', items: [{ key: 'metformin', label: 'Metformin' }] },
  { group: 'Acetazolamide', items: [{ key: 'acetazolamide', label: 'Acetazolamide' }] },
  {
    group: 'Other',
    items: [
      { key: 'lisinopril', label: 'Lisinopril' },
      { key: 'metoprolol-succinate', label: 'Metoprolol' },
      { key: 'simvastatin', label: 'Simvastatin' },
      { key: 'hydrochlorothiazide', label: 'Hydrochlorothiazide' },
    ],
  },
];

export function conceptByKey(key: string): CodeConcept | undefined {
  return CODE_CATALOG.find((c) => c.key === key);
}

/** `system|code` tokens for FHIR token searches (all equivalents of the concept). */
export function codesFor(key: string): string[] {
  const concept = conceptByKey(key);
  return concept ? concept.equivalents.map((e) => `${e.system}|${e.code}`) : [];
}
