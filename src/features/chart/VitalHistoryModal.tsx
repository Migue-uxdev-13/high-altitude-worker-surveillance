import { Button, Modal, Select, Skeleton, Stack, Table, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { StatusAlert } from '@/components/status';
import { displayUnit, formatVitalValue, VITAL_KEYS, VITAL_LABELS, type VitalKey } from '@/domain/vitals';
import { formatDateTime } from '@/features/patients/format';
import { useVitalHistory } from './api';

/**
 * History of one vital sign (FR-017 to FR-019, contracts/ui-components.md §VitalHistoryModal).
 * Mantine's Modal traps focus, closes on Escape and returns focus to the element that opened it.
 */
export function VitalHistoryModal({
  patientId,
  vitalKey,
  onChange,
  onClose,
}: {
  patientId: string;
  /** null → closed. */
  vitalKey: VitalKey | null;
  onChange: (key: VitalKey) => void;
  onClose: () => void;
}) {
  const narrow = useMediaQuery('(max-width: 36em)');
  const key = vitalKey ?? 'spo2';
  const label = VITAL_LABELS[key];
  const history = useVitalHistory(patientId, key, vitalKey !== null);
  const readings = history.data?.pages.flatMap((p) => p.readings) ?? [];

  return (
    <Modal opened={vitalKey !== null} onClose={onClose} title={`${label} history`} size="lg" fullScreen={narrow}>
      <Stack gap="md">
        <Select
          label="Measure"
          data={VITAL_KEYS.map((k) => ({ value: k, label: VITAL_LABELS[k] }))}
          value={key}
          onChange={(v) => v && onChange(v as VitalKey)}
          allowDeselect={false}
          checkIconPosition="right"
        />

        {history.isPending && (
          <Stack gap="xs" aria-label={`Loading ${label} history`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} height={28} radius="sm" />
            ))}
          </Stack>
        )}

        {history.isError && !history.data && (
          <StatusAlert tone="unfit" title={`Could not load the ${label} history`}>
            <Button size="xs" variant="default" onClick={() => void history.refetch()}>
              Retry
            </Button>
          </StatusAlert>
        )}

        {history.data && readings.length === 0 && (
          <Text size="sm" c="dimmed">
            No {label} measurements recorded.
          </Text>
        )}

        {readings.length > 0 && (
          <Table striped highlightOnHover aria-label={`${label} history`}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Date</Table.Th>
                <Table.Th>Value</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {readings.map((r) => (
                <Table.Tr key={r.sourceId}>
                  <Table.Td className="haws-num">{formatDateTime(r.date)}</Table.Td>
                  <Table.Td className="haws-num">
                    {formatVitalValue(r)} {displayUnit(r.unit) ?? ''}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}

        {history.data && (
          <Text size="xs" c="dimmed" className="haws-num">
            Showing {readings.length} of {history.data.pages[0]?.total ?? readings.length}
          </Text>
        )}

        {history.hasNextPage && (
          <Button variant="default" onClick={() => void history.fetchNextPage()} loading={history.isFetchingNextPage}>
            Show older measurements
          </Button>
        )}
      </Stack>
    </Modal>
  );
}
