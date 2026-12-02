import { Button, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconMountain } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import type { Observation } from 'fhir/r4';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { examRows } from '@/domain/examRows';
import { assignmentView } from '@/domain/occupational';
import { displayName } from '@/domain/patient';
import { localToday } from '@/fhir/occupationalSearch';
import { useEvaluations } from '@/features/evaluations/api';
import { ChangeWorksiteDialog } from '@/features/occupational/AssignmentDialogs';
import { occupationalKeys, useAssignmentContext } from '@/features/occupational/api';
import { EnrollAction } from '@/features/occupational/ExposureSection';
import { worksiteLabel } from '@/features/occupational/labels';
import { ExtremeBadge } from '@/features/occupational/SurveillanceBadge';
import { useChartContext } from '@/features/patients/chartContext';
import { TrendsSection } from '@/features/trends/TrendsSection';
import { useEnrolledFitness } from './api';
import { DecisionCard } from './DecisionCard';
import { ExamsTable } from './ExamsTable';
import { FitnessPanel } from './FitnessPanel';
import { RecordDecisionDialog } from './RecordDecisionDialog';

/** Surveillance tab (spec 008, DS66–DS74): fitness light, physician decision, exposure and exams. */

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Text size="xs" c="var(--haws-text-muted)">
        {label}
      </Text>
      <Text size="sm" fw={500}>
        {value}
      </Text>
    </div>
  );
}

function NotEnrolled() {
  const { record } = useChartContext();
  return (
    <Paper p="xl">
      <Stack align="center" gap="sm" ta="center">
        <IconMountain size={32} stroke={1.5} color="var(--haws-text-muted)" aria-hidden />
        <Text fw={600}>Surveillance applies to enrolled patients.</Text>
        <Text size="sm" c="var(--haws-text-muted)" maw={460}>
          Enroll the patient to see the fitness light, the physician decision and the exams.
        </Text>
        <EnrollAction record={record} />
      </Stack>
    </Paper>
  );
}

export function SurveillanceTab() {
  const { patientId, record, archived } = useChartContext();
  const qc = useQueryClient();
  const fitness = useEnrolledFitness(record.resource);
  const { ctx } = useAssignmentContext();
  const evaluations = useEvaluations(patientId);
  const [params, setParams] = useSearchParams();
  const [recording, setRecording] = useState(false);
  const [changing, setChanging] = useState(false);
  const editable = !archived;

  // The header's "Record fitness decision" opens the dialog through ?record=1 (DS66).
  const fromHeader = params.get('record') === '1';
  const closeRecording = () => {
    setRecording(false);
    if (fromHeader) setParams({}, { replace: true });
  };

  if (fitness.current.isPending) return <Paper p="md" aria-busy="true" h={120} />;
  if (!fitness.enrolled) return <NotEnrolled />;

  const current = fitness.current.data?.[0] as Observation & { id: string };
  const view = assignmentView(current, { ...ctx, currentId: current.id });
  const light = fitness.light;
  const ready = light.status === 'ready' ? light : undefined;
  const rows =
    ready && fitness.extras
      ? examRows(ready.snapshot, fitness.extras, ready.result.validity, localToday())
      : undefined;
  const lastEncounterId = evaluations.data?.[0]?.id;
  const subtitle = `${displayName(record.resource)} · ${worksiteLabel(view)}`;

  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <FitnessPanel state={light} patientId={patientId} />
        <DecisionCard
          patientId={patientId}
          editable={editable}
          lastExamDate={ready?.result.validity.exam?.date}
          onRecord={() => setRecording(true)}
        />
      </SimpleGrid>

      <Paper p="md">
        <Stack gap="sm">
          <Group justify="space-between">
            <Group gap={8}>
              <Text fw={600} fz={17} component="h2">
                Current exposure
              </Text>
              {view.extreme && <ExtremeBadge />}
            </Group>
            {editable && (
              <Button variant="subtle" size="xs" onClick={() => setChanging(true)}>
                Change worksite
              </Button>
            )}
          </Group>
          <SimpleGrid cols={{ base: 1, xs: 2, md: 5 }} spacing="sm">
            <Field label="Worksite" value={view.worksiteName} />
            <Field
              label="Altitude"
              value={
                view.altitude !== undefined
                  ? `${view.altitude.toLocaleString('en-US')} m`
                  : 'Altitude unknown'
              }
            />
            <Field label="Employer" value={view.employerName} />
            <Field label="Shift" value={view.shiftLabel} />
            <Field label="Exposure type" value={view.exposureLabel} />
          </SimpleGrid>
        </Stack>
      </Paper>

      <ExamsTable rows={rows} patientId={patientId} extrasError={fitness.extrasError} />

      <TrendsSection patient={record.resource} />

      {editable && (
        <RecordDecisionDialog
          opened={recording || fromHeader}
          onClose={closeRecording}
          patientId={patientId}
          subtitle={subtitle}
          light={light}
          encounterId={lastEncounterId}
        />
      )}
      {editable && (
        <ChangeWorksiteDialog
          patientId={patientId}
          current={current}
          opened={changing}
          onClose={() => setChanging(false)}
          onReload={() => {
            void qc.invalidateQueries({ queryKey: occupationalKeys.current(patientId) });
            setChanging(false);
          }}
        />
      )}
    </Stack>
  );
}
