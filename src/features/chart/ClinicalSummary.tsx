import { SimpleGrid, Skeleton, Stack } from '@mantine/core';
import { SectionCard } from '@/components/SectionCard';

/**
 * Read-only clinical summary of the patient chart (DS29): vital signs full width, then active
 * conditions and active medications in two columns (one on narrow screens). Each section loads,
 * empties and fails on its own (constitution VII).
 */
export function ClinicalSummary({ patientId }: { patientId: string }) {
  void patientId;
  const placeholder = (title: string) => (
    <SectionCard
      title={title}
      state="loading"
      skeleton={<Skeleton height={80} radius="sm" />}
      emptyText=""
      errorTitle=""
      onRetry={() => {}}
    />
  );
  return (
    <Stack gap="md">
      {placeholder('Vital signs')}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        {placeholder('Active conditions')}
        {placeholder('Active medications')}
      </SimpleGrid>
    </Stack>
  );
}
