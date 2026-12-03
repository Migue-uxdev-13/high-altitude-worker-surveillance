import { Anchor, Box, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { StatusAlert } from '@/components/status';
import {
  effectiveBmi,
  effectiveFramingham,
  missingWithSteps,
  STEP_LABELS,
  type FraminghamSuggestion,
  type Issues,
  type WizardStep,
} from '@/domain/evaluationForm';
import { FIELD_RANGES, type RangeField } from '@/domain/evaluationRanges';
import {
  lakeLouiseTotal,
  LLS_SYMPTOMS,
  STUDY_KEYS,
  studyHasData,
  type EvaluationFormValues,
  type LabField,
  type VitalField,
} from '@/domain/evaluationValues';
import { EVALUATION_TYPES } from '@/fhir/profiles';
import { isControlType } from '@/domain/acclimatizationForm';
import { LLS_ITEMS, STUDY_LABELS } from '../labels';
import { formatDate, formatDateTime } from '@/features/patients/format';
import {
  BloodPressureField,
  CalculatedField,
  DateField,
  NumberField,
  RadioGroupField,
  ResultSegment,
  ScoreSegment,
  SelectField,
  TextareaField,
  TextField,
} from '../fields/fields';

/** The six steps of the new-evaluation wizard (EvaluationWizard*.dc.html, DS46–DS51). */

export type StepProps = {
  values: EvaluationFormValues;
  /** Issues to show (already filtered by touched / revealed). */
  shown: Issues;
  set: (path: string, value: string | boolean) => void;
  touch: (path: string) => void;
  confirm: (path: string, confirmed: boolean) => void;
  prefilled: boolean;
  /** The app's Framingham suggestion for these values (D27). */
  framingham: FraminghamSuggestion;
};

const SMOKING_OPTIONS = [
  { value: 'current', label: 'Current smoker' },
  { value: 'former', label: 'Former smoker' },
  { value: 'never', label: 'Never smoked' },
];
const SMOKING_LABELS: Record<string, string> = Object.fromEntries(
  SMOKING_OPTIONS.map((o) => [o.value, o.label]),
);

/** Text under the Framingham field: what the suggestion used, or what it still needs. */
function framinghamHint(s: FraminghamSuggestion, overridden: boolean): string {
  if (s.status === 'ready') {
    return overridden
      ? `Suggested ${s.risk} % from ${s.inputs}. Clear the field to use it.`
      : `Suggested from ${s.inputs}. Type another value to override.`;
  }
  if (s.status === 'missing')
    return `To suggest a value, the app needs: ${missingWithSteps(s.missing)}. You can also type the value from the table.`;
  return s.reason;
}

const LABELS: Record<VitalField | LabField, string> = {
  systolic: 'Systolic',
  diastolic: 'Diastolic',
  heartRate: 'Heart rate',
  temperature: 'Temperature',
  respiratoryRate: 'Respiratory rate',
  spo2: 'SpO₂',
  weight: 'Weight',
  height: 'Height',
  bmi: 'BMI',
  hemoglobin: 'Hemoglobin',
  hematocrit: 'Hematocrit',
  glucose: 'Glucose',
  creatinine: 'Creatinine',
  hba1c: 'HbA1c',
  totalCholesterol: 'Total cholesterol',
  hdl: 'HDL',
  ldl: 'LDL',
  triglycerides: 'Triglycerides',
};

const RESULT_LABELS = {
  normal: 'Normal',
  abnormal: 'Abnormal',
  unspecified: 'Not specified',
} as const;

const unitOf = (f: RangeField) => FIELD_RANGES[f].unit;

function StepCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <Paper withBorder radius="md" p="lg" bg="var(--haws-surface)">
      <Stack gap="md">
        <div>
          <Title order={2} fz={17}>
            {title}
          </Title>
          {intro && (
            <Text size="sm" c="var(--haws-text-muted)">
              {intro}
            </Text>
          )}
        </div>
        {children}
      </Stack>
    </Paper>
  );
}

/** DS46: an `unfit` alert above a step with issues. */
export function StepIssuesAlert({ step, shown }: { step: WizardStep; shown: Issues }) {
  const entries = Object.entries(shown).filter(([, i]) => i.level !== 'unusual');
  if (!entries.length) return null;
  const n = entries.length;
  const allRequired = entries.every(([, i]) => i.level === 'required');
  const title = allRequired
    ? `Complete ${n} required field${n === 1 ? '' : 's'}`
    : `Fix ${n} field${n === 1 ? '' : 's'} in this step`;
  return (
    <StatusAlert tone="unfit" title={title}>
      {step === 'type' && allRequired
        ? 'Evaluation type and Professional are required. You can keep moving between steps, but the evaluation cannot be saved until this step is complete.'
        : 'You can keep moving between steps, but the evaluation cannot be saved until these fields are fixed.'}
    </StatusAlert>
  );
}

