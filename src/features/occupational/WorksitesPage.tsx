import { Anchor, Group, Skeleton, Stack, Table, Text, Title } from '@mantine/core';
import type { Location } from 'fhir/r4';
import { principalName } from './labels';
import { Link } from 'react-router';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { isExtremeAltitude } from '@/domain/occupational';
import { useEnrolledCount, useOrganizations, useWorksites } from './api';
import { ExtremeBadge } from './SurveillanceBadge';

/** Worksites (DS64, Worksites*.dc.html): read-only list; enrolled counts load per row. */

function EnrolledCount({ locationId }: { locationId: string }) {
  const count = useEnrolledCount(locationId);
  if (count.isPending)
    return <Skeleton height={16} width={24} aria-label="Loading enrolled count" />;
  if (count.isError)
    return (
      <Text size="xs" c="var(--haws-text-muted)">
        Unavailable
      </Text>
    );
  return <span className="haws-num">{count.data}</span>;
}

export function WorksitesPage() {
  const worksites = useWorksites();
  const orgs = useOrganizations();
  const { state, refreshing } = sectionState(worksites, (list: Location[]) => list.length === 0);
  const rows = worksites.data ?? [];
  return (
    <Stack gap="md">
      <div>
        <Title order={1}>Worksites</Title>
        <Text size="sm" c="var(--haws-text-muted)">
          {rows.length
            ? `${rows.length} worksites · read-only. Enrolled counts load separately.`
            : 'Read-only list of worksites.'}
        </Text>
      </div>
      <SectionCard
        title="Worksites"
        state={state}
        refreshing={refreshing}
        skeleton={
          <Stack gap="xs">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={32} />
            ))}
          </Stack>
        }
        emptyText="No worksites loaded yet. An administrator loads them with the project seed."
        errorTitle="Could not load the worksites"
        errorMessage={worksites.error?.message}
        onRetry={() => void worksites.refetch()}
      >
        <Table.ScrollContainer minWidth={520}>
          <Table verticalSpacing="xs" aria-label="Worksites">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Worksite</Table.Th>
                <Table.Th>Altitude</Table.Th>
                <Table.Th>Principal company</Table.Th>
                <Table.Th>Enrolled</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((l) => {
                const alt = l.position?.altitude;
                return (
                  <Table.Tr key={l.id}>
                    <Table.Td>
                      <Stack gap={2}>
                        <Anchor component={Link} to={`/worksites/${l.id}`} fw={600} size="sm">
                          {l.name}
                        </Anchor>
                        {isExtremeAltitude(alt) && (
                          <Group gap={6}>
                            <ExtremeBadge />
                            <Text size="xs" c="var(--haws-review-text)">
                              Verify SEREMI authorization
                            </Text>
                          </Group>
                        )}
                      </Stack>
                    </Table.Td>
                    <Table.Td className="haws-num">
                      {alt !== undefined ? `${alt.toLocaleString('en-US')} m` : 'Unknown'}
                    </Table.Td>
                    <Table.Td>{principalName(l, orgs.data ?? [])}</Table.Td>
                    <Table.Td>{l.id && <EnrolledCount locationId={l.id} />}</Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </SectionCard>
    </Stack>
  );
}
