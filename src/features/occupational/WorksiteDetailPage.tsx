import {
  Anchor,
  Breadcrumbs,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import type { Observation } from 'fhir/r4';
import { Link, useParams } from 'react-router';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { StatusAlert } from '@/components/status';
import { assignmentView, isExtremeAltitude } from '@/domain/occupational';
import { displayName, patientRut } from '@/domain/patient';
import { formatRut } from '@/domain/rut';
import { FhirError } from '@/fhir/errors';
import { usePatient } from '@/features/patients/api';
import { formatDate } from '@/features/patients/format';
import { useEnrolledCount, useOrganizations, useWorksite, useWorksiteEnrolled } from './api';
import { ExtremeBadge } from './SurveillanceBadge';
import { principalName } from './labels';

/** Worksite detail (DS64, WorksiteDetail*.dc.html): data and the patients currently enrolled. */

function coords(lat?: number, lon?: number): string {
  if (lat === undefined || lon === undefined) return '—';
  const f = (v: number, pos: string, neg: string) =>
    `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;
  return `${f(lat, 'N', 'S')}, ${f(lon, 'E', 'W')}`;
}

function EnrolledRow({ o, orgs }: { o: Observation; orgs: { id?: string; name?: string }[] }) {
  const patientId = o.subject?.reference?.replace('Patient/', '');
  const patient = usePatient(patientId);
  const v = assignmentView(o, { organizations: orgs as never, locations: [] });
  const p = patient.data?.resource;
  const rut = p ? patientRut(p) : undefined;
  return (
    <Table.Tr>
      <Table.Td>
        {p ? (
          <Anchor component={Link} to={`/patients/${patientId}`} size="sm" fw={600}>
            {displayName(p)}
          </Anchor>
        ) : (
          <Skeleton height={14} width={160} />
        )}
      </Table.Td>
      <Table.Td ff={rut ? 'monospace' : undefined}>
        {rut ? formatRut(rut) : p ? 'No RUT' : ''}
      </Table.Td>
      <Table.Td>{v.employerName}</Table.Td>
      <Table.Td>{v.shiftLabel}</Table.Td>
      <Table.Td className="haws-num">{formatDate(v.start)}</Table.Td>
    </Table.Tr>
  );
}

export function WorksiteDetailPage() {
  const { id = '' } = useParams();
  const worksite = useWorksite(id);
  const orgs = useOrganizations();
  const count = useEnrolledCount(id);
  const enrolled = useWorksiteEnrolled(id);
  const { state, refreshing } = sectionState(enrolled, (list: Observation[]) => list.length === 0);

  if (worksite.isError) {
    const notFound = worksite.error instanceof FhirError && worksite.error.kind === 'not-found';
    return (
      <StatusAlert
        tone={notFound ? 'neutral' : 'unfit'}
        title={notFound ? 'Worksite not found' : 'Could not load the worksite'}
      >
        <Group gap="sm">
          {!notFound && (
            <Button size="xs" variant="default" onClick={() => void worksite.refetch()}>
              Retry
            </Button>
          )}
          <Anchor component={Link} to="/worksites" size="sm">
            Back to worksites
          </Anchor>
        </Group>
      </StatusAlert>
    );
  }
  const l = worksite.data;
  const alt = l?.position?.altitude;

  return (
    <Stack gap="md">
      <Breadcrumbs>
        <Anchor component={Link} to="/worksites" size="sm">
          Worksites
        </Anchor>
        <Text size="sm">{l?.name ?? '…'}</Text>
      </Breadcrumbs>
      <Paper withBorder radius="md" p="md" bg="var(--haws-surface)">
        {l ? (
          <Stack gap="sm">
            <Group gap="sm">
              <Title order={1} fz={26}>
                {l.name}
              </Title>
              {isExtremeAltitude(alt) && <ExtremeBadge />}
            </Group>
            {isExtremeAltitude(alt) && (
              <StatusAlert
                tone="review"
                title={`Extreme altitude (${alt?.toLocaleString('en-US')} m)`}
              >
                Verify SEREMI authorization (MINSAL responsibility).
              </StatusAlert>
            )}
            <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
              <div>
                <Text size="xs" c="var(--haws-text-muted)">
                  Altitude
                </Text>
                <Text size="sm" fw={500}>
                  {alt !== undefined ? `${alt.toLocaleString('en-US')} m` : 'Unknown'}
                </Text>
              </div>
              <div>
                <Text size="xs" c="var(--haws-text-muted)">
                  Principal company
                </Text>
                <Text size="sm" fw={500}>
                  {principalName(l, orgs.data ?? [])}
                </Text>
              </div>
              <div>
                <Text size="xs" c="var(--haws-text-muted)">
                  Coordinates
                </Text>
                <Text size="sm" fw={500} className="haws-num">
                  {coords(l.position?.latitude, l.position?.longitude)}
                </Text>
              </div>
              <div>
                <Text size="xs" c="var(--haws-text-muted)">
                  Enrolled
                </Text>
                <Text size="sm" fw={500} className="haws-num">
                  {count.data ?? '…'}
                </Text>
              </div>
            </SimpleGrid>
          </Stack>
        ) : (
          <Skeleton height={90} />
        )}
      </Paper>
      <SectionCard
        title="Enrolled patients"
        state={state}
        refreshing={refreshing}
        skeleton={<Skeleton height={60} />}
        emptyText="No patients enrolled at this worksite. Patients are enrolled from their chart, with Enroll in surveillance."
        errorTitle="Could not load the enrolled patients"
        errorMessage={enrolled.error?.message}
        onRetry={() => void enrolled.refetch()}
      >
        <Table.ScrollContainer minWidth={560}>
          <Table verticalSpacing="xs" aria-label="Enrolled patients">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Name</Table.Th>
                <Table.Th>RUT</Table.Th>
                <Table.Th>Employer</Table.Th>
                <Table.Th>Shift</Table.Th>
                <Table.Th>Since</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {(enrolled.data ?? []).map((o) => (
                <EnrolledRow key={o.id} o={o} orgs={orgs.data ?? []} />
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </SectionCard>
    </Stack>
  );
}
