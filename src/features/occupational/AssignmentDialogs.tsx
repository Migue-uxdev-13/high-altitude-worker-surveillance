import { Button, Group, Modal, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { Location, Observation, Organization, Patient } from 'fhir/r4';
import { useState } from 'react';
import { Link } from 'react-router';
import { StatusAlert } from '@/components/status';
import {
  assignmentView,
  isExtremeAltitude,
  validateChange,
  validateEndDate,
  validateEnrollment,
  type AssignmentView,
  type ChangeFormValues,
  type EnrollmentFormValues,
} from '@/domain/occupational';
import { displayName, patientRut } from '@/domain/patient';
import { normalizeRut } from '@/domain/rut';
import type { AssignmentInput } from '@/fhir/assignmentTransactions';
import { FhirError } from '@/fhir/errors';
import { localToday } from '@/fhir/occupationalSearch';
import {
  COMPANY_ROLE_SYSTEM,
  COMPANY_ROLES,
  EXPOSURE_TYPES,
  WORK_SHIFTS,
  type CompanyRole,
  type ExposureType,
  type WorkShift,
} from '@/fhir/profiles';
import {
  DateField,
  RadioGroupField,
  SelectField,
  TextField,
} from '@/features/evaluations/fields/fields';
import { formatBirthDate, formatDate } from '@/features/patients/format';
import type { PatientRecord } from '@/features/patients/api';
import {
  RutTakenError,
  useAssignmentContext,
  useChangeWorksite,
  useEndExposure,
  useEnroll,
} from './api';
import { worksiteLabel } from './labels';

/** Enroll, Change worksite and End exposure dialogs (DS61, DS62; EnrollDialog*, ChangeWorksite*, EndExposure* .dc.html). */

const SHIFT_OPTIONS = Object.entries(WORK_SHIFTS).map(([value, label]) => ({ value, label }));
const EXPOSURE_OPTIONS = Object.entries(EXPOSURE_TYPES).map(([value, label]) => ({ value, label }));
const issue = (message?: string) => (message ? { level: 'invalid' as const, message } : undefined);

function roleOf(o: Organization): CompanyRole | undefined {
  const code = o.type
    ?.flatMap((t) => t.coding ?? [])
    .find((c) => c.system === COMPANY_ROLE_SYSTEM)?.code;
  return code && code in COMPANY_ROLES ? (code as CompanyRole) : undefined;
}

function employerOptions(orgs: Organization[]) {
  return [...orgs]
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
    .map((o) => {
      const role = roleOf(o);
      return {
        value: o.id as string,
        label: `${o.name ?? 'Unnamed'}${role ? ` · ${COMPANY_ROLES[role]}` : ''}`,
      };
    });
}

function worksiteOptions(locations: Location[], orgs: Organization[]) {
  return locations.map((l) => {
    const principal = orgs.find(
      (o) => `Organization/${o.id}` === l.managingOrganization?.reference,
    )?.name;
    const alt = l.position?.altitude;
    const extreme = isExtremeAltitude(alt);
    return {
      value: l.id as string,
      label: `${l.name ?? 'Unnamed'} · ${alt !== undefined ? `${alt.toLocaleString('en-US')} m` : 'altitude unknown'}${principal ? ` · ${principal}` : ''}${extreme ? ' · Extreme altitude' : ''}`,
    };
  });
}

function SeremiAlert({ location }: { location?: Location }) {
  const alt = location?.position?.altitude;
  if (!isExtremeAltitude(alt)) return null;
  return (
    <StatusAlert tone="review" title="Verify SEREMI authorization (MINSAL responsibility)">
      {location?.name} is at {alt?.toLocaleString('en-US')} m, above 5,500 m. You can enroll the
      patient; the authorization is checked outside this app.
    </StatusAlert>
  );
}

type JobFields = Pick<
  EnrollmentFormValues,
  'worksiteId' | 'employerId' | 'shift' | 'exposureType' | 'jobTitle'
>;

/** Worksite → employer → shift and exposure → job title (DS62 order). */
function JobFieldsBlock({
  v,
  set,
  issues,
  tried,
}: {
  v: JobFields;
  set: (patch: Partial<JobFields>) => void;
  issues: Partial<Record<keyof JobFields, string>>;
  tried: boolean;
}) {
  const { ctx } = useAssignmentContext();
  const location = ctx.locations.find((l) => l.id === v.worksiteId);
  const show = (k: keyof JobFields) => (tried ? issue(issues[k]) : undefined);
  return (
    <>
      <SelectField
        id="as-worksite"
        label="Worksite"
        required
        placeholder="Select a worksite"
        value={v.worksiteId}
        issue={show('worksiteId')}
        options={worksiteOptions(ctx.locations, ctx.organizations)}
        onChange={(worksiteId) => set({ worksiteId })}
      />
      <SeremiAlert location={location} />
      <SelectField
        id="as-employer"
        label="Employer"
        required
        placeholder="Select an employer"
        value={v.employerId}
        issue={show('employerId')}
        options={employerOptions(ctx.organizations)}
        onChange={(employerId) => set({ employerId })}
      />
      <Text size="xs" c="var(--haws-text-muted)" mt={-8}>
        All companies, in alphabetical order.
      </Text>
      <RadioGroupField
        name="as-shift"
        label="Shift"
        required
        options={SHIFT_OPTIONS}
        value={v.shift}
        issue={show('shift')}
        onChange={(shift) => set({ shift: shift as WorkShift })}
      />
      <RadioGroupField
        name="as-exposure"
        label="Exposure type"
        required
        options={EXPOSURE_OPTIONS}
        value={v.exposureType}
        issue={show('exposureType')}
        onChange={(exposureType) => set({ exposureType: exposureType as ExposureType })}
      />
      <TextField
        id="as-job"
        label="Job title"
        hint="Optional"
        max={100}
        value={v.jobTitle}
        issue={issue(issues.jobTitle)}
        onChange={(jobTitle) => set({ jobTitle })}
      />
    </>
  );
}

function toInput(
  v: JobFields,
  start: string,
  locations: Location[],
  orgs: Organization[],
): AssignmentInput {
  return {
    worksite: locations.find((l) => l.id === v.worksiteId) as Location & { id: string },
    employer: orgs.find((o) => o.id === v.employerId) as Organization & { id: string },
    shift: v.shift as WorkShift,
    exposureType: v.exposureType as ExposureType,
    jobTitle: v.jobTitle,
    start,
  };
}

function conflictOrError(e: unknown, what: string) {
  if (e instanceof FhirError && e.kind === 'conflict') {
    return {
      title: `Someone else changed this ${what}`,
      body: `Nothing was saved. Reload the latest version of the ${what}; the values you entered are kept.`,
      reload: true,
    };
  }
  return {
    title: 'Nothing was saved',
    body: e instanceof Error ? e.message : 'Unexpected error.',
    reload: false,
  };
}

const blank: EnrollmentFormValues = {
  rut: '',
  worksiteId: '',
  employerId: '',
  shift: '',
  exposureType: '',
  jobTitle: '',
  startDate: '',
};

export function EnrollDialog({
  record,
  opened,
  onClose,
  onReload,
}: {
  record: PatientRecord;
  opened: boolean;
  onClose: () => void;
  onReload: () => void;
}) {
  const patient: Patient = record.resource;
  const needsRut = !patientRut(patient);
  const today = localToday();
  const enroll = useEnroll(record.resource.id);
  const { ctx } = useAssignmentContext();
  const [v, setV] = useState<EnrollmentFormValues>({ ...blank, startDate: today });
  const [tried, setTried] = useState(false);
  const issues = validateEnrollment(v, { patient, needsRut, today });
  const error = enroll.error;
  const close = () => {
    setV({ ...blank, startDate: today });
    setTried(false);
    enroll.reset();
    onClose();
  };
  const submit = () => {
    setTried(true);
    if (Object.keys(issues).length || enroll.isPending) return;
    enroll.mutate(
      {
        record,
        newRut: needsRut ? (normalizeRut(v.rut) ?? undefined) : undefined,
        assignment: toInput(v, v.startDate, ctx.locations, ctx.organizations),
      },
      {
        onSuccess: () => {
          notifications.show({ color: 'green', message: 'Enrolled in surveillance' });
          close();
        },
      },
    );
  };
  const rutTaken = error instanceof RutTakenError ? error : undefined;
  const failure = error && !rutTaken ? conflictOrError(error, 'patient') : undefined;

  return (
    <Modal opened={opened} onClose={close} title="Enroll in surveillance" size="lg">
      <Stack gap="md">
        <Text size="sm" c="var(--haws-text-muted)" mt={-8}>
          {displayName(patient)} · {formatBirthDate(patient.birthDate)}
        </Text>
        {failure && (
          <StatusAlert tone={failure.reload ? 'review' : 'unfit'} title={failure.title}>
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{failure.body}</Text>
              {failure.reload && (
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => {
                    enroll.reset();
                    onReload();
                  }}
                >
                  Reload
                </Button>
              )}
            </Stack>
          </StatusAlert>
        )}
        {needsRut && (
          <div>
            <TextField
              id="as-rut"
              label="RUT"
              required
              placeholder="12.345.678-5"
              hint="Required to enroll. Saved to the patient record."
              value={v.rut}
              issue={issue(rutTaken?.message ?? (tried ? issues.rut : undefined))}
              onChange={(rut) => setV({ ...v, rut })}
            />
            {rutTaken && (
              <Text size="xs" mt={4}>
                <Link to={`/patients/${rutTaken.patientId}`}>Open chart</Link>
              </Text>
            )}
          </div>
        )}
        <JobFieldsBlock v={v} set={(p) => setV({ ...v, ...p })} issues={issues} tried={tried} />
        <DateField
          id="as-start"
          label="Start date"
          required
          hint="Defaults to today."
          max={today}
          value={v.startDate}
          issue={issue(issues.startDate)}
          onChange={(startDate) => setV({ ...v, startDate })}
        />
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close} disabled={enroll.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={enroll.isPending}>
            Enroll in surveillance
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function CurrentSummary({ view }: { view: AssignmentView }) {
  return (
    <Paper withBorder p="sm" radius="sm" bg="var(--haws-surface-muted)">
      <Text size="xs" c="var(--haws-text-muted)">
        Current assignment
      </Text>
      <Text size="sm" fw={600}>
        {worksiteLabel(view)} · {view.employerName} · {view.shiftLabel}
      </Text>
      <Text size="xs" c="var(--haws-text-muted)">
        Since {formatDate(view.start)}
      </Text>
    </Paper>
  );
}

export function ChangeWorksiteDialog({
  patientId,
  current,
  opened,
  onClose,
  onReload,
}: {
  patientId: string;
  current: Observation & { id: string };
  opened: boolean;
  onClose: () => void;
  onReload: () => void;
}) {
  const today = localToday();
  const change = useChangeWorksite(patientId);
  const { ctx } = useAssignmentContext();
  const view = assignmentView(current, { ...ctx, currentId: current.id });
  const init: ChangeFormValues = {
    worksiteId: '',
    employerId: view.employerId ?? '',
    shift: view.shift ?? '',
    exposureType: view.exposureType ?? '',
    jobTitle: view.jobTitle ?? '',
    changeDate: today,
  };
  const [v, setV] = useState<ChangeFormValues>(init);
  const [tried, setTried] = useState(false);
  const issues = validateChange(v, { currentStart: view.start ?? '', today });
  const failure = change.error ? conflictOrError(change.error, 'assignment') : undefined;
  const close = () => {
    setV(init);
    setTried(false);
    change.reset();
    onClose();
  };
  const submit = () => {
    setTried(true);
    if (Object.keys(issues).length || change.isPending) return;
    change.mutate(
      { current, assignment: toInput(v, v.changeDate, ctx.locations, ctx.organizations) },
      {
        onSuccess: () => {
          notifications.show({ color: 'green', message: 'Worksite changed' });
          close();
        },
      },
    );
  };
  return (
    <Modal opened={opened} onClose={close} title="Change worksite" size="lg">
      <Stack gap="md">
        <CurrentSummary view={view} />
        {failure && (
          <StatusAlert tone={failure.reload ? 'review' : 'unfit'} title={failure.title}>
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{failure.body}</Text>
              {failure.reload && (
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => {
                    change.reset();
                    onReload();
                  }}
                >
                  Reload
                </Button>
              )}
            </Stack>
          </StatusAlert>
        )}
        <JobFieldsBlock v={v} set={(p) => setV({ ...v, ...p })} issues={issues} tried={tried} />
        <DateField
          id="as-change"
          label="Change date"
          required
          hint="Cannot be before the current assignment started."
          max={today}
          value={v.changeDate}
          issue={issue(issues.changeDate)}
          onChange={(changeDate) => setV({ ...v, changeDate })}
        />
        <Text size="xs" c="var(--haws-text-muted)">
          The current assignment closes on the change date. It stays in the assignment history.
        </Text>
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close} disabled={change.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={change.isPending}>
            Change worksite
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export function EndExposureDialog({
  patientId,
  current,
  opened,
  onClose,
  onReload,
}: {
  patientId: string;
  current: Observation & { id: string };
  opened: boolean;
  onClose: () => void;
  onReload: () => void;
}) {
  const today = localToday();
  const end = useEndExposure(patientId);
  const { ctx } = useAssignmentContext();
  const view = assignmentView(current, { ...ctx, currentId: current.id });
  const [date, setDate] = useState(today);
  const message = validateEndDate(date, { currentStart: view.start ?? '', today });
  const failure = end.error ? conflictOrError(end.error, 'assignment') : undefined;
  const close = () => {
    setDate(today);
    end.reset();
    onClose();
  };
  return (
    <Modal opened={opened} onClose={close} title="End exposure" size="md">
      <Stack gap="md">
        <CurrentSummary view={view} />
        {failure && (
          <StatusAlert tone={failure.reload ? 'review' : 'unfit'} title={failure.title}>
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{failure.body}</Text>
              {failure.reload && (
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => {
                    end.reset();
                    onReload();
                  }}
                >
                  Reload
                </Button>
              )}
            </Stack>
          </StatusAlert>
        )}
        <SimpleGrid cols={1}>
          <DateField
            id="as-end"
            label="End date"
            required
            hint="Cannot be before the assignment started or in the future."
            max={today}
            value={date}
            issue={issue(message)}
            onChange={setDate}
          />
        </SimpleGrid>
        <Text size="sm">
          The patient will be shown as Not enrolled. The assignment stays in the history.
        </Text>
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close} disabled={end.isPending}>
            Cancel
          </Button>
          <Button
            color="red"
            variant="outline"
            loading={end.isPending}
            onClick={() =>
              !message &&
              end.mutate(
                { current, date },
                {
                  onSuccess: () => {
                    notifications.show({ color: 'green', message: 'Exposure ended' });
                    close();
                  },
                },
              )
            }
          >
            End exposure
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
