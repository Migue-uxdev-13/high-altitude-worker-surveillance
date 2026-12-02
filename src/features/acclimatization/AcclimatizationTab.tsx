import { Button, Group, Paper, Skeleton, Stack, Text } from '@mantine/core';
import { IconMountain, IconPlus } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import { Link } from 'react-router';
import { StatusAlert } from '@/components/status';
import {
  ascentAlert,
  ascentControls,
  suggestedControlType,
  type Ascent,
} from '@/domain/acclimatization';
import { useCurrentAssignments } from '@/features/occupational/api';
import { EnrollAction } from '@/features/occupational/ExposureSection';
import { useChartContext } from '@/features/patients/chartContext';
import { useAscents, useControlValues } from './api';
import { AscentTable } from './AscentTable';
import {
  ACCL_NOTE,
  ascentTitle,
  ARCHIVED,
  controlsCount,
  EMPTY,
  LOAD_ERROR,
  NEW_CONTROL,
  NOT_ENROLLED,
  NOT_ENROLLED_TEXT,
  PREVIOUS,
  VALUES_ERROR,
} from './labels';
import './acclimatization.css';

/**
 * Acclimatization tab (spec 009 FR-007 to FR-012, DS78–DS80): one compact table per ascent, the
 * current one open and the previous ones collapsed. Separate from the fitness light (D13).
 */

function NewControlButton({ patientId, ascents }: { patientId: string; ascents: Ascent[] }) {
  const type = suggestedControlType(ascents, dayjs().format());
  return (
    <Button
      component={Link}
      to={`/patients/${patientId}/evaluations/new/type?type=${type}`}
      size="xs"
      variant="default"
      leftSection={<IconPlus size={14} />}
    >
      {NEW_CONTROL}
    </Button>
  );
}

/** An ascent with its values; previous ascents read them only once opened. */
function AscentBody({ patientId, ascent }: { patientId: string; ascent: Ascent }) {
  const ids = ascentControls(ascent).map((c) => c.encounterId);
  const values = useControlValues(patientId, ids);
  if (values.isError)
    return (
      <StatusAlert tone="unfit" title={VALUES_ERROR}>
        <Button size="xs" variant="default" mt={4} onClick={values.retry}>
          Retry
        </Button>
      </StatusAlert>
    );
  return (
    <AscentTable
      ascent={ascent}
      values={values.values}
      alertOn={ascentAlert(ascent, values.values)}
    />
  );
}

function PreviousAscent({ patientId, ascent }: { patientId: string; ascent: Ascent }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="haws-focus">
        <Text span fw={500} size="sm">
          {ascentTitle(ascent)}
        </Text>{' '}
        <Text span size="xs" c="var(--haws-text-muted)">
          · {controlsCount(ascentControls(ascent).length)}
        </Text>
      </summary>
      {open && (
        <Stack mt="sm">
          <AscentBody patientId={patientId} ascent={ascent} />
        </Stack>
      )}
    </details>
  );
}

function Empty({
  icon,
  title,
  children,
}: {
  icon?: boolean;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <Paper p="xl">
      <Stack align="center" gap="sm" ta="center">
        {icon && <IconMountain size={32} stroke={1.5} color="var(--haws-text-muted)" aria-hidden />}
        <Text fw={600}>{title}</Text>
        {children}
      </Stack>
    </Paper>
  );
}

export function AcclimatizationTab() {
  const { patientId, record, archived } = useChartContext();
  const current = useCurrentAssignments(patientId);
  const enrolled = (current.data?.length ?? 0) > 0;
  const { ascents, isPending, isError, retry } = useAscents(patientId, enrolled);

  if (current.isPending) return <Paper p="md" aria-busy="true" h={120} />;
  if (!enrolled)
    return (
      <Empty icon title={NOT_ENROLLED}>
        <Text size="sm" c="var(--haws-text-muted)" maw={460}>
          {NOT_ENROLLED_TEXT}
        </Text>
        <EnrollAction record={record} />
      </Empty>
    );
  if (isError)
    return (
      <StatusAlert tone="unfit" title={LOAD_ERROR}>
        <Button size="xs" variant="default" mt={4} onClick={retry}>
          Retry
        </Button>
      </StatusAlert>
    );
  if (isPending || !ascents)
    return (
      <Stack gap="sm" aria-busy="true">
        <Skeleton height={20} width={320} />
        <Skeleton height={280} />
      </Stack>
    );

  const editable = !archived;
  if (!ascents.length)
    return (
      <Empty title={EMPTY}>
        {editable ? (
          <NewControlButton patientId={patientId} ascents={ascents} />
        ) : (
          <Text size="sm">{ARCHIVED}</Text>
        )}
      </Empty>
    );

  const [latest, ...previous] = ascents;
  return (
    <Stack gap="md">
      <Text size="sm" c="var(--haws-text-muted)">
        {ACCL_NOTE}
      </Text>
      {archived && (
        <StatusAlert tone="neutral" title={ARCHIVED}>
          {null}
        </StatusAlert>
      )}
      <Paper p="md">
        <Stack gap="sm">
          <Group justify="space-between" wrap="wrap">
            <Text fw={600} fz={17} component="h2">
              {ascentTitle(latest!)}
            </Text>
            {editable && <NewControlButton patientId={patientId} ascents={ascents} />}
          </Group>
          <AscentBody patientId={patientId} ascent={latest!} />
        </Stack>
      </Paper>
      {previous.length > 0 && (
        <Paper p="md">
          <Stack gap="sm">
            <Text fw={600} fz={15} component="h2">
              {PREVIOUS}
            </Text>
            {previous.map((a) => (
              <PreviousAscent key={a.key} patientId={patientId} ascent={a} />
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