function Num({
  field,
  size,
  p,
}: {
  field: VitalField | LabField;
  size?: 'md' | 'lg';
  p: StepProps;
}) {
  return (
    <NumberField
      id={`f-${field}`}
      label={LABELS[field]}
      unit={unitOf(field)}
      size={size}
      value={p.values[field]}
      issue={p.shown[field]}
      confirmed={p.values.confirmed[field]}
      onConfirm={(c) => p.confirm(field, c)}
      onChange={(v) => p.set(field, v)}
      onBlur={() => p.touch(field)}
    />
  );
}

export function TypeStep(p: StepProps) {
  return (
    <StepCard title="Type & date">
      <SelectField
        id="f-type"
        label="Evaluation type"
        required
        placeholder="Select a type"
        value={p.values.type}
        issue={p.shown.type}
        options={Object.entries(EVALUATION_TYPES)
          // Acclimatization controls have their own form (Acclimatization tab).
          .filter(([value]) => !isControlType(value))
          .map(([value, label]) => ({ value, label }))}
        onChange={(v) => {
          p.set('type', v);
          p.touch('type');
        }}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <DateField
          id="f-datetime"
          label="Date and time"
          required
          withTime
          hint="Defaults to now. Cannot be in the future."
          value={p.values.dateTime}
          issue={p.shown.dateTime}
          onChange={(v) => {
            p.set('dateTime', v);
            p.touch('dateTime');
          }}
        />
        <TextField
          id="f-professional"
          label="Professional"
          required
          max={100}
          placeholder="Name and title"
          hint={
            p.prefilled ? 'Prefilled with the last professional used in this browser.' : undefined
          }
          value={p.values.professional}
          issue={p.shown.professional}
          onChange={(v) => p.set('professional', v)}
        />
      </SimpleGrid>
    </StepCard>
  );
}

export function VitalsStep(p: StepProps) {
  const bpIssue = p.shown.systolic ?? p.shown.diastolic;
  const bpPath = p.shown.systolic ? 'systolic' : 'diastolic';
  return (
    <StepCard title="Vital signs" intro="Leave a field empty if it was not measured.">
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="md">
        <BloodPressureField
          id="f-bp"
          size="lg"
          systolic={p.values.systolic}
          diastolic={p.values.diastolic}
          issue={bpIssue}
          confirmed={p.values.confirmed[bpPath]}
          onConfirm={(c) => p.confirm(bpPath, c)}
          onChange={(part, v) => p.set(part, v)}
          onBlur={() => {
            p.touch('systolic');
            p.touch('diastolic');
          }}
        />
        <Num field="heartRate" size="lg" p={p} />
        <Num field="temperature" size="lg" p={p} />
        <Num field="respiratoryRate" size="lg" p={p} />
        <Num field="spo2" size="lg" p={p} />
        <Num field="weight" size="lg" p={p} />
        <Num field="height" size="lg" p={p} />
        <CalculatedField
          id="f-bmi"
          size="lg"
          value={p.values.bmi}
          calculatedValue={effectiveBmi({ ...p.values, bmiOverridden: false })}
          overridden={p.values.bmiOverridden}
          issue={p.shown.bmi}
          confirmed={p.values.confirmed.bmi}
          onConfirm={(c) => p.confirm('bmi', c)}
          onOverride={() => {
            p.set('bmi', effectiveBmi({ ...p.values, bmiOverridden: false }));
            p.set('bmiOverridden', true);
          }}
          onRecalculate={() => {
            p.set('bmiOverridden', false);
            p.set('bmi', '');
          }}
          onChange={(v) => p.set('bmi', v)}
        />
      </SimpleGrid>
    </StepCard>
  );
}

const Overline = ({ children }: { children: ReactNode }) => (
  <p className="p4-overline">{children}</p>
);

