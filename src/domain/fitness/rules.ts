import dayjs from 'dayjs';
import { cockcroftGault } from '../cockcroftGault';
import { ageAt } from '../validity';
import { CONTRAINDICATIONS } from './catalog';
import type {
  ConditionFact,
  ConditionGroup,
  FitnessSnapshot,
  Measured,
  MedicationClass,
  Reason,
  ReasonValue,
} from './types';

/**
 * Rules of the traffic light (spec 007 FR-003 to FR-009, contracts/fitness-engine.md). Cut-offs
 * from the MINSAL technical guide §8.6 (brief §3.2): ">" and "<" are strict, "≥" includes.
 * Each rule is pure: (snapshot, today) → reasons. Validity reasons live in validity.ts.
 */

type Rule = (s: FitnessSnapshot, today: string) => Reason[];

const HB_HIGH = { male: 18.5, female: 17.5 } as const;
const HB_LOW = { male: 12, female: 11 } as const;
const BMI_MAX = 35;
const BMI_STRESS_MIN = 30;
const FRAMINGHAM_HIGH = 10;
const FRAMINGHAM_STRESS_MIN = 6;
const HBA1C_MAX = 7;
const CLEARANCE_MIN = 60;
const TRIGLYCERIDES_MAX = 500;
const SYSTOLIC_MAX = 139;
const DIASTOLIC_MAX = 89;
const FRAMINGHAM_AGES = [35, 74] as const;
const OUTDATED_MONTHS = 12;

export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
const day = (iso: string) => iso.slice(0, 10);

function value(label: string, m: Measured): ReasonValue {
  return {
    label,
    value: fmt(m.value),
    unit: m.unit,
    date: day(m.date),
    source: m.source,
    ref: m.ref,
    encounter: m.encounter,
  };
}

const hasClass = (s: FitnessSnapshot, c: MedicationClass) => s.medicationClasses.includes(c);
const confirmed = (s: FitnessSnapshot, g: ConditionGroup) =>
  s.conditions.find((c) => c.group === g && c.confirmed);

/** A normal exercise stress test of 1 year or less (research R5). */
export function hasNormalStressTest(s: FitnessSnapshot, today: string): boolean {
  const t = s.stressTest;
  if (!t || t.result !== 'normal') return false;
  return !dayjs(today).isAfter(dayjs(day(t.date)).add(1, 'year'), 'day');
}

/** Older than 12 months: today is after date + 12 months (R9). */
export function isOutdated(date: string, today: string): boolean {
  return dayjs(today).isAfter(dayjs(day(date)).add(OUTDATED_MONTHS, 'month'), 'day');
}

function bpValue(s: FitnessSnapshot): ReasonValue | undefined {
  const bp = s.bloodPressure;
  if (!bp) return undefined;
  return {
    label: 'Blood pressure',
    value: `${bp.systolic ?? '–'}/${bp.diastolic ?? '–'}`,
    unit: 'mm[Hg]',
    date: day(bp.date),
    source: bp.source,
    ref: bp.ref,
  };
}

const bpText = (s: FitnessSnapshot) =>
  `${s.bloodPressure?.systolic ?? '–'}/${s.bloodPressure?.diastolic ?? '–'} mm Hg`;

/** Systolic > 139 or diastolic > 89, with whichever component exists. */
export function isBpHigh(s: FitnessSnapshot): boolean {
  const bp = s.bloodPressure;
  return (bp?.systolic ?? 0) > SYSTOLIC_MAX || (bp?.diastolic ?? 0) > DIASTOLIC_MAX;
}

const conditionValue = (c: ConditionFact): ReasonValue => ({
  label: 'Condition',
  value: c.name,
  date: c.date ? day(c.date) : undefined,
  source: c.source,
  ref: c.ref,
});

const sexLabel = (sex: 'male' | 'female') => sex;

export const hemoglobinRules: Rule = (s) => {
  const hb = s.hemoglobin;
  if (!hb || s.sex === 'unknown') return [];
  const high = HB_HIGH[s.sex];
  const low = HB_LOW[s.sex];
  if (hb.value > high)
    return [
      {
        rule: 'hb-high',
        color: 'red',
        classification: 'transitory',
        text: `Hemoglobin ${fmt(hb.value)} g/dL above ${high} (${sexLabel(s.sex)}): polycythemia`,
        values: [value('Hemoglobin', hb)],
      },
    ];
  if (hb.value < low)
    return [
      {
        rule: 'hb-low',
        color: 'red',
        classification: 'transitory',
        text: `Hemoglobin ${fmt(hb.value)} g/dL below ${low} (${sexLabel(s.sex)}): anemia`,
        values: [value('Hemoglobin', hb)],
      },
    ];
  return [];
};

export const bmiHigh: Rule = (s) =>
  s.bmi && s.bmi.value > BMI_MAX
    ? [
        {
          rule: 'bmi-high',
          color: 'red',
          classification: 'transitory',
          text: `BMI ${fmt(s.bmi.value)} above ${BMI_MAX}`,
          values: [value('BMI', s.bmi)],
        },
      ]
    : [];

