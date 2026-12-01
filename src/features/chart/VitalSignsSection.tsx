import { Button, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core';
import { IconClock } from '@tabler/icons-react';
import { useState } from 'react';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { VITAL_LABELS, type VitalKey } from '@/domain/vitals';
import { useVitalsLatest } from './api';
import { AnnulRecordAction } from '@/features/evaluations/AnnulActions';
import { VitalHistoryModal } from './VitalHistoryModal';
import { VitalTile } from './VitalTile';

/** Vital signs: 8 tiles with the latest value, unit and date, and their history (DS29, FR-009 to FR-019). */
export function VitalSignsSection({
  patientId,
  editable = false,
}: {
  patientId: string;
  editable?: boolean;
}) {
  const query = useVitalsLatest(patientId);
  // The section is never "empty": tiles without data say "Not recorded" (FR-010).
  const { state, refreshing } = sectionState(query, () => false);
  const [historyKey, setHistoryKey] = useState<VitalKey | null>(null);

  return (
    <>
      <SectionCard
        title="Vital signs"
        state={state}
        refreshing={refreshing}
        actions={
          <Button
            variant="subtle"
            size="xs"
            leftSection={<IconClock size={14} stroke={1.75} />}
            onClick={() => setHistoryKey('spo2')}
          >
            View history
          </Button>
        }
        skeleton={
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} height={92} radius="sm" />
            ))}
          </SimpleGrid>
        }
        emptyText=""
        errorTitle="Could not load vital signs"
        onRetry={() => void query.refetch()}
      >
        <Stack gap="sm">
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            {query.data?.map((summary) => (
              <VitalTile
                key={summary.key}
                label={VITAL_LABELS[summary.key]}
                summary={summary}
                onOpen={() => setHistoryKey(summary.key)}
              />
            ))}
          </SimpleGrid>
          <Text size="xs" c="dimmed">
            Latest value of each measure. Select a tile to see its history.
          </Text>
        </Stack>
      </SectionCard>
      <VitalHistoryModal
        patientId={patientId}
        vitalKey={historyKey}
        onChange={setHistoryKey}
        onClose={() => setHistoryKey(null)}
        rowAction={
          editable
            ? (observation, description) => (
                <AnnulRecordAction
                  patientId={patientId}
                  resource={observation}
                  label={description}
                  description={description}
                  context="Vital signs"
                />
              )
            : undefined
        }
      />
    </>
  );
}
