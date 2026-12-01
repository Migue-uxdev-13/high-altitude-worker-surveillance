import { Collapse, Text, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import { useId } from 'react';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import type { ConditionItem } from '@/domain/conditions';
import { useConditions, type Capped } from './api';
import { CapNote, ListRow, ListSkeleton, PlainList, SinceLine } from './sectionParts';

function Rows({ items }: { items: ConditionItem[] }) {
  return (
    <PlainList>
      {items.map((c) => (
        <ListRow key={c.id} title={c.name}>
          <SinceLine date={c.onset} />
        </ListRow>
      ))}
    </PlainList>
  );
}

/** Active conditions: diseases first, findings collapsed (D11, DS30, FR-020 to FR-024). */
export function ConditionsSection({ patientId }: { patientId: string }) {
  const query = useConditions(patientId);
  const { state, refreshing } = sectionState(
    query,
    (d: Capped<{ disorders: unknown[]; findings: unknown[] }>) => d.items.disorders.length + d.items.findings.length === 0,
  );
  const [findingsOpen, { toggle }] = useDisclosure(false);
  const findingsId = useId();
  const data = query.data;

  return (
    <SectionCard
      title="Active conditions"
      state={state}
      refreshing={refreshing}
      skeleton={<ListSkeleton />}
      emptyText="No active conditions recorded."
      errorTitle="Could not load conditions"
      onRetry={() => void query.refetch()}
    >
      {data && (
        <>
          {data.items.disorders.length > 0 ? (
            <Rows items={data.items.disorders} />
          ) : (
            <Text size="sm" c="dimmed">
              No active diseases recorded.
            </Text>
          )}
          {data.items.findings.length > 0 && (
            <>
              <UnstyledButton
                onClick={toggle}
                aria-expanded={findingsOpen}
                aria-controls={findingsId}
                className="haws-focus"
                mt="sm"
                style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--haws-text-muted, inherit)' }}
              >
                {findingsOpen ? <IconChevronDown size={16} stroke={1.75} /> : <IconChevronRight size={16} stroke={1.75} />}
                <Text size="sm" fw={500} inherit>
                  Findings ({data.items.findings.length}) · not diseases
                </Text>
              </UnstyledButton>
              <Collapse expanded={findingsOpen} id={findingsId}>
                <Rows items={data.items.findings} />
              </Collapse>
            </>
          )}
          <CapNote shown={data.shown} total={data.total} />
        </>
      )}
    </SectionCard>
  );
}
