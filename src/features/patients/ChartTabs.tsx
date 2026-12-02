import { Group, UnstyledButton } from '@mantine/core';
import { NavLink } from 'react-router';

/** Chart tabs Overview · Surveillance · Evaluations (DS42, DS66). Links, so the URL can be shared. */
export function ChartTabs({ patientId }: { patientId: string }) {
  const tab = (to: string, label: string, end: boolean) => (
    <UnstyledButton component={NavLink} to={to} end={end} className="haws-tab haws-focus">
      {label}
    </UnstyledButton>
  );
  return (
    <Group
      component="nav"
      aria-label="Patient chart"
      gap={4}
      style={{ borderBottom: '1px solid var(--haws-border)' }}
    >
      {tab(`/patients/${patientId}`, 'Overview', true)}
      {tab(`/patients/${patientId}/surveillance`, 'Surveillance', true)}
      {tab(`/patients/${patientId}/evaluations`, 'Evaluations', true)}
    </Group>
  );
}
