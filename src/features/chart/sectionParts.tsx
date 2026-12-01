import { Skeleton, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { formatDate } from '@/features/patients/format';

/** Shared pieces of the list sections (conditions, medications). */

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Stack gap="sm">
      {Array.from({ length: rows }, (_, i) => (
        <Stack key={i} gap={4}>
          <Skeleton height={14} width="60%" radius="sm" />
          <Skeleton height={10} width="35%" radius="sm" />
        </Stack>
      ))}
    </Stack>
  );
}

export function ListRow({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li
      style={{
        padding: 'var(--mantine-spacing-xs) 0',
        borderBottom: '1px solid var(--haws-border)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" fw={500}>
          {title}
        </Text>
        {children}
      </div>
      {action}
    </li>
  );
}

export function SinceLine({ date }: { date?: string }) {
  return date ? (
    <Text size="xs" c="dimmed" className="haws-num">
      Since {formatDate(date)}
    </Text>
  ) : null;
}

export function CapNote({ shown, total }: { shown: number; total: number }) {
  return total > shown ? (
    <Text size="xs" c="dimmed" mt="xs" className="haws-num">
      Showing {shown} of {total}
    </Text>
  ) : null;
}

export function PlainList({ children }: { children: ReactNode }) {
  return <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{children}</ul>;
}
