import { List, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { StatusAlert } from '@/components/status';

/**
 * About (About.dc.html, DS34, DS37; spec 004 contracts/deliverables.md §About).
 * Never shows the FHIR server URL or any credential (constitution III).
 */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap="xs" component="section">
      <Title order={2} fz="lg">
        {title}
      </Title>
      {children}
    </Stack>
  );
}

export function AboutPage() {
  return (
    <Stack gap="lg" maw={760}>
      <Title order={1}>About</Title>
      <Text>
        High-Altitude Worker Surveillance is a clinical tool for occupational physicians and nurses at
        mining-site clinics and mutualidades. It reads and writes patient records on a FHIR R4 server.
      </Text>

      <StatusAlert tone="info" title="Decision support only">
        The app organizes clinical data to support a decision. Fitness for work is signed by a physician.
      </StatusAlert>
      <StatusAlert tone="review" title="Synthetic data only">
        All patients on this server are fictitious (generated with Synthea or entered for testing). Do not
        enter real patient data.
      </StatusAlert>

      <Section title="What this version does">
        <List size="sm" spacing={4}>
          <List.Item>Lists and searches patients by name, with pagination.</List.Item>
          <List.Item>Creates and edits patients, keeping identifiers and extensions it does not manage.</List.Item>
          <List.Item>
            Shows the patient chart: latest vital signs, active conditions and active medications.
          </List.Item>
          <List.Item>Shows the history of each vital sign.</List.Item>
          <List.Item>
            Archives, restores and permanently deletes patients, with an audit record for each action.
          </List.Item>
          <List.Item>Loads lists quickly despite the slow server (one small search per row).</List.Item>
        </List>
      </Section>

      <Section title="Regulatory references">
        <List size="sm" spacing={4}>
          <List.Item>Ley 16.744 on occupational accidents and diseases.</List.Item>
          <List.Item>
            DS 594/1999, amended by DS 28/2012 (MINSAL): definition of workers exposed above 3,000 m.
          </List.Item>
          <List.Item>MINSAL technical guide on chronic intermittent hypobaria at high altitude (2013).</List.Item>
          <List.Item>Ley 21.668 (2024) on interoperable clinical records, and HL7 Chile CL Core.</List.Item>
        </List>
      </Section>

      <Section title="Server and performance">
        <Text size="sm">
          Requests go through a server-side proxy that adds the credential; the browser never sees it. FHIR
          searches can take 10 to 40 s, so each section of a screen loads on its own.
        </Text>
      </Section>

      <Text size="xs" c="dimmed" className="haws-num" pt="md" style={{ borderTop: '1px solid var(--haws-border)' }}>
        Version {__APP_VERSION__} · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy
      </Text>
    </Stack>
  );
}