export function LabStep(p: StepProps) {
  return (
    <StepCard title="Laboratory">
      <Box maw={280}>
        <DateField
          id="f-sample"
          label="Sample date"
          hint="Defaults to the evaluation date."
          value={p.values.sampleDate}
          issue={p.shown.sampleDate}
          onChange={(v) => {
            p.set('sampleDate', v);
            p.touch('sampleDate');
          }}
        />
      </Box>
      <Overline>Blood count</Overline>
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
        <Num field="hemoglobin" p={p} />
        <Num field="hematocrit" p={p} />
      </SimpleGrid>
      <Overline>Metabolic</Overline>
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
        <Num field="glucose" p={p} />
        <Num field="creatinine" p={p} />
        <Num field="hba1c" p={p} />
      </SimpleGrid>
      <Overline>Lipids</Overline>
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
        <Num field="totalCholesterol" p={p} />
        <Num field="hdl" p={p} />
        <Num field="ldl" p={p} />
        <Num field="triglycerides" p={p} />
      </SimpleGrid>
    </StepCard>
  );
}

type LakeLouiseProps = Pick<StepProps, 'values' | 'shown' | 'set' | 'touch'> & {
  /** Replaces the default explanation under the title. */
  intro?: string;
};

/** Lake Louise 2018 (DS49): four symptoms 0–3 with a read-only total, and the optional functional item. */
export function LakeLouiseCard({ intro, ...p }: LakeLouiseProps) {
  const total = lakeLouiseTotal(p.values.lls);
  return (
    <Paper withBorder radius="md" p="lg" bg="var(--haws-surface)">
      <Stack gap="xs">
        <Group justify="space-between" align="baseline">
          <Title order={2} fz={17}>
            Lake Louise score (2018)
          </Title>
          <Text className="haws-num" fw={600} aria-label={`Lake Louise total, ${total ?? 0} of 12`}>
            Total {total ?? '–'} / 12
          </Text>
        </Group>
        <Text size="sm" c="var(--haws-text-muted)">
          {intro ??
            'If you record one symptom, all four are required. The total is the sum of the four symptoms and is read-only.'}
        </Text>
        <div>
          {LLS_SYMPTOMS.map((k) => (
            <ScoreSegment
              key={k}
              name={`lls-${k}`}
              label={LLS_ITEMS[k].label}
              levels={LLS_ITEMS[k].levels}
              value={p.values.lls[k]}
              issue={p.shown[`lls.${k}`]}
              onChange={(v) => {
                p.set(`lls.${k}`, v);
                p.touch(`lls.${k}`);
              }}
            />
          ))}
          <ScoreSegment
            name="lls-functional"
            label={LLS_ITEMS.functional.label}
            levels={LLS_ITEMS.functional.levels}
            value={p.values.lls.functional}
            optional="Not answered · Not added to the total"
            onChange={(v) => p.set('lls.functional', v)}
          />
        </div>
      </Stack>
    </Paper>
  );
}

export function ScoresStep(p: StepProps) {
  return (
    <Stack gap="md">
      <LakeLouiseCard {...p} />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <StepCard title="PSQI">
          <NumberField
            id="f-psqi"
            label="PSQI global score"
            unit="/ 21"
            hint="Whole number, 0–21."
            value={p.values.psqi}
            issue={p.shown.psqi}
            onChange={(v) => p.set('psqi', v)}
            onBlur={() => p.touch('psqi')}
          />
        </StepCard>
        <StepCard title="Framingham">
          <RadioGroupField
            name="f-smoking"
            label="Smoking status"
            options={SMOKING_OPTIONS}
            value={p.values.smoking}
            onChange={(v) => p.set('smoking', v)}
          />
          <NumberField
            id="f-framingham"
            label="10-year coronary risk (Chilean table)"
            unit="%"
            tag={
              p.values.framinghamOverridden
                ? 'entered manually'
                : p.framingham.status === 'ready'
                  ? 'calculated'
                  : undefined
            }
            hint={framinghamHint(p.framingham, p.values.framinghamOverridden)}
            value={effectiveFramingham(p.values, p.framingham)}
            issue={p.shown.framingham}
            onChange={(v) => {
              // Typing overrides the suggestion; clearing the field goes back to it (D27).
              p.set('framingham', v);
              p.set('framinghamOverridden', v.trim() !== '');
            }}
            onBlur={() => p.touch('framingham')}
          />
        </StepCard>
      </SimpleGrid>
    </Stack>
  );
}

