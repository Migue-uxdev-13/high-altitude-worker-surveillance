import { Button, Skeleton, Stack, Text } from '@mantine/core';
import { useQueries } from '@tanstack/react-query';
import { StatusAlert } from '@/components/status';
import { surveillanceStatus } from '@/domain/occupational';
import { currentAssignmentsQuery, useAssignmentContext, useCurrentAssignments } from './api';
import { SurveillanceBadges } from './SurveillanceBadge';

/**
 * Surveillance column of the patient list (DS63, FR-011). Each cell runs the same 0–1 result
 * query as the chart header, so rows never wait for it (SC-005).
 */
export function SurveillanceCell({ patientId }: { patientId: string }) {
  const current = useCurrentAssignments(patientId);
  const { ctx, ready } = useAssignmentContext();
  if (current.isError) {
    return (
      <Text size="xs" c="var(--haws-text-muted)">
        Unavailable
      </Text>
    );
  }
  if (current.isPending || (current.data.length > 0 && !ready)) {
    return <Skeleton height={20} width={120} radius="sm" aria-label="Loading surveillance" />;
  }
  const status = surveillanceStatus(current.data, ctx);
  return <SurveillanceBadges view={status.enrolled ? status.view : undefined} />;
}

/** One alert over the table when any cell failed, with a Retry for all of them (DS63). */
export function SurveillanceErrorAlert({ patientIds }: { patientIds: string[] }) {
  const queries = useQueries({
    queries: patientIds.map((id) => ({ ...currentAssignmentsQuery(id), enabled: false })),
  });
  const failed = queries.filter((q) => q.isError);
  if (!failed.length) return null;
  return (
    <StatusAlert tone="unfit" title="Surveillance status is unavailable">
      <Stack gap="xs" align="flex-start">
        <Text size="sm">The FHIR server did not respond. The patient list is not affected.</Text>
        <Button size="xs" variant="default" onClick={() => failed.forEach((q) => void q.refetch())}>
          Retry
        </Button>
      </Stack>
    </StatusAlert>
  );
}
