import { Group, Skeleton } from '@mantine/core';
import { IconMountain } from '@tabler/icons-react';
import { NotEnrolledBadge, StatusBadge } from '@/components/status';
import { surveillanceStatus, type AssignmentView } from '@/domain/occupational';
import { useAssignmentContext, useCurrentAssignments } from './api';
import { worksiteLabel } from './labels';

export function ExtremeBadge() {
  return (
    <StatusBadge tone="review" icon={<IconMountain size={14} stroke={1.75} />}>
      Extreme altitude
    </StatusBadge>
  );
}

/** Badges for a known status (header and list cell share it, DS58, DS63). */
export function SurveillanceBadges({
  view,
  prefix = '',
}: {
  view?: AssignmentView;
  prefix?: string;
}) {
  if (!view) return <NotEnrolledBadge />;
  return (
    <Group gap={4} wrap="wrap">
      <StatusBadge tone="neutral" icon={<IconMountain size={14} stroke={1.75} />}>
        {prefix}
        {worksiteLabel(view)}
      </StatusBadge>
      {view.extreme && <ExtremeBadge />}
    </Group>
  );
}

/** Header badge: "Enrolled · <worksite> · <altitude> m" or "Not enrolled" (DS58). */
export function SurveillanceBadge({ patientId }: { patientId: string }) {
  const current = useCurrentAssignments(patientId);
  const { ctx, ready } = useAssignmentContext();
  if (current.isPending || (current.data?.length && !ready))
    return <Skeleton height={20} width={140} radius="sm" />;
  if (current.isError) return <NotEnrolledBadge />;
  const status = surveillanceStatus(current.data ?? [], ctx);
  return (
    <SurveillanceBadges view={status.enrolled ? status.view : undefined} prefix="Enrolled · " />
  );
}
