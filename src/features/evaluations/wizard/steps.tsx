import { Anchor, Box, Group, Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { StatusAlert } from '@/components/status';
import { effectiveBmi, STEP_LABELS, type Issues, type WizardStep } from '@/domain/evaluationForm';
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
import { LLS_ITEMS, STUDY_LABELS } from '../labels';
import { formatDate, formatDateTime } from '@/features/patients/format';
import {
  BloodPressureField,
  CalculatedField,
  DateField,
  NumberField,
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
};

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
        options={Object.entries(EVALUATION_TYPES).map(([value, label]) => ({ value, label }))}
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

export function ScoresStep(p: StepProps) {
  const total = lakeLouiseTotal(p.values.lls);
  return (
    <Stack gap="md">
      <Paper withBorder radius="md" p="lg" bg="var(--haws-surface)">
        <Stack gap="xs">
          <Group justify="space-between" align="baseline">
            <Title order={2} fz={17}>
              Lake Louise score (2018)
            </Title>
            <Text
              className="haws-num"
              fw={600}
              aria-label={`Lake Louise total, ${total ?? 0} of 12`}
            >
              Total {total ?? '–'} / 12
            </Text>
          </Group>
          <Text size="sm" c="var(--haws-text-muted)">
            If you record one symptom, all four are required. The total is the sum of the four
            symptoms and is read-only.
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
          <NumberField
            id="f-framingham"
            label="10-year coronary risk (Chilean table)"
            unit="%"
            hint="0–100, one decimal."
            value={p.values.framingham}
            issue={p.shown.framingham}
            onChange={(v) => p.set('framingham', v)}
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

// ---- Review (DS51) ----

type Row = { label: string; value: ReactNode; note?: string };

function ReviewCard({
  step,
  rows,
  empty,
  notRecorded,
  editHref,
  editable,
}: {
  step: WizardStep;
  rows: Row[];
  empty: boolean;
  notRecorded?: string[];
  editHref: string;
  editable: boolean;
}) {
  return (
    <Paper withBorder radius="md" bg="var(--haws-surface)">
      <Group
        justify="space-between"
        px="md"
        py="sm"
        style={{ borderBottom: '1px solid var(--haws-border)' }}
      >
        <Title order={2} fz={17}>
          {STEP_LABELS[step]}
        </Title>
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
      <Box px="md" py={4}>
        {empty ? (
          <Text size="sm" c="var(--haws-text-muted)" py="xs">
            Nothing recorded
          </Text>
        ) : (
          <ul className="p4-rows">
            {rows.map((r) => (
              <li
                key={r.label}
                className="p4-row"
                style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}
              >
                <span className="p4-row-label">{r.label}</span>
                <span className="p4-row-value">
                  {r.value}
                  {r.note && (
                    <span className="p4-tag" style={{ marginLeft: 8 }}>
                      {r.note}
                    </span>
                  )}
                </span>
              </li>
            ))}
            {notRecorded && notRecorded.length > 0 && (
              <li className="p4-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                <span className="p4-row-label">{notRecorded.join(', ')}</span>
                <span
                  className="p4-row-value"
                  style={{ fontWeight: 400, color: 'var(--haws-text-muted)' }}
                >
                  Not recorded
                </span>
              </li>
            )}
          </ul>
        )}
      </Box>
    </Paper>
  );
}

const withUnit = (value: string, unit: string) => (
  <>
    {value.trim().replace(',', '.')}
    {unit && <small>{unit}</small>}
  </>
);

export function ReviewSteps({
  values,
  issues,
  hrefFor,
  editable,
}: {
  values: EvaluationFormValues;
  issues: Issues;
  hrefFor: (step: WizardStep) => string;
  editable: boolean;
}) {
  const v = values;
  const confirmedNote = (path: string) =>
    issues[path]?.level === 'unusual' && v.confirmed[path] ? 'confirmed unusual value' : undefined;
  const filled = (s: string) => s.trim() !== '';

  const typeRows: Row[] = [
    { label: 'Evaluation type', value: v.type ? EVALUATION_TYPES[v.type] : 'Not selected' },
    { label: 'Date and time', value: v.dateTime ? formatDateTime(v.dateTime) : 'Not set' },
    { label: 'Professional', value: v.professional.trim() || 'Not set' },
  ];

  const vitalRows: Row[] = [];
  const vitalMissing: string[] = [];
  if (filled(v.systolic) || filled(v.diastolic)) {
    vitalRows.push({
      label: 'Blood pressure',
      value: withUnit(`${v.systolic.trim()}/${v.diastolic.trim()}`, 'mmHg'),
      note: confirmedNote('systolic') ?? confirmedNote('diastolic'),
    });
  } else vitalMissing.push('Blood pressure');
  for (const f of [
    'heartRate',
    'spo2',
    'temperature',
    'respiratoryRate',
    'weight',
    'height',
  ] as const) {
    if (filled(v[f]))
      vitalRows.push({
        label: LABELS[f],
        value: withUnit(v[f], unitOf(f)),
        note: confirmedNote(f),
      });
    else vitalMissing.push(LABELS[f]);
  }
  const bmi = effectiveBmi(v);
  if (bmi)
    vitalRows.push({
      label: 'BMI',
      value: withUnit(bmi, 'kg/m²'),
      note: confirmedNote('bmi') ?? (v.bmiOverridden ? 'entered manually' : 'calculated'),
    });

  const labRows: Row[] = [];
  const labFields = [
    'hemoglobin',
    'hematocrit',
    'glucose',
    'creatinine',
    'hba1c',
    'totalCholesterol',
    'hdl',
    'ldl',
    'triglycerides',
  ] as const;
  for (const f of labFields) {
    if (filled(v[f]))
      labRows.push({ label: LABELS[f], value: withUnit(v[f], unitOf(f)), note: confirmedNote(f) });
  }
  if (labRows.length) labRows.unshift({ label: 'Sample date', value: formatDate(v.sampleDate) });

  const scoreRows: Row[] = [];
  const total = lakeLouiseTotal(v.lls);
  if (LLS_SYMPTOMS.some((k) => filled(v.lls[k]))) {
    const parts = LLS_SYMPTOMS.map(
      (k) => `${LLS_ITEMS[k].label.split(' ')[0]} ${v.lls[k] || '–'}`,
    ).join(' · ');
    const functional = filled(v.lls.functional)
      ? `Functional ${v.lls.functional}`
      : 'Functional score not answered';
    scoreRows.push({
      label: 'Lake Louise (2018)',
      value: (
        <Stack gap={0} align="flex-end">
          <span>{total ?? '–'} / 12</span>
          <Text size="xs" c="var(--haws-text-muted)" fw={400}>
            {parts} · {functional}
          </Text>
        </Stack>
      ),
    });
  }
  if (filled(v.psqi)) scoreRows.push({ label: 'PSQI global', value: v.psqi.trim() });
  if (filled(v.framingham))
    scoreRows.push({ label: 'Framingham', value: withUnit(v.framingham, '%') });

  const studyRows: Row[] = [];
  const studyMissing: string[] = [];
  for (const key of STUDY_KEYS) {
    const s = v[key];
    if (!studyHasData(s)) {
      studyMissing.push(STUDY_LABELS[key]);
      continue;
    }
    const result = s.result ? RESULT_LABELS[s.result] : 'No result';
    const conclusion = s.conclusion.trim() ? `“${s.conclusion.trim()}”` : 'No conclusion';
    studyRows.push({
      label: `${STUDY_LABELS[key]} · ${s.date ? formatDate(s.date) : 'no date'}`,
      value: `${result} · ${conclusion}`,
    });
  }

  return (
    <Stack gap="md">
      <ReviewCard
        step="type"
        rows={typeRows}
        empty={false}
        editHref={hrefFor('type')}
        editable={editable}
      />
      <ReviewCard
        step="vitals"
        rows={vitalRows}
        empty={!vitalRows.length}
        notRecorded={vitalMissing}
        editHref={hrefFor('vitals')}
        editable={editable}
      />
      <ReviewCard
        step="laboratory"
        rows={labRows}
        empty={!labRows.length}
        editHref={hrefFor('laboratory')}
        editable={editable}
      />
      <ReviewCard
        step="scores"
        rows={scoreRows}
        empty={!scoreRows.length}
        editHref={hrefFor('scores')}
        editable={editable}
      />
      <ReviewCard
        step="studies"
        rows={studyRows}
        empty={!studyRows.length}
        notRecorded={studyRows.length ? studyMissing : undefined}
        editHref={hrefFor('studies')}
        editable={editable}
      />
    </Stack>
  );
}
