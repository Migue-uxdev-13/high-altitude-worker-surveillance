import {
  Anchor,
  Box,
  Button,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Tooltip,
  Title,
} from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { IconMountain } from '@tabler/icons-react';
import type { Observation } from 'fhir/r4';
import { useState } from 'react';
import { Link } from 'react-router';
import { SectionCard } from '@/components/SectionCard';
import { StatusAlert, StatusBadge } from '@/components/status';
import {
  enrollEligibility,
  historyViews,
  surveillanceStatus,
  type AssignmentView,
} from '@/domain/occupational';
import type { PatientRecord } from '@/features/patients/api';
import { patientKeys } from '@/features/patients/api';
import { formatDate } from '@/features/patients/format';
import { COMPANY_ROLES } from '@/fhir/profiles';
import {
  occupationalKeys,
  useAssignmentContext,
  useAssignmentHistory,
  useCurrentAssignments,
} from './api';
import { ChangeWorksiteDialog, EndExposureDialog, EnrollDialog } from './AssignmentDialogs';
import { ExtremeBadge } from './SurveillanceBadge';

/** Occupational exposure in Overview (DS59–DS61, DS65; ChartNotEnrolled, ChartEnrolled, ExposureSectionStates). */

function useReload(patientId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: patientKeys.detail(patientId) });
    void qc.invalidateQueries({ queryKey: occupationalKeys.current(patientId) });
    void qc.invalidateQueries({ queryKey: occupationalKeys.history(patientId) });
  };
}

