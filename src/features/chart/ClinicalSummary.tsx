import { SimpleGrid, Stack } from '@mantine/core';
import { ConditionsSection } from './ConditionsSection';
import { MedicationsSection } from './MedicationsSection';
import { VitalSignsSection } from './VitalSignsSection';

/**
 * Read-only clinical summary of the patient chart (DS29): vital signs full width, then active
 * conditions and active medications in two columns (one on narrow screens). Each section runs its
 * own query and loads, empties and fails on its own (constitution VII).
 */
export function ClinicalSummary({ patientId }: { patientId: string }) {
  return (
    <Stack gap="md">
      <VitalSignsSection patientId={patientId} />
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <ConditionsSection patientId={patientId} />
        <MedicationsSection patientId={patientId} />
      </SimpleGrid>
    </Stack>
  );
}