export const framinghamHigh: Rule = (s, today) => {
  const f = s.framingham;
  if (!f || f.value < FRAMINGHAM_HIGH) return [];
  if (hasNormalStressTest(s, today) || hasClass(s, 'lipid-lowering')) return [];
  return [
    {
      rule: 'framingham-high',
      color: 'red',
      classification: 'transitory',
      text: `Framingham ${fmt(f.value)} % ≥ ${FRAMINGHAM_HIGH} % without a normal stress test or lipid-lowering treatment`,
      values: [value('Framingham', f)],
    },
  ];
};

export const hba1cDiabetic: Rule = (s) => {
  const a = s.hba1c;
  const dm = confirmed(s, 'diabetes');
  if (!a || !dm || a.value < HBA1C_MAX) return [];
  return [
    {
      rule: 'hba1c-diabetic',
      color: 'red',
      classification: 'transitory',
      text: `HbA1c ${fmt(a.value)} % ≥ ${HBA1C_MAX} % in diabetes`,
      values: [value('HbA1c', a), conditionValue(dm)],
    },
  ];
};

/** Clearance with the inputs used, or undefined when it cannot be computed. */
export function clearanceOf(s: FitnessSnapshot, today: string) {
  const age = ageAt(s.birthDate, today);
  const v = cockcroftGault({
    age,
    weightKg: s.weight?.value,
    sex: s.sex,
    creatinineMgDl: s.creatinine?.value,
  });
  return v === undefined ? undefined : { value: v, age };
}

export const creatinineClearance: Rule = (s, today) => {
  const c = clearanceOf(s, today);
  if (!c || c.value >= CLEARANCE_MIN || !s.creatinine || !s.weight) return [];
  return [
    {
      rule: 'creatinine-clearance',
      color: 'red',
      classification: 'transitory',
      text: `Creatinine clearance ${fmt(c.value)} ml/min below ${CLEARANCE_MIN} (Cockcroft-Gault)`,
      values: [
        { label: 'Clearance (Cockcroft-Gault)', value: fmt(c.value), unit: 'ml/min' },
        { label: 'Age', value: String(c.age), unit: 'years' },
        { label: 'Sex', value: s.sex },
        value('Weight', s.weight),
        value('Creatinine', s.creatinine),
      ],
    },
  ];
};

export const triglyceridesHigh: Rule = (s) => {
  const tg = s.triglycerides;
  if (!tg || tg.value <= TRIGLYCERIDES_MAX || hasClass(s, 'lipid-lowering')) return [];
  return [
    {
      rule: 'triglycerides-high',
      color: 'red',
      classification: 'transitory',
      text: `Triglycerides ${fmt(tg.value)} mg/dL above ${TRIGLYCERIDES_MAX} without lipid-lowering treatment`,
      values: [value('Triglycerides', tg)],
    },
  ];
};

export const hypertensionRules: Rule = (s) => {
  const htn = confirmed(s, 'hypertension');
  if (!htn) return [];
  if (!hasClass(s, 'antihypertensive'))
    return [
      {
        rule: 'hypertension-untreated',
        color: 'red',
        classification: 'transitory',
        text: 'Untreated hypertension: no active antihypertensive medication',
        values: [conditionValue(htn)],
      },
    ];
  if (isBpHigh(s))
    return [
      {
        rule: 'hypertension-uncontrolled',
        color: 'red',
        classification: 'transitory',
        text: `Uncontrolled hypertension: ${bpText(s)} above ${SYSTOLIC_MAX}/${DIASTOLIC_MAX}`,
        values: [bpValue(s) as ReasonValue, conditionValue(htn)],
      },
    ];
  return [];
};

/** One reason per confirmed contraindication group (FR-004, FR-005). */
export const conditionContraindications: Rule = (s) => {
  const seen = new Set<ConditionGroup>();
  const reasons: Reason[] = [];
  for (const c of s.conditions) {
    const info = CONTRAINDICATIONS[c.group];
    if (!info || !c.confirmed || seen.has(c.group)) continue;
    seen.add(c.group);
    reasons.push({
      rule: 'condition-contraindication',
      color: 'red',
      classification: info.classification,
      text: `${c.name}: ${info.action}`,
      values: [conditionValue(c)],
    });
  }
  return reasons;
};

export const extremeAltitudeStressTest: Rule = (s, today) => {
  const e = s.exposure;
  if (!e?.extreme || hasNormalStressTest(s, today)) return [];
  const alt = e.altitude !== undefined ? ` (${e.altitude.toLocaleString('en-US')} m)` : '';
  return [
    {
      rule: 'extreme-altitude-stress-test',
      color: 'red',
      classification: 'transitory',
      text: `Exercise stress test required for extreme altitude${alt}: no normal test in the last year`,
      values: [{ label: 'Worksite', value: `${e.worksite}${alt}` }],
    },
  ];
};

