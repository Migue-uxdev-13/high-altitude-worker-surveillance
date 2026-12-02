import { Anchor, Breadcrumbs, Button, Menu, Skeleton, Stack, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconArchive,
  IconDots,
  IconPencil,
  IconPlus,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link, Outlet, useMatch, useParams } from 'react-router';
import { useCurrentAssignments } from '@/features/occupational/api';
import { StatusAlert } from '@/components/status';
import { archiveInfo, displayName, isArchived } from '@/domain/patient';
import { FhirError } from '@/fhir/errors';
import { recordRecentPatient } from '@/features/home/recentPatients';
import { usePatient, useRestorePatient } from './api';
import { ArchiveDialog } from './ArchiveDialog';
import { DeleteDialog } from './DeleteDialog';
import { formatDateTime } from './format';
import { HeaderEnrollAction } from '@/features/occupational/ExposureSection';
import { ChartTabs } from './ChartTabs';
import type { ChartContext } from './chartContext';
import { PatientHeader } from './PatientHeader';

/** Patient page: header and actions (spec 002), tabs Overview · Evaluations (spec 005, DS42) and the tab content. */
export function PatientPage() {
  const { id = '' } = useParams();
  // Inside Surveillance the main action is Record fitness decision (DS66).
  const onSurveillance = !!useMatch('/patients/:id/surveillance');
  const enrolled = (useCurrentAssignments(id).data?.length ?? 0) > 0;
  const patient = usePatient(id);
  const restore = useRestorePatient();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const loaded = patient.data?.resource;

  // Home's "Recently opened" (DS40): remember this chart once the patient has loaded.
  useEffect(() => {
    if (loaded) recordRecentPatient(loaded);
  }, [loaded]);

  if (patient.isPending) {
    return (
      <Stack gap="md" aria-label="Loading patient">
        <Skeleton height={16} width={200} />
        <Skeleton height={110} radius="md" />
      </Stack>
    );
  }
  if (patient.isError) {
    const notFound = patient.error instanceof FhirError && patient.error.kind === 'not-found';
    return (
      <StatusAlert
        tone={notFound ? 'neutral' : 'unfit'}
        title={notFound ? 'Patient not found' : 'Could not load the patient'}
      >
        <Stack gap="xs" align="flex-start">
          {!notFound && <Text size="sm">{patient.error.message}</Text>}
          <Group2>
            {!notFound && (
              <Button size="xs" variant="default" onClick={() => void patient.refetch()}>
                Retry
              </Button>
            )}
            <Anchor component={Link} to="/patients" size="sm">
              Back to patients
            </Anchor>
          </Group2>
        </Stack>
      </StatusAlert>
    );
  }

  const record = patient.data;
  const name = displayName(record.resource);
  const archived = isArchived(record.resource);
  const info = archiveInfo(record.resource);

  const onRestore = async () => {
    try {
      await restore.mutateAsync({ record });
      notifications.show({
        color: 'green',
        title: 'Patient restored',
        message: `${name} is back in the list.`,
      });
    } catch (e) {
      const conflict = e instanceof FhirError && e.kind === 'conflict';
      notifications.show({
        color: 'red',
        title: 'Could not restore the patient',
        message: conflict
          ? 'Someone else changed this patient. Reload and try again.'
          : (e as Error).message,
      });
      if (conflict) void patient.refetch();
    }
  };

  const actions = archived ? (
    <>
      <Button
        leftSection={<IconRestore size={16} stroke={1.75} />}
        onClick={onRestore}
        loading={restore.isPending}
      >
        Restore patient
      </Button>
      <Button
        color="red"
        variant="outline"
        leftSection={<IconTrash size={16} stroke={1.75} />}
        onClick={() => setDeleteOpen(true)}
      >
        Delete permanently
      </Button>
    </>
  ) : (
    <>
      <Button
        variant="default"
        component={Link}
        to={`/patients/${id}/edit`}
        leftSection={<IconPencil size={16} stroke={1.75} />}
      >
        Edit
      </Button>
      <Button
        component={Link}
        variant={onSurveillance && enrolled ? 'default' : 'filled'}
        to={`/patients/${id}/evaluations/new`}
        leftSection={<IconPlus size={16} stroke={1.75} />}
      >
        New evaluation
      </Button>
      {onSurveillance && enrolled && (
        <Button component={Link} to={`/patients/${id}/surveillance?record=1`}>
          Record fitness decision
        </Button>
      )}
      <HeaderEnrollAction record={record} />
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <Button variant="default" leftSection={<IconDots size={16} stroke={1.75} />}>
            More actions
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconArchive size={16} />} onClick={() => setArchiveOpen(true)}>
            Archive patient
          </Menu.Item>
          <Tooltip label="Archive the patient first." position="left" withinPortal>
            <div>
              <Menu.Item leftSection={<IconTrash size={16} />} disabled>
                Delete permanently
              </Menu.Item>
            </div>
          </Tooltip>
        </Menu.Dropdown>
      </Menu>
    </>
  );

  return (
    <Stack gap="md">
      <Breadcrumbs>
        <Anchor component={Link} to="/patients" size="sm">
          Patients
        </Anchor>
        <Text size="sm">{name}</Text>
      </Breadcrumbs>
      <PatientHeader patient={record.resource} actions={actions} />
      {archived && (
        <StatusAlert tone="neutral" title="This patient is archived">
          Archived {formatDateTime(info?.date)}
          {info?.reason ? ` · Reason: ${info.reason}` : ''}. The record is read-only until it is
          restored.
        </StatusAlert>
      )}
      <ChartTabs patientId={id} patient={record.resource} />
      <Outlet context={{ patientId: id, record, archived } satisfies ChartContext} />
      <ArchiveDialog
        patientId={id}
        patientName={name}
        opened={archiveOpen}
        onClose={() => setArchiveOpen(false)}
      />
      {archived && (
        <DeleteDialog record={record} opened={deleteOpen} onClose={() => setDeleteOpen(false)} />
      )}
    </Stack>
  );
}

const Group2 = ({ children }: { children: React.ReactNode }) => (
  <div style={{ display: 'flex', gap: 'var(--mantine-spacing-sm)', alignItems: 'center' }}>
    {children}
  </div>
);
