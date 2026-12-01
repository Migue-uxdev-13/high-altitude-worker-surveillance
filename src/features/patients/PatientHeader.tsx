import { Group, Paper, Stack, Text, Title } from '@mantine/core';
import type { Patient } from 'fhir/r4';
import type { ReactNode } from 'react';
import { ActiveBadge, ArchivedBadge } from '@/components/status';
import { SurveillanceBadge } from '@/features/occupational/SurveillanceBadge';
import { displayName, genderLabel, isArchived, patientRut } from '@/domain/patient';
import { formatRut } from '@/domain/rut';
import { formatBirthDate } from './format';

/** Identity strip (PatientHeader.md): name, gender, birth date (age), RUT, status badges, actions. */
export function PatientHeader({ patient, actions }: { patient: Patient; actions?: ReactNode }) {
  const rut = patientRut(patient);
  return (
    <Paper withBorder p="md" radius="md" style={{ background: 'var(--haws-surface)' }}>
      <Group justify="space-between" wrap="wrap" align="flex-start" gap="md">
        <Stack gap={4}>
          <Title order={2}>{displayName(patient)}</Title>
          <Text size="sm" c="dimmed" className="haws-num">
            {genderLabel(patient.gender)} · {formatBirthDate(patient.birthDate)} ·{' '}
            <Text span ff={rut ? 'monospace' : undefined} inherit>
              {rut ? formatRut(rut) : 'No RUT'}
            </Text>
          </Text>
          <Group gap="xs" mt={4}>
            {isArchived(patient) ? <ArchivedBadge /> : <ActiveBadge />}
            {patient.id && <SurveillanceBadge patientId={patient.id} />}
          </Group>
        </Stack>
        {actions && <Group gap="sm">{actions}</Group>}
      </Group>
    </Paper>
  );
}
