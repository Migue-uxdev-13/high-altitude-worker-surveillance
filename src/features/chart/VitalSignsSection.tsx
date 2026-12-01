import { SimpleGrid, Skeleton, Stack, Text } from '@mantine/core';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { VITAL_LABELS } from '@/domain/vitals';
import { useVitalsLatest } from './api';
import { VitalTile } from './VitalTile';

/** Vital signs: 8 tiles with the latest value, unit and date (DS29, FR-009 to FR-016). */
export function VitalSignsSection({ patientId }: { patientId: string }) {
  const query = useVitalsLatest(patientId);
  // The section is never "empty": tiles without data say "Not recorded" (FR-010).
  const { state, refreshing } = sectionState(query, () => false);

  return (
    <SectionCard
      title="Vital signs"
      state={state}
      refreshing={refreshing}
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
            <VitalTile key={summary.key} label={VITAL_LABELS[summary.key]} summary={summary} onOpen={() => {}} />
          ))}
        </SimpleGrid>
        <Text size="xs" c="dimmed">
          Latest value of each measure. Select a tile to see its history.
        </Text>
      </Stack>
    </SectionCard>
  );
}
