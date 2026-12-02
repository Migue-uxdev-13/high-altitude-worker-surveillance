import { Table, VisuallyHidden } from '@mantine/core';
import dayjs from 'dayjs';
import { pointValue, type TrendPoint } from '@/domain/trends';
import { SOURCE_LABEL } from '@/features/surveillance/labels';

/** "Show data table": the same points as the chart, newest first (DS76, FR-004). */
export function TrendDataTable({ points, caption }: { points: TrendPoint[]; caption: string }) {
  const rows = [...points].reverse();
  return (
    <Table.ScrollContainer minWidth={420}>
      <Table striped={false} withTableBorder fz="sm" verticalSpacing={6}>
        <caption>
          <VisuallyHidden>{caption}</VisuallyHidden>
        </caption>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Date</Table.Th>
            <Table.Th>Value</Table.Th>
            <Table.Th>Note</Table.Th>
            <Table.Th>Source</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((p) => (
            <Table.Tr key={p.id}>
              <Table.Td>{dayjs(p.date).format('D MMM YYYY')}</Table.Td>
              <Table.Td>
                {pointValue(p)} {p.unit}
              </Table.Td>
              <Table.Td>{p.mark ? `◆ ${p.mark}` : '—'}</Table.Td>
              <Table.Td>{SOURCE_LABEL[p.source]}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
