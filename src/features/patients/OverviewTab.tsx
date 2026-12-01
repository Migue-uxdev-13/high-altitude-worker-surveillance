import { ClinicalSummary } from '@/features/chart/ClinicalSummary';
import { useChartContext } from './chartContext';

/** Overview tab: the clinical summary of spec 003. */
export function OverviewTab() {
  const { patientId, record, archived } = useChartContext();
  return (
    <ClinicalSummary patientId={patientId} gender={record.resource.gender} editable={!archived} />
  );
}