export function StudiesStep(p: StepProps) {
  return (
    <Stack gap="md">
      {STUDY_KEYS.map((key) => {
        const s = p.values[key];
        const abnormalWithout = s.result === 'abnormal' && !s.conclusion.trim();
        return (
          <StepCard key={key} title={STUDY_LABELS[key]}>
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <DateField
                id={`f-${key}-date`}
                label="Date"
                hint="Cannot be in the future. May differ from the evaluation date."
                value={s.date}
                issue={p.shown[`${key}.date`]}
                onChange={(v) => {
                  p.set(`${key}.date`, v);
                  p.touch(`${key}.date`);
                }}
              />
              <ResultSegment
                name={`${key}-result`}
                value={s.result}
                issue={p.shown[`${key}.result`]}
                onChange={(v) => {
                  p.set(`${key}.result`, v);
                  p.touch(`${key}.result`);
                }}
              />
            </SimpleGrid>
            <TextareaField
              id={`f-${key}-conclusion`}
              label="Conclusion"
              max={500}
              value={s.conclusion}
              issue={p.shown[`${key}.conclusion`]}
              note={
                abnormalWithout
                  ? 'A conclusion is recommended because the result is abnormal.'
                  : 'Recommended when the result is abnormal.'
              }
              noteTone={abnormalWithout ? 'review' : 'muted'}
              onChange={(v) => p.set(`${key}.conclusion`, v)}
            />
          </StepCard>
        );
      })}
    </Stack>
  );
}

// ---- Review (DS51, compact tiles per group) ----

type Tile = {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  detail?: string;
  wide?: boolean;
};

const clean = (s: string) => s.trim().replace(',', '.');

function ReviewTile({ t }: { t: Tile }) {
  return (
    <Box
      p="sm"
      style={{
        border: '1px solid var(--haws-border)',
        borderRadius: 'var(--mantine-radius-sm)',
        gridColumn: t.wide ? '1 / -1' : undefined,
        minWidth: 0,
      }}
    >
      <Text size="xs" c="var(--haws-text-muted)">
        {t.label}
      </Text>
      <Group gap={4} align="baseline" wrap="nowrap">
        {/* Numbers lead; text values (smoking status, study result) stay smaller */}
        <Text fz={/\d/.test(t.value) ? 20 : 16} fw={600} className="haws-num" lh="28px">
          {t.value}
        </Text>
        {t.unit && (
          <Text size="xs" c="var(--haws-text-muted)">
            {t.unit}
          </Text>
        )}
      </Group>
      {t.detail && (
        <Text size="xs" c="var(--haws-text-muted)">
          {t.detail}
        </Text>
      )}
      {t.note && (
        <span className="p4-tag" style={{ marginTop: 4 }}>
          {t.note}
        </span>
      )}
    </Box>
  );
}

function ReviewGroup({
  step,
  subtitle,
  tiles,
  editHref,
  editable,
}: {
  step: WizardStep;
  subtitle?: string;
  tiles: Tile[];
  editHref: string;
  editable: boolean;
}) {
  return (
    <Paper withBorder radius="md" bg="var(--haws-surface)" p="md">
      <Group justify="space-between" mb={tiles.length ? 'sm' : 0} wrap="nowrap">
        <div>
          <Title order={2} fz={17}>
            {STEP_LABELS[step]}
          </Title>
          {subtitle && (
            <Text size="xs" c="var(--haws-text-muted)">
              {subtitle}
            </Text>
          )}
        </div>
        {editable ? (
          <Anchor
            component={Link}
            to={editHref}
            size="sm"
            fw={500}
            aria-label={`Edit ${STEP_LABELS[step]}`}
          >
            Edit
          </Anchor>
        ) : (
          <Text size="sm" c="var(--haws-text-dimmed)">
            Edit
          </Text>
        )}
      </Group>
      {tiles.length ? (
        <Box
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 8,
          }}
        >
          {tiles.map((t) => (
            <ReviewTile key={t.label} t={t} />
          ))}
        </Box>
      ) : (
        <Text size="sm" c="var(--haws-text-muted)">
          Nothing recorded
        </Text>
      )}
    </Paper>
  );
}

