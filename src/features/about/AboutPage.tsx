import { Stack, Text, Title } from '@mantine/core';
import { StatusAlert } from '@/components/status';

/** Minimal About page (spec 002). Full content (DS34) arrives in a later spec. No server URL (DS37). */
export function AboutPage() {
  return (
    <Stack gap="md" maw={760}>
      <Title order={1}>About</Title>
      <Text>
        High-Altitude Worker Surveillance helps occupational health clinicians follow the health of
        mine workers exposed to high altitude, using HL7 FHIR R4.
      </Text>
      <StatusAlert tone="info" title="Decision support only">
        This app supports clinical decisions. Fitness for work is signed by a physician.
      </StatusAlert>
      <StatusAlert tone="info" title="Synthetic data only">
        All patients are synthetic (Synthea and project test data). No real patients are stored.
      </StatusAlert>
      <Text size="sm" c="dimmed">
        FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy
      </Text>
    </Stack>
  );
}
