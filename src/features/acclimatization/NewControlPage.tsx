import {
  Anchor,
  Breadcrumbs,
  Button,
  Group,
  Modal,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import { StatusAlert } from '@/components/status';
import { CONTROL_KINDS, descendAlert, KIND_LABEL } from '@/domain/acclimatization';
import {
  controlBlockedReason,
  controlHasData,
  controlKindOf,
  controlPreview,
  defaultControlValues,
  lakeLouiseNotRequired,
  validateControl,
} from '@/domain/acclimatizationForm';
import { blockingIssues, type Issues } from '@/domain/evaluationForm';
import type { EvaluationFormValues } from '@/domain/evaluationValues';
import { assignmentView } from '@/domain/occupational';
import { displayName, isArchived } from '@/domain/patient';
import { FIELD_RANGES } from '@/domain/evaluationRanges';
import { FhirError } from '@/fhir/errors';
import { useSaveEvaluation } from '@/features/evaluations/api';
import {
  BloodPressureField,
  DateField,
  NumberField,
  RadioGroupField,
  TextField,
} from '@/features/evaluations/fields/fields';
import { LakeLouiseCard } from '@/features/evaluations/wizard/steps';
import {
  readLastProfessional,
  saveErrorText,
  saveLastProfessional,
} from '@/features/evaluations/wizardShared';
import { useAssignmentContext, useCurrentAssignments } from '@/features/occupational/api';
import { usePatient } from '@/features/patients/api';
import { acclimatizationKeys } from './api';
import { DESCEND, NEW_CONTROL } from './labels';

/**
 * New acclimatization control: one short form with blood pressure, SpO₂ and Lake Louise (brief
 * §3.1). Saved with the evaluation transaction as an Encounter `acclimatization-*`; the descend
 * alert is previewed live and, like in the tab, never changes the fitness light (D13).
 */

const KIND_OPTIONS = CONTROL_KINDS.map((k) => ({
  value: `acclimatization-${k}`,
  label: KIND_LABEL[k],
}));

function setPath(v: EvaluationFormValues, path: string, value: string): EvaluationFormValues {
  const [a, b] = path.split('.') as [keyof EvaluationFormValues, string | undefined];
  if (!b) return { ...v, [a]: value };
  return { ...v, [a]: { ...(v[a] as object), [b]: value } };
}

export function NewControlPage() {
  const { id = '' } = useParams();
  const patient = usePatient(id);
  if (patient.isPending)
    return (
      <Stack gap="md" aria-label="Loading">
        <Skeleton height={16} width={260} />
        <Skeleton height={300} radius="md" />
      </Stack>
    );
  if (patient.isError) {
    const notFound = patient.error instanceof FhirError && patient.error.kind === 'not-found';
    return (
      <StatusAlert
        tone={notFound ? 'neutral' : 'unfit'}
        title={notFound ? 'This patient no longer exists' : 'Could not load the patient'}
      >
        <Anchor component={Link} to="/patients" size="sm">
          Back to patients
        </Anchor>
      </StatusAlert>
    );
  }
  if (isArchived(patient.data.resource)) return <ArchivedRedirect patientId={id} />;
  return <ControlForm patientId={id} patientName={displayName(patient.data.resource)} />;
}

function ArchivedRedirect({ patientId }: { patientId: string }) {
  useEffect(() => {
    notifications.show({
      color: 'gray',
      title: 'This patient is archived',
      message: 'Restore the patient to record a control.',
    });
  }, []);
  return <Navigate to={`/patients/${patientId}/acclimatization`} replace />;
}

function ControlForm({ patientId, patientName }: { patientId: string; patientName: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const save = useSaveEvaluation(patientId);
  const [params] = useSearchParams();
  const [initial] = useState(() =>
    defaultControlValues(new Date(), readLastProfessional(), params.get('type')),
  );
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [attempted, setAttempted] = useState(false);
  const saved = useRef(false);
  const tabHref = `/patients/${patientId}/acclimatization`;

  // Exposure type of the current assignment: sporadic skips Lake Louise at 24 h and 48 h.
  const current = useCurrentAssignments(patientId);
  const { ctx } = useAssignmentContext();
  const exposure = current.data?.[0]
    ? assignmentView(current.data[0], ctx).exposureType
    : undefined;
  const kind = controlKindOf(values.type);

  const issues = useMemo(() => validateControl(values), [values]);
  const shown: Issues = Object.fromEntries(
    Object.entries(issues).filter(([path]) => attempted || touched.has(path)),
  );
  const reason = controlBlockedReason(values, issues);
  const alert = descendAlert(controlPreview(values));

  const dirty = values.professional !== initial.professional || controlHasData(values);
  const blocker = useBlocker(() => dirty && !saved.current && !save.isPending);
  useEffect(() => {
    if (!dirty || saved.current) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (path: string, value: string) =>
    setValues((v) => {
      const next = setPath(v, path, value);
      if (v.confirmed[path]) next.confirmed = { ...next.confirmed, [path]: false };
      return next;
    });
  const touch = (path: string) => setTouched((t) => (t.has(path) ? t : new Set(t).add(path)));
  const confirm = (path: string, c: boolean) =>
    setValues((v) => ({ ...v, confirmed: { ...v.confirmed, [path]: c } }));

  const onSave = () => {
    if (save.isPending) return;
    if (reason) {
      setAttempted(true);
      return;
    }
    save.mutate(values, {
      onSuccess: ({ encounter }) => {
        saved.current = true;
        saveLastProfessional(values.professional);
        // The tab shows the new control at once instead of reading it again (10–40 s).
        qc.setQueryData(
          acclimatizationKeys.control(patientId, encounter.id),
          controlPreview(values),
        );
        notifications.show({ color: 'green', message: 'Acclimatization control saved' });
        navigate(tabHref, { replace: true });
      },
    });
  };

  const error = save.isError ? saveErrorText(save.error) : undefined;
  const blockingCount = Object.keys(blockingIssues(values, issues)).length;
  const bpPath = shown.systolic ? 'systolic' : 'diastolic';

  return (
    <Stack gap="lg">
      <Breadcrumbs>
        <Anchor component={Link} to="/patients" size="sm">
          Patients
        </Anchor>
        <Anchor component={Link} to={tabHref} size="sm">
          {patientName}
        </Anchor>
        <Text size="sm">{NEW_CONTROL}</Text>
      </Breadcrumbs>
      <div>
        <Title order={1}>{NEW_CONTROL}</Title>
        <Text size="sm" c="var(--haws-text-muted)">
          Record SpO₂, blood pressure or Lake Louise. Leave a field empty if it was not measured.
        </Text>
      </div>

      <Stack gap="md" inert={save.isPending || undefined}>
        <Paper withBorder radius="md" p="lg" bg="var(--haws-surface)">
          <Stack gap="md">
            <RadioGroupField
              name="f-control"
              label="Control"
              required
              options={KIND_OPTIONS}
              value={values.type}
              issue={shown.type}
              onChange={(v) => set('type', v)}
            />
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <DateField
                id="f-datetime"
                label="Date and time"
                required
                withTime
                hint="Defaults to now. Cannot be in the future."
                value={values.dateTime}
                issue={shown.dateTime}
                onChange={(v) => {
                  set('dateTime', v);
                  touch('dateTime');
                }}
              />
              <TextField
                id="f-professional"
                label="Professional"
                required
                max={100}
                placeholder="Name and title"
                hint={
                  initial.professional && values.professional === initial.professional
                    ? 'Prefilled with the last professional used in this browser.'
                    : undefined
                }
                value={values.professional}
                issue={shown.professional}
                onChange={(v) => {
                  set('professional', v);
                  touch('professional');
                }}
              />
            </SimpleGrid>
          </Stack>
        </Paper>

        <Paper withBorder radius="md" p="lg" bg="var(--haws-surface)">
          <Stack gap="md">
            <Title order={2} fz={17}>
              Measurements
            </Title>
            <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="md">
              <BloodPressureField
                id="f-bp"
                size="lg"
                systolic={values.systolic}
                diastolic={values.diastolic}
                issue={shown.systolic ?? shown.diastolic}
                confirmed={values.confirmed[bpPath]}
                onConfirm={(c) => confirm(bpPath, c)}
                onChange={(part, v) => set(part, v)}
                onBlur={() => {
                  touch('systolic');
                  touch('diastolic');
                }}
              />
              <NumberField
                id="f-spo2"
                label="SpO₂"
                unit={FIELD_RANGES.spo2.unit}
                size="lg"
                value={values.spo2}
                issue={shown.spo2}
                confirmed={values.confirmed.spo2}
                onConfirm={(c) => confirm('spo2', c)}
                onChange={(v) => set('spo2', v)}
                onBlur={() => touch('spo2')}
              />
            </SimpleGrid>
          </Stack>
        </Paper>

        <LakeLouiseCard
          values={values}
          shown={shown}
          set={(path, v) => set(path, String(v))}
          touch={touch}
          intro={
            lakeLouiseNotRequired(kind, exposure)
              ? 'Sporadic exposure: Lake Louise is not part of the 24 h and 48 h controls. Record it only if needed.'
              : 'Answer all four symptoms, or leave them all empty. The total is the sum of the four symptoms.'
          }
        />

        {alert && (
          <StatusAlert tone="unfit" title={DESCEND}>
            {alert.join(' · ')}. This alert does not change the fitness light.
          </StatusAlert>
        )}
      </Stack>

      {save.isPending && (
        <StatusAlert tone="info" title="Saving the control">
          All records are sent together.
        </StatusAlert>
      )}
      {error && !save.isPending && (
        <StatusAlert tone="unfit" title="Nothing was saved">
          <Text size="sm">{error.message}</Text>
        </StatusAlert>
      )}
      {attempted && reason && (
        <StatusAlert tone={blockingCount ? 'unfit' : 'review'} title={reason}>
          {blockingCount
            ? 'The fields with issues are marked above.'
            : 'A control needs at least one recorded value before it can be saved.'}
        </StatusAlert>
      )}

      <Group justify="flex-end" gap="sm">
        <Button variant="default" onClick={() => navigate(tabHref)} disabled={save.isPending}>
          Cancel
        </Button>
        <Button onClick={onSave} loading={save.isPending}>
          {error?.retry ? 'Retry' : 'Save control'}
        </Button>
      </Group>

      <Modal
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Discard this control?"
        centered
      >
        <Stack gap="md">
          <Text size="sm">If you leave now, nothing is saved and the data is lost.</Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={() => blocker.reset?.()} data-autofocus>
              Keep editing
            </Button>
            <Button color="red" onClick={() => blocker.proceed?.()}>
              Discard control
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
