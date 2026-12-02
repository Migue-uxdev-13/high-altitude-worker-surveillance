import { Anchor, Group, Paper, Skeleton, Stack, Table, Text } from '@mantine/core';
import { Link } from 'react-router';
import { StatusBadge, type Tone } from '@/components/status';
import type { ExamRow, ExamRowStatus } from '@/domain/examRows';
import { formatDate } from '@/features/patients/format';

/** Exams and their validity (DS72, spec 008 FR-013, FR-014). */

const STATUS: Record<Exclude<ExamRowStatus, 'none'>, { label: string; tone: Tone }> = {
  valid: { label: 'Valid', tone: 'fit' },
  'due-soon': { label: 'Due soon', tone: 'review' },
  expired: { label: 'Expired', tone: 'unfit' },
  required: { label: 'Required', tone: 'review' },
};

function Dash() {
  return <span aria-label="Not applicable">—</span>;
}

export function ExamsTable({
  rows,
  patientId,
  extrasError,
}: {
  rows?: ExamRow[];
  patientId: string;
  extrasError?: boolean;
}) {
  return (
    <Paper p="md">
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap">
          <Text fw={600} fz={17} component="h2">
            Exams
          </Text>
          <Text size="xs" c="var(--haws-text-muted)">
            Status applies to the occupational exam and the chest X-ray
          </Text>
        </Group>
        {!rows ? (
          <Stack gap={6} aria-busy="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} height={28} />
            ))}
          </Stack>
        ) : (
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing="xs" aria-label="Exams and their validity">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Exam</Table.Th>
                  <Table.Th>Date</Table.Th>
                  <Table.Th>Result / value</Table.Th>
                  <Table.Th>Valid until</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((r) => (
                  <Table.Tr key={r.key}>
                    <Table.Td>
                      <Text size="sm" fw={600}>
                        {r.encounter ? (
                          <Anchor
                            component={Link}
                            to={`/patients/${patientId}/evaluations/${r.encounter}`}
                            size="sm"
                            fw={600}
                          >
                            {r.exam}
                          </Anchor>
                        ) : (
                          r.exam
                        )}
                      </Text>
                      {r.sub && (
                        <Text size="xs" c="var(--haws-text-muted)">
                          {r.sub}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td className="haws-num">
                      {r.date ? formatDate(r.date) : <Dash />}
                    </Table.Td>
                    <Table.Td>{r.value}</Table.Td>
                    <Table.Td className="haws-num">
                      {r.validUntil ? formatDate(r.validUntil) : <Dash />}
                    </Table.Td>
                    <Table.Td>
                      {r.status === 'none' ? (
                        <Dash />
                      ) : (
                        <StatusBadge tone={STATUS[r.status].tone}>
                          {STATUS[r.status].label}
                        </StatusBadge>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        {extrasError && (
          <Text size="xs" c="var(--haws-text-muted)">
            The ECG and sleep (PSQI) rows could not be loaded.
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
