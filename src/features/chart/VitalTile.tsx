import { Group, Paper, Text, UnstyledButton } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { forwardRef } from 'react';
import type { VitalSummary } from '@/domain/vitals';
import { formatDateTime } from '@/features/patients/format';

/** Latest value of one vital sign (docs/design/components/VitalTile.md); opens its history. */
export const VitalTile = forwardRef<HTMLButtonElement, { label: string; summary: VitalSummary; onOpen: () => void }>(
  function VitalTile({ label, summary, onOpen }, ref) {
    const { reading, display, unit, calculated, stale } = summary;
    const date = reading ? `${formatDateTime(reading.date)}${calculated ? ' · calculated from weight and height' : ''}` : '';
    const accessibleName = reading
      ? `${label}: ${display}${unit ? ` ${unit}` : ''}, ${date}${stale ? ', over 12 months old' : ''}. Show history`
      : `${label}: not recorded. Show history`;

    return (
      <UnstyledButton ref={ref} onClick={onOpen} aria-label={accessibleName} className="haws-focus" style={{ display: 'block', borderRadius: 'var(--mantine-radius-sm)' }}>
        <Paper
          withBorder
          radius="sm"
          p="sm"
          h="100%"
          style={{
            background: 'var(--haws-surface)',
            borderColor: stale ? 'var(--haws-review-border)' : undefined,
          }}
        >
          <Text size="sm" c="dimmed">
            {label}
          </Text>
          {reading ? (
            <>
              <Text fz={26} fw={600} className="haws-num" lh={1.25}>
                {display}
                {unit && (
                  <Text span size="sm" c="dimmed" fw={400} ml={4}>
                    {unit}
                  </Text>
                )}
              </Text>
              <Text size="xs" c="dimmed">
                {date}
              </Text>
              {stale && (
                <Group gap={4} mt={4} wrap="nowrap" style={{ color: 'var(--haws-review-text)' }}>
                  <IconAlertTriangle size={14} stroke={1.75} aria-hidden />
                  <Text size="xs" inherit>
                    Over 12 months old
                  </Text>
                </Group>
              )}
            </>
          ) : (
            <Text fz="lg" c="dimmed" lh={1.6}>
              Not recorded
            </Text>
          )}
        </Paper>
      </UnstyledButton>
    );
  },
);
