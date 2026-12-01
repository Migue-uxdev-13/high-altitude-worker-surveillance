import { SimpleGrid, Stack } from '@mantine/core';
import type { Patient } from 'fhir/r4';
import { ConditionsSection } from './ConditionsSection';
import { MedicationsSection } from './MedicationsSection';
import { VitalSignsSection } from './VitalSignsSection';

/**
 * Read-only clinical summary of the patient chart (DS29): vital signs full width, then active
 * conditions and active medications in two columns (one on narrow screens). Each section runs its
 * own query and loads, empties and fails on its own (constitution VII).
 */
export function ClinicalSummary({
  patientId,
  gender,
  editable = false,
}: {
  patientId: string;
  gender?: Patient['gender'];
  /** Active patients: add and annul clinical records (spec 005). Archived: read-only. */
  editable?: boolean;
}) {
  return (
    <Stack gap="md">
      <VitalSignsSection patientId={patientId} editable={editable} />
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <ConditionsSection patientId={patientId} gender={gender} editable={editable} />
        <MedicationsSection patientId={patientId} editable={editable} />
      </SimpleGrid>
    </Stack>
  );
}
