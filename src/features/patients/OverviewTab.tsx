import { Stack } from '@mantine/core';
import { ClinicalSummary } from '@/features/chart/ClinicalSummary';
import { ExposureSection } from '@/features/occupational/ExposureSection';
import { useEnrolledFitness } from '@/features/surveillance/api';
import { CompactFitnessLight } from '@/features/surveillance/FitnessPanel';
import { useChartContext } from './chartContext';

/** Overview tab: compact fitness light (spec 008), occupational exposure (spec 006) and the clinical summary (spec 003). */
export function OverviewTab() {
  const { patientId, record, archived } = useChartContext();
  const fitness = useEnrolledFitness(record.resource);
  // Compact fitness light (enrolled only, DS70), then occupational exposure before the vital signs (DS59)
  return (
    <Stack gap="md">
      {fitness.enrolled && <CompactFitnessLight state={fitness.light} patientId={patientId} />}
      <ExposureSection record={record} editable={!archived} />
      <ClinicalSummary patientId={patientId} gender={record.resource.gender} editable={!archived} />
    </Stack>
  );
}