export const bpHighUndiagnosed: Rule = (s) => {
  if (!isBpHigh(s) || confirmed(s, 'hypertension')) return [];
  return [
    {
      rule: 'bp-high-undiagnosed',
      color: 'yellow',
      text: `Blood pressure ${bpText(s)} above ${SYSTOLIC_MAX}/${DIASTOLIC_MAX} without a hypertension diagnosis: requires study`,
      values: [bpValue(s) as ReasonValue],
    },
  ];
};

/** BMI 30–35 with Framingham 6–9 % (integers; 6 ≤ value < 10) → stress test (FR-006). */
export const bmiFraminghamStressTest: Rule = (s, today) => {
  const { bmi, framingham: f } = s;
  if (!bmi || !f) return [];
  if (bmi.value < BMI_STRESS_MIN || bmi.value > BMI_MAX) return [];
  if (f.value < FRAMINGHAM_STRESS_MIN || f.value >= FRAMINGHAM_HIGH) return [];
  if (hasNormalStressTest(s, today)) return [];
  return [
    {
      rule: 'bmi-framingham-stress-test',
      color: 'yellow',
      text: `Exercise stress test required (BMI ${fmt(bmi.value)}, Framingham ${fmt(f.value)} %)`,
      values: [value('BMI', bmi), value('Framingham', f)],
    },
  ];
};

export const conditionUnconfirmed: Rule = (s) => {
  const seen = new Set<ConditionGroup>();
  const reasons: Reason[] = [];
  for (const c of s.conditions) {
    if (c.confirmed || seen.has(c.group) || confirmed(s, c.group)) continue;
    seen.add(c.group);
    reasons.push({
      rule: 'condition-unconfirmed',
      color: 'yellow',
      text: `Unconfirmed condition: confirm or rule out (${c.name})`,
      values: [conditionValue(c)],
    });
  }
  return reasons;
};

export const medicationUnknown: Rule = (s) =>
  s.unknownMedications.map((m) => ({
    rule: 'medication-unknown' as const,
    color: 'yellow' as const,
    text: `Medication without a recognizable code: ${m.name}`,
    values: [{ label: 'Medication', value: m.name, ref: m.ref }],
  }));

export const sexNotEvaluable: Rule = (s) =>
  s.sex === 'unknown'
    ? [
        {
          rule: 'sex-not-evaluable',
          color: 'yellow',
          text: 'Sex not evaluable for sex-specific cut-offs (hemoglobin, creatinine clearance)',
          values: [],
        },
      ]
    : [];

/** Needed data (FR-008), in a fixed order. Framingham only from 35 to 74 years. */
function neededData(s: FitnessSnapshot, today: string) {
  const age = ageAt(s.birthDate, today);
  const needsFramingham =
    age !== undefined && age >= FRAMINGHAM_AGES[0] && age <= FRAMINGHAM_AGES[1];
  return [
    { label: 'birth date', present: s.birthDate !== undefined, date: undefined },
    { label: 'hemoglobin', present: !!s.hemoglobin, date: s.hemoglobin?.date },
    { label: 'blood pressure', present: !!s.bloodPressure, date: s.bloodPressure?.date },
    { label: 'BMI (weight and height)', present: !!s.bmi, date: s.bmi?.date },
    {
      label: 'weight',
      // Only asked when the BMI exists: without both, the BMI line already reports it.
      present: !!s.weight || !s.bmi,
      date: s.weight?.date,
    },
    { label: 'creatinine', present: !!s.creatinine, date: s.creatinine?.date },
    { label: 'triglycerides', present: !!s.triglycerides, date: s.triglycerides?.date },
    ...(needsFramingham
      ? [{ label: 'Framingham score', present: !!s.framingham, date: s.framingham?.date }]
      : []),
  ];
}

export const missingData: Rule = (s, today) =>
  neededData(s, today)
    .filter((d) => !d.present)
    .map((d) => ({
      rule: 'missing-data' as const,
      color: 'yellow' as const,
      text: `Missing ${d.label}`,
      values: [],
    }));

export const outdatedData: Rule = (s, today) =>
  neededData(s, today)
    .filter((d) => d.label !== 'weight' && d.date && isOutdated(d.date, today))
    .map((d) => ({
      rule: 'outdated-data' as const,
      color: 'yellow' as const,
      text: `Outdated ${d.label} (${day(d.date as string)}): older than 12 months`,
      values: [],
    }));

/** Every rule except validity, in catalog order. */
export const RULES: readonly Rule[] = [
  hemoglobinRules,
  bmiHigh,
  framinghamHigh,
  hba1cDiabetic,
  creatinineClearance,
  triglyceridesHigh,
  hypertensionRules,
  conditionContraindications,
  extremeAltitudeStressTest,
  bpHighUndiagnosed,
  bmiFraminghamStressTest,
  conditionUnconfirmed,
  medicationUnknown,
  sexNotEvaluable,
  missingData,
  outdatedData,
];