/** "Enroll in surveillance": filled in the section, default in the header; disabled with its reason (DS58, DS60). */
export function EnrollAction({
  record,
  variant = 'filled',
}: {
  record: PatientRecord;
  variant?: 'filled' | 'default';
}) {
  const [open, setOpen] = useState(false);
  const reload = useReload(record.resource.id);
  const eligibility = enrollEligibility(record.resource, new Date());
  const button = (
    <Button
      variant={variant}
      leftSection={<IconMountain size={16} stroke={1.75} />}
      disabled={!eligibility.ok}
      onClick={() => setOpen(true)}
    >
      Enroll in surveillance
    </Button>
  );
  return (
    <>
      {eligibility.ok ? (
        button
      ) : (
        <Tooltip label={eligibility.reason}>
          <span>{button}</span>
        </Tooltip>
      )}
      {eligibility.ok && (
        <EnrollDialog
          record={record}
          opened={open}
          onClose={() => setOpen(false)}
          onReload={reload}
        />
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Text size="xs" c="var(--haws-text-muted)">
        {label}
      </Text>
      <Text size="sm" fw={500}>
        {children}
      </Text>
    </div>
  );
}

function CurrentAssignment({ v }: { v: AssignmentView }) {
  return (
    <Stack gap="xs">
      <Title order={4} fz="sm">
        Current assignment
      </Title>
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="sm">
        <Field label="Employer">
          {v.employerName}
          {v.employerRole ? ` · ${COMPANY_ROLES[v.employerRole]}` : ''}
        </Field>
        <Field label="Worksite">
          <Group gap={6} component="span">
            {v.worksiteName}
            {v.extreme && <ExtremeBadge />}
          </Group>
        </Field>
        <Field label="Altitude">
          {v.altitude !== undefined
            ? `${v.altitude.toLocaleString('en-US')} m`
            : 'Altitude unknown'}
        </Field>
        <Field label="Principal company">{v.principalName ?? '—'}</Field>
        <Field label="Shift">{v.shiftLabel}</Field>
        <Field label="Exposure type">{v.exposureLabel}</Field>
        <Field label="Job title">{v.jobTitle ?? '—'}</Field>
        <Field label="Since">{formatDate(v.start)}</Field>
      </SimpleGrid>
    </Stack>
  );
}

const STATUS: Record<
  AssignmentView['status'],
  { label: string; tone: 'primary' | 'neutral' | 'review' }
> = {
  current: { label: 'Current', tone: 'primary' },
  ended: { label: 'Ended', tone: 'neutral' },
  'open-period': { label: 'Open period', tone: 'review' },
};

function History({ views, openPeriods }: { views: AssignmentView[]; openPeriods: number }) {
  if (!views.length) {
    return (
      <Text size="sm" c="var(--haws-text-muted)">
        No assignments recorded.
      </Text>
    );
  }
  return (
    <Stack gap="xs">
      <Title order={4} fz="sm">
        Assignment history
      </Title>
      {openPeriods > 1 && (
        <StatusAlert tone="review" title="Open period">
          The server has {openPeriods} assignments without an end date. The most recent one is shown
          as current. Correct the older one at the source.
        </StatusAlert>
      )}
      <Table.ScrollContainer minWidth={420}>
        <Table verticalSpacing={6} aria-label="Assignment history, newest first">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Worksite</Table.Th>
              <Table.Th>Altitude</Table.Th>
              <Table.Th>Period</Table.Th>
              <Table.Th>Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {views.map((v) => (
              <Table.Tr key={v.id}>
                <Table.Td>{v.worksiteName}</Table.Td>
                <Table.Td className="haws-num">
                  {v.altitude !== undefined ? `${v.altitude.toLocaleString('en-US')} m` : 'Unknown'}
                </Table.Td>
                <Table.Td className="haws-num">
                  {formatDate(v.start)} – {v.end ? formatDate(v.end) : 'present'}
                </Table.Td>
                <Table.Td>
                  <StatusBadge tone={STATUS[v.status].tone}>{STATUS[v.status].label}</StatusBadge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Stack>
  );
}

export function ExposureSection({
  record,
  editable,
}: {
  record: PatientRecord;
  editable: boolean;
}) {
  const patientId = record.resource.id;
  const current = useCurrentAssignments(patientId);
  const history = useAssignmentHistory(patientId);
  const context = useAssignmentContext();
  const reload = useReload(patientId);
  const [dialog, setDialog] = useState<'change' | 'end' | null>(null);

  const isError = current.isError || history.isError || context.isError;
  const loaded = !!current.data && !!history.data && context.ready;
  const state = isError ? 'error' : loaded ? 'ready' : 'loading';
  const status = loaded ? surveillanceStatus(current.data, context.ctx) : undefined;
  const views = loaded ? historyViews(mergeById(history.data, current.data), context.ctx) : [];
  const currentObs = status?.enrolled
    ? (current.data?.find((o) => o.id === status.view.id) as Observation & { id: string })
    : undefined;
  const eligibility = enrollEligibility(record.resource, new Date());

  return (
    <>
      <SectionCard
        title="Occupational exposure"
        state={state}
        skeleton={<Skeleton height={80} radius="sm" />}
        emptyText=""
        errorTitle="Could not load the occupational exposure"
        onRetry={() => {
          void current.refetch();
          void history.refetch();
          context.refetch();
        }}
        actions={
          editable && status?.enrolled ? (
            <Group gap="xs">
              <Button variant="subtle" size="xs" onClick={() => setDialog('change')}>
                Change worksite
              </Button>
              <Button variant="subtle" size="xs" color="red" onClick={() => setDialog('end')}>
                End exposure
              </Button>
            </Group>
          ) : undefined
        }
      >
        <Stack gap="md">
          {status?.enrolled ? (
            <>
              {status.view.extreme && (
                <StatusAlert
                  tone="review"
                  title={`Extreme altitude (${status.view.altitude?.toLocaleString('en-US')} m)`}
                >
                  Verify SEREMI authorization (MINSAL responsibility).
                </StatusAlert>
              )}
              <CurrentAssignment v={status.view} />
            </>
          ) : (
            <Box>
              <Text size="sm">Not enrolled in high-altitude surveillance.</Text>
              {editable &&
                (eligibility.ok ? (
                  <Stack gap="xs" align="flex-start" mt="xs">
                    <Text size="sm" c="var(--haws-text-muted)">
                      Enroll the patient to record the worksite, employer, shift and exposure type.
                    </Text>
                    <EnrollAction record={record} />
                  </Stack>
                ) : (
                  <Text size="sm" c="var(--haws-text-muted)" mt={4}>
                    {eligibility.reason}{' '}
                    {eligibility.reason.startsWith('Add the birth date') && (
                      <Anchor component={Link} to={`/patients/${patientId}/edit`} size="sm">
                        Edit patient
                      </Anchor>
                    )}
                  </Text>
                ))}
            </Box>
          )}
          <History views={views} openPeriods={status?.enrolled ? status.openPeriods : 0} />
        </Stack>
      </SectionCard>
      {currentObs && dialog === 'change' && (
        <ChangeWorksiteDialog
          patientId={patientId}
          current={currentObs}
          opened
          onClose={() => setDialog(null)}
          onReload={reload}
        />
      )}
      {currentObs && dialog === 'end' && (
        <EndExposureDialog
          patientId={patientId}
          current={currentObs}
          opened
          onClose={() => setDialog(null)}
          onReload={reload}
        />
      )}
    </>
  );
}

/** History plus the current rows (the current query may be fresher than the history after a write). */
function mergeById(a: Observation[], b: Observation[]): Observation[] {
  const map = new Map<string, Observation>();
  for (const o of [...a, ...b]) map.set(o.id as string, o);
  return [...map.values()];
}

/** Header action: Enroll only while the patient is not enrolled (DS58). */
export function HeaderEnrollAction({ record }: { record: PatientRecord }) {
  const current = useCurrentAssignments(record.resource.id);
  if (!current.data || current.data.length > 0) return null;
  return <EnrollAction record={record} variant="default" />;
}
