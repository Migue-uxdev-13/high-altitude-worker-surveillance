import { Group, UnstyledButton, VisuallyHidden } from '@mantine/core';
import type { Patient } from 'fhir/r4';
import { NavLink } from 'react-router';
import { useEnrolledFitness } from '@/features/surveillance/api';
import { COLOR_WORD } from '@/features/surveillance/labels';
import '@/features/surveillance/surveillance.css';

/**
 * Chart tabs Overview · Surveillance · Evaluations (DS42, DS66). Links, so the URL can be shared.
 * For enrolled patients, Surveillance carries a dot with the fitness light color.
 */
export function ChartTabs({ patientId, patient }: { patientId: string; patient: Patient }) {
  const fitness = useEnrolledFitness(patient);
  const color = fitness.light.status === 'ready' ? fitness.light.result.color : undefined;
  const tab = (to: string, label: string, extra?: React.ReactNode) => (
    <UnstyledButton component={NavLink} to={to} end className="haws-tab haws-focus">
      {label}
      {extra}
    </UnstyledButton>
  );
  return (
    <Group
      component="nav"
      aria-label="Patient chart"
      gap={4}
      style={{ borderBottom: '1px solid var(--haws-border)' }}
    >
      {tab(`/patients/${patientId}`, 'Overview')}
      {tab(
        `/patients/${patientId}/surveillance`,
        'Surveillance',
        fitness.enrolled && color ? (
          <>
            <span className="haws-tab-dot" data-color={color} aria-hidden />
            <VisuallyHidden>, fitness light {COLOR_WORD[color]}</VisuallyHidden>
          </>
        ) : null,
      )}
      {tab(`/patients/${patientId}/evaluations`, 'Evaluations')}
    </Group>
  );
}
