import { Skeleton, Stack, Text } from '@mantine/core';
import dayjs from 'dayjs';
import { StatusBadge } from '@/components/status';
import { decisionView } from '@/domain/fitnessDecision';
import { localToday } from '@/fhir/occupationalSearch';
import { useCurrentAssignments } from '@/features/occupational/api';
import { useDecisions } from './api';

/**
 * Fitness column of the patient list: the physician's last decision and its validity, a stored
 * record read with one search. The list never computes the fitness light (D12). Only enrolled
 * patients read decisions; the surveillance cell already loaded their assignment.
 */
export function DecisionCell({ patientId }: { patientId: string }) {
  const current = useCurrentAssignments(patientId);
  const enrolled = (current.data?.length ?? 0) > 0;
  const decisions = useDecisions(patientId, enrolled);
  if (current.isPending || (enrolled && decisions.isPending))
    return <Skeleton height={20} width={110} radius="sm" aria-label="Loading fitness decision" />;
  if (current.isError || decisions.isError)
    return (
      <Text size="xs" c="var(--haws-text-muted)">
        Unavailable
      </Text>
    );
  if (!enrolled)
    return (
      <Text size="sm" c="var(--haws-text-muted)" aria-label="Not applicable">
        —
      </Text>
    );
  const last = decisions.data?.[0];
  if (!last)
    return (
      <Text size="xs" c="var(--haws-text-muted)">
        No decision
      </Text>
    );
  const v = decisionView(last, { today: localToday() });
  const expired = v.validity.kind === 'expired';
  return (
    <Stack gap={2} align="flex-start">
      <StatusBadge tone={expired ? 'review' : v.tone}>{v.label}</StatusBadge>
      <Text size="xs" c={expired ? 'var(--haws-review-text)' : 'var(--haws-text-muted)'}>
        {v.validity.kind === 'none'
          ? `On ${dayjs(v.date).format('D MMM YYYY')}`
          : `${expired ? 'Expired' : 'Valid until'} ${dayjs(v.validity.date).format('D MMM YYYY')}`}
      </Text>
    </Stack>
  );
}
