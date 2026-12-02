import { Button, Checkbox, Group, Modal, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { StatusAlert } from '@/components/status';
import {
  decisionValidUntil,
  DECISION_NOTES_MAX,
  differsFromLight,
  isFitOutcome,
  validateDecision,
  type DecisionFormValues,
  type DecisionOutcome,
  type Restriction,
} from '@/domain/fitnessDecision';
import { FITNESS_DECISIONS, FITNESS_RESTRICTIONS } from '@/fhir/profiles';
import { localToday } from '@/fhir/occupationalSearch';
import {
  DateField,
  RadioGroupField,
  TextareaField,
  TextField,
} from '@/features/evaluations/fields/fields';
import { formatDate } from '@/features/patients/format';
import { useRecordDecision, type FitnessState } from './api';
import { CompactFitnessLight } from './FitnessPanel';
import { LIGHT_LABEL } from './labels';

/** "Record fitness decision" (DS73, spec 008 FR-008, FR-009). */

/** Same key as the evaluation wizard: the last professional used in this browser (R5). */
const LAST_PROFESSIONAL_KEY = 'haws:last-professional:v1';

function lastProfessional(): string {
  try {
    return localStorage.getItem(LAST_PROFESSIONAL_KEY) ?? '';
  } catch {
    return '';
  }
}

function rememberProfessional(name: string) {
  try {
    localStorage.setItem(LAST_PROFESSIONAL_KEY, name.trim());
  } catch {
    /* private mode: nothing to remember */
  }
}

const issue = (message?: string) => (message ? { level: 'invalid' as const, message } : undefined);

const OUTCOMES = (Object.keys(FITNESS_DECISIONS) as DecisionOutcome[]).map((value) => ({
  value,
  label: FITNESS_DECISIONS[value],
}));

export function RecordDecisionDialog({
  opened,
  onClose,
  patientId,
  subtitle,
  light,
  encounterId,
}: {
  opened: boolean;
  onClose: () => void;
  patientId: string;
  subtitle: string;
  light: FitnessState;
  encounterId?: string;
}) {
  const today = localToday();
  const empty = (): DecisionFormValues => ({
    outcome: undefined,
    restrictions: [],
    date: today,
    notes: '',
    recordedBy: lastProfessional(),
  });
  const [v, setV] = useState<DecisionFormValues>(empty);
  const [tried, setTried] = useState(false);
  const record = useRecordDecision(patientId);

  const ready = light.status === 'ready' ? light : undefined;
  const validity = ready?.result.validity;
  const fit = isFitOutcome(v.outcome);
  const validUntil = decisionValidUntil(v.outcome, validity);
  const differs = differsFromLight(v.outcome, ready?.result.color);
  const errors = validateDecision(v, today);
  const show = (m?: string) => (tried ? issue(m) : undefined);

  const close = () => {
    setV(empty());
    setTried(false);
    record.reset();
    onClose();
  };

  const submit = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    record.mutate(
      { values: v, validUntil, lightColor: ready?.result.color, encounterId },
      {
        onSuccess: () => {
          rememberProfessional(v.recordedBy);
          notifications.show({ color: 'green', message: 'Fitness decision recorded' });
          close();
        },
      },
    );
  };

  return (
    <Modal opened={opened} onClose={close} title="Record fitness decision" size="lg">
      <Stack gap="md">
        <Text size="sm" c="var(--haws-text-muted)">
          {subtitle}
        </Text>
        <Stack gap={4}>
          <Text size="xs" fw={600} c="var(--haws-text-muted)">
            Current fitness light (reference)
          </Text>
          <CompactFitnessLight state={light} patientId={patientId} link={false} />
        </Stack>
        {record.isError && (
          <StatusAlert tone="unfit" title="The decision was not saved">
            {record.error instanceof Error ? record.error.message : 'Unexpected error.'} Try again.
          </StatusAlert>
        )}
        <RadioGroupField
          name="fd-outcome"
          label="Decision"
          required
          dir="column"
          options={OUTCOMES}
          value={v.outcome ?? ''}
          onChange={(o) =>
            setV({
              ...v,
              outcome: o as DecisionOutcome,
              restrictions: o === 'fit-with-restrictions' ? v.restrictions : [],
            })
          }
          issue={show(errors.outcome)}
        />
        {v.outcome === 'fit-with-restrictions' && (
          <Checkbox.Group
            label="Restrictions"
            withAsterisk
            value={v.restrictions}
            onChange={(r) => setV({ ...v, restrictions: r as Restriction[] })}
            error={tried ? errors.restrictions : undefined}
          >
            <Stack gap={6} mt={6}>
              {(Object.keys(FITNESS_RESTRICTIONS) as Restriction[]).map((r) => (
                <Checkbox key={r} value={r} label={FITNESS_RESTRICTIONS[r]} />
              ))}
            </Stack>
          </Checkbox.Group>
        )}
        {fit && validity && !validUntil && (
          <StatusAlert tone="review" title="No valid occupational exam">
            The decision is saved without an expiry date.
          </StatusAlert>
        )}
        {fit && validUntil && (
          <Text size="sm">Valid until {formatDate(validUntil)} (occupational exam)</Text>
        )}
        {differs && ready && (
          <StatusAlert tone="review" title="This decision differs from the fitness light">
            The fitness light shows {LIGHT_LABEL[ready.result.color]}. You can still record this
            decision; it will note that it differs from the fitness light at the time of the
            decision.
          </StatusAlert>
        )}
        <DateField
          id="fd-date"
          label="Date"
          required
          hint="Defaults to today."
          max={today}
          value={v.date}
          issue={show(errors.date)}
          onChange={(date) => setV({ ...v, date })}
        />
        <TextField
          id="fd-by"
          label="Recorded by"
          required
          hint="Prefilled with the last professional used in this browser."
          max={100}
          value={v.recordedBy}
          issue={show(errors.recordedBy)}
          onChange={(recordedBy) => setV({ ...v, recordedBy })}
        />
        <TextareaField
          id="fd-notes"
          label={
            v.restrictions.includes('other')
              ? 'Describe the restriction'
              : v.outcome && !fit
                ? 'Reason'
                : 'Notes'
          }
          max={DECISION_NOTES_MAX}
          value={v.notes}
          issue={show(errors.notes)}
          onChange={(notes) => setV({ ...v, notes })}
        />
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close} disabled={record.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={record.isPending}>
            Record fitness decision
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
