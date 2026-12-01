import { Stack } from '@mantine/core';
import { ClinicalSummary } from '@/features/chart/ClinicalSummary';
import { ExposureSection } from '@/features/occupational/ExposureSection';
import { useChartContext } from './chartContext';

/** Overview tab: occupational exposure (spec 006) and the clinical summary (spec 003). */
export function OverviewTab() {
  const { patientId, record, archived } = useChartContext();
  // Occupational exposure goes before the vital signs (DS59)
  return (
    <Stack gap="md">
      <ExposureSection record={record} editable={!archived} />
      <ClinicalSummary patientId={patientId} gender={record.resource.gender} editable={!archived} />
    </Stack>
  );
}
