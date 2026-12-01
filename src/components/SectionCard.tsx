import { Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { SLOW_AFTER_MS, type SectionState } from './sectionState';
import { StatusAlert } from './status';

/**
 * One block of the patient chart that loads, empties and fails on its own
 * (docs/design/components/SectionCard.md, spec 003 contracts/ui-components.md §SectionCard).
 */

function useSlow(active: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);
  return active && slow;
}

export interface SectionCardProps {
  title: string;
  state: SectionState;
  refreshing?: boolean;
  /** Placeholder in the shape of the content. */
  skeleton: ReactNode;
  emptyText: string;
  errorTitle: string;
  errorMessage?: string;
  onRetry: () => void;
  /** Up to two `subtle` buttons. */
  actions?: ReactNode;
  children?: ReactNode;
}

export function SectionCard(props: SectionCardProps) {
  const { title, state, refreshing, skeleton, emptyText, errorTitle, errorMessage, onRetry, actions, children } = props;
  const titleId = useId();
  const slow = useSlow(state === 'loading');

  return (
    <Card
      withBorder
      radius="md"
      padding={0}
      component="section"
      aria-labelledby={titleId}
      aria-busy={state === 'loading' || refreshing ? true : undefined}
      style={{ background: 'var(--haws-surface)' }}
    >
      <Group justify="space-between" wrap="nowrap" px="md" py="sm" gap="sm">
        <Group gap="xs" wrap="nowrap">
          <Title order={3} id={titleId} fz="lg">
            {title}
          </Title>
          {refreshing && <Loader size="xs" aria-label={`Updating ${title.toLowerCase()}`} />}
        </Group>
        {actions && <Group gap={4}>{actions}</Group>}
      </Group>
      <Card.Section withBorder inheritPadding={false} />
      <div style={{ padding: 'var(--mantine-spacing-md)' }}>
        {state === 'loading' && (
          <Stack gap="sm">
            {skeleton}
            {slow && (
              <Text size="sm" c="dimmed" aria-live="polite">
                Still loading — FHIR searches can take up to 40 s.
              </Text>
            )}
          </Stack>
        )}
        {state === 'error' && (
          <StatusAlert tone="unfit" title={errorTitle}>
            <Stack gap="xs" align="flex-start">
              <Text size="sm">
                {errorMessage ? `${errorMessage} ` : ''}Other sections are not affected.
              </Text>
              <Button size="xs" variant="default" onClick={onRetry}>
                Retry
              </Button>
            </Stack>
          </StatusAlert>
        )}
        {state === 'empty' && (
          <Text size="sm" c="dimmed">
            {emptyText}
          </Text>
        )}
        {state === 'ready' && children}
      </div>
    </Card>
  );
}