export function ReviewSteps({
  values,
  issues,
  framingham,
  hrefFor,
  editable,
}: {
  values: EvaluationFormValues;
  issues: Issues;
  framingham: FraminghamSuggestion;
  hrefFor: (step: WizardStep) => string;
  editable: boolean;
}) {
  const v = values;
  const filled = (s: string) => s.trim() !== '';
  const confirmedNote = (path: string) =>
    issues[path]?.level === 'unusual' && v.confirmed[path] ? 'confirmed unusual' : undefined;

  const vitals: Tile[] = [];
  if (filled(v.systolic) || filled(v.diastolic)) {
    vitals.push({
      label: 'Blood pressure',
      value: `${clean(v.systolic)}/${clean(v.diastolic)}`,
      unit: 'mmHg',
      note: confirmedNote('systolic') ?? confirmedNote('diastolic'),
    });
  }
  for (const f of [
    'heartRate',
    'spo2',
    'temperature',
    'respiratoryRate',
    'weight',
    'height',
  ] as const) {
    if (filled(v[f]))
      vitals.push({
        label: LABELS[f],
        value: clean(v[f]),
        unit: unitOf(f),
        note: confirmedNote(f),
      });
  }
  const bmi = effectiveBmi(v);
  if (bmi) {
    vitals.push({
      label: 'BMI',
      value: bmi,
      unit: 'kg/m²',
      note: confirmedNote('bmi') ?? (v.bmiOverridden ? 'entered manually' : 'calculated'),
    });
  }

  const labs: Tile[] = (
    [
      'hemoglobin',
      'hematocrit',
      'glucose',
      'creatinine',
      'hba1c',
      'totalCholesterol',
      'hdl',
      'ldl',
      'triglycerides',
    ] as const
  )
    .filter((f) => filled(v[f]))
    .map((f) => ({
      label: LABELS[f],
      value: clean(v[f]),
      unit: unitOf(f),
      note: confirmedNote(f),
    }));

  const scores: Tile[] = [];
  if (LLS_SYMPTOMS.some((k) => filled(v.lls[k]))) {
    const parts = LLS_SYMPTOMS.map(
      (k) => `${LLS_ITEMS[k].label.split(' ')[0]} ${v.lls[k] || '–'}`,
    ).join(' · ');
    scores.push({
      label: 'Lake Louise (2018)',
      value: `${lakeLouiseTotal(v.lls) ?? '–'} / 12`,
      detail: `${parts}${filled(v.lls.functional) ? ` · Functional ${v.lls.functional}` : ''}`,
      wide: true,
    });
  }
  if (filled(v.psqi)) scores.push({ label: 'PSQI global', value: clean(v.psqi), unit: '/ 21' });
  if (v.smoking)
    scores.push({ label: 'Smoking status', value: SMOKING_LABELS[v.smoking] as string });
  const fr = effectiveFramingham(v, framingham);
  if (fr) {
    scores.push({
      label: 'Framingham (10-year coronary risk)',
      value: clean(fr),
      unit: '%',
      note: v.framinghamOverridden ? 'entered manually' : 'calculated',
    });
  }

  const studies: Tile[] = STUDY_KEYS.filter((k) => studyHasData(v[k])).map((k) => {
    const s = v[k];
    return {
      label: `${STUDY_LABELS[k]}${s.date ? ` · ${formatDate(s.date)}` : ''}`,
      value: s.result ? RESULT_LABELS[s.result] : 'No result',
      detail: s.conclusion.trim() ? `“${s.conclusion.trim()}”` : 'No conclusion',
    };
  });

  const typeLine = [
    v.type ? EVALUATION_TYPES[v.type] : 'Type not selected',
    v.dateTime ? formatDateTime(v.dateTime) : 'No date',
    v.professional.trim() || 'No professional',
  ];

  return (
    <Stack gap="md">
      <Paper withBorder radius="md" bg="var(--haws-surface)" p="md">
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <div>
            <Title order={2} fz={17}>
              {typeLine[0]}
            </Title>
            <Text size="sm" c="var(--haws-text-muted)" className="haws-num">
              {typeLine[1]} · {typeLine[2]}
            </Text>
          </div>
          {editable ? (
            <Anchor
              component={Link}
              to={hrefFor('type')}
              size="sm"
              fw={500}
              aria-label="Edit Type & date"
            >
              Edit
            </Anchor>
          ) : null}
        </Group>
      </Paper>
      <ReviewGroup step="vitals" tiles={vitals} editHref={hrefFor('vitals')} editable={editable} />
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <ReviewGroup
          step="laboratory"
          subtitle={labs.length ? `Sample ${formatDate(v.sampleDate)}` : undefined}
          tiles={labs}
          editHref={hrefFor('laboratory')}
          editable={editable}
        />
        <ReviewGroup
          step="scores"
          tiles={scores}
          editHref={hrefFor('scores')}
          editable={editable}
        />
      </SimpleGrid>
      <ReviewGroup
        step="studies"
        tiles={studies}
        editHref={hrefFor('studies')}
        editable={editable}
      />
    </Stack>
  );
}
