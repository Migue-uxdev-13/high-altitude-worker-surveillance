import { useOutletContext } from 'react-router';
import type { PatientRecord } from './api';

/** What the patient page passes to its tabs (Overview, Evaluations). */
export type ChartContext = { patientId: string; record: PatientRecord; archived: boolean };

export const useChartContext = () => useOutletContext<ChartContext>();
