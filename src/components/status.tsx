import { Alert, Badge, type AlertProps, type BadgeProps } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArchive,
  IconCircleCheck,
  IconInfoCircle,
  IconUserOff,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';

/** Tones from docs/design/components/Alert.md and Badge.md, backed by --haws-* variables. */
export type Tone = 'info' | 'review' | 'unfit' | 'neutral' | 'primary' | 'fit';

const toneVars: Record<Tone, { bg: string; border: string; text: string }> = {
  info: {
    bg: 'var(--haws-primary-soft)',
    border: 'var(--haws-primary)',
    text: 'var(--haws-primary-soft-text)',
  },
  primary: {
    bg: 'var(--haws-primary-soft)',
    border: 'var(--haws-primary)',
    text: 'var(--haws-primary-soft-text)',
  },
  review: {
    bg: 'var(--haws-review-surface)',
    border: 'var(--haws-review-border)',
    text: 'var(--haws-review-text)',
  },
  unfit: {
    bg: 'var(--haws-unfit-surface)',
    border: 'var(--haws-unfit-border)',
    text: 'var(--haws-unfit-text)',
  },
  neutral: {
    bg: 'var(--haws-surface-muted)',
    border: 'var(--haws-border)',
    text: 'var(--haws-text)',
  },
  fit: {
    bg: 'var(--haws-fit-surface)',
    border: 'var(--haws-fit-border)',
    text: 'var(--haws-fit-text)',
  },
};

const toneIcons: Record<Tone, ReactNode> = {
  info: <IconInfoCircle size={20} stroke={1.75} />,
  primary: <IconInfoCircle size={20} stroke={1.75} />,
  review: <IconAlertTriangle size={20} stroke={1.75} />,
  unfit: <IconAlertTriangle size={20} stroke={1.75} />,
  neutral: <IconInfoCircle size={20} stroke={1.75} />,
  fit: <IconCircleCheck size={20} stroke={1.75} />,
};

export function StatusAlert({ tone, ...props }: AlertProps & { tone: Tone }) {
  const v = toneVars[tone];
  return (
    <Alert
      radius="sm"
      variant="light"
      icon={toneIcons[tone]}
      styles={{
        root: { background: v.bg, border: `1px solid ${v.border}` },
        title: { color: v.text },
        message: { color: v.text },
        icon: { color: v.text },
      }}
      {...props}
    />
  );
}

export function StatusBadge({
  tone,
  icon,
  ...props
}: BadgeProps & { tone: Tone; icon?: ReactNode }) {
  const v = toneVars[tone];
  return (
    <Badge
      variant="light"
      radius="sm"
      leftSection={icon}
      styles={{ root: { background: v.bg, color: v.text, border: `1px solid ${v.border}` } }}
      {...props}
    />
  );
}

export const ArchivedBadge = () => (
  <StatusBadge tone="neutral" icon={<IconArchive size={14} stroke={1.75} />}>
    Archived
  </StatusBadge>
);

export const ActiveBadge = () => (
  <StatusBadge tone="primary" icon={<IconCircleCheck size={14} stroke={1.75} />}>
    Active
  </StatusBadge>
);

export const NotEnrolledBadge = () => (
  <StatusBadge tone="neutral" icon={<IconUserOff size={14} stroke={1.75} />}>
    Not enrolled
  </StatusBadge>
);
