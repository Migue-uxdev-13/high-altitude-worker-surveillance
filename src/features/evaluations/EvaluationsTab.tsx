import { Anchor, Button, Skeleton, Stack, Table, Text, VisuallyHidden } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { Link } from 'react-router';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { evaluationSummary } from '@/domain/evaluations';
import { useChartContext } from '@/features/patients/chartContext';
import { formatDateTime } from '@/features/patients/format';
import { useEvaluations, type SavedEncounter } from './api';

/** Evaluations tab (EvaluationsTab.dc.html, DS52): newest first, with its own states. */
export function EvaluationsTab() {
  const { patientId, archived } = useChartContext();
  const query = useEvaluations(patientId);
  const { state, refreshing } = sectionState(query, (list: SavedEncounter[]) => list.length === 0);
  const rows = (query.data ?? []).map(evaluationSummary);
  const newEvaluation = !archived && (
    <Button
      component={Link}
      to={`/patients/${patientId}/evaluations/new`}
      leftSection={<IconPlus size={16} stroke={1.75} />}
      size="xs"
    >
      New evaluation
    </Button>
  );

  return (
    <SectionCard
      title="Evaluations"
      state={state}
      refreshing={refreshing}
      skeleton={
        <Stack gap="xs">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={36} />
          ))}
        </Stack>
      }
      emptyText="No evaluations recorded."
      errorTitle="Could not load the evaluations"
      errorMessage={query.error?.message}
      onRetry={() => void query.refetch()}
      actions={state === 'empty' ? newEvaluation : undefined}
    >
      <Stack gap="xs">
        <Text size="sm" c="var(--haws-text-muted)">
          {rows.length} evaluation{rows.length === 1 ? '' : 's'} · newest first
        </Text>
        <Table.ScrollContainer minWidth={480}>
          <Table verticalSpacing="xs" aria-label="Evaluations, newest first">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Date and time</Table.Th>
                <Table.Th>Evaluation type</Table.Th>
                <Table.Th>Professional</Table.Th>
                <Table.Th>
                  <VisuallyHidden>Open</VisuallyHidden>
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td className="haws-num">{formatDateTime(r.date)}</Table.Td>
                  <Table.Td>{r.typeLabel}</Table.Td>
                  <Table.Td>{r.professional ?? '—'}</Table.Td>
                  <Table.Td style={{ textAlign: 'right' }}>
                    <Anchor
                      component={Link}
                      to={`/patients/${patientId}/evaluations/${r.id}`}
                      size="sm"
                      fw={500}
                      aria-label={`Open ${r.typeLabel}, ${formatDateTime(r.date)}`}
                    >
                      Open
                    </Anchor>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Stack>
    </SectionCard>
  );
}
