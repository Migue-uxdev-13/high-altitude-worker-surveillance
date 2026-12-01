import { Button, Collapse, Text, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconChevronDown, IconChevronRight, IconPlus } from '@tabler/icons-react';
import type { Patient } from 'fhir/r4';
import { useId, useState, type ReactNode } from 'react';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import type { ConditionItem } from '@/domain/conditions';
import { AnnulRecordAction } from '@/features/evaluations/AnnulActions';
import { formatDate } from '@/features/patients/format';
import { AddConditionDialog } from './AddClinicalItemDialogs';
import { useConditions, type Capped } from './api';
import { CapNote, ListRow, ListSkeleton, PlainList, SinceLine } from './sectionParts';

export type ConditionAction = (item: ConditionItem) => ReactNode;

function Rows({ items, action }: { items: ConditionItem[]; action?: ConditionAction }) {
  return (
    <PlainList>
      {items.map((c) => (
        <ListRow key={c.id} title={c.name} action={action?.(c)}>
          {c.addedInThisApp && (
            <Text size="xs" c="dimmed">
              added in this app
            </Text>
          )}
          <SinceLine date={c.onset} />
        </ListRow>
      ))}
    </PlainList>
  );
}

/** Active conditions: diseases first, findings collapsed (D11, DS30, FR-020 to FR-024). */
export function ConditionsSection({
  patientId,
  gender,
  editable = false,
  rowAction,
}: {
  patientId: string;
  gender?: Patient['gender'];
  editable?: boolean;
  rowAction?: ConditionAction;
}) {
  const [adding, setAdding] = useState(false);
  const action: ConditionAction =
    rowAction ??
    ((c) => (
      <AnnulRecordAction
        patientId={patientId}
        resource={c.resource}
        label={c.name}
        description={`${c.name}${c.onset ? ` · since ${formatDate(c.onset)}` : ''}`}
        context={c.addedInThisApp ? 'Condition · added in this app' : 'Condition · imported record'}
      />
    ));
  const query = useConditions(patientId);
  const { state, refreshing } = sectionState(
    query,
    (d: Capped<{ disorders: unknown[]; findings: unknown[] }>) =>
      d.items.disorders.length + d.items.findings.length === 0,
  );
  const [findingsOpen, { toggle }] = useDisclosure(false);
  const findingsId = useId();
  const data = query.data;

  return (
    <>
      <SectionCard
        title="Active conditions"
        state={state}
        refreshing={refreshing}
        skeleton={<ListSkeleton />}
        emptyText="No active conditions recorded."
        errorTitle="Could not load conditions"
        onRetry={() => void query.refetch()}
        actions={
          editable && (
            <Button
              variant="subtle"
              size="xs"
              leftSection={<IconPlus size={14} stroke={1.75} />}
              onClick={() => setAdding(true)}
              disabled={!data}
            >
              Add condition
            </Button>
          )
        }
      >
        {data && (
          <>
            {data.items.disorders.length > 0 ? (
              <Rows items={data.items.disorders} action={editable ? action : undefined} />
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
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--haws-text-muted, inherit)',
                  }}
                >
                  {findingsOpen ? (
                    <IconChevronDown size={16} stroke={1.75} />
                  ) : (
                    <IconChevronRight size={16} stroke={1.75} />
                  )}
                  <Text size="sm" fw={500} inherit>
                    Findings ({data.items.findings.length}) · not diseases
                  </Text>
                </UnstyledButton>
                <Collapse expanded={findingsOpen} id={findingsId}>
                  <Rows items={data.items.findings} action={editable ? action : undefined} />
                </Collapse>
              </>
            )}
            <CapNote shown={data.shown} total={data.total} />
          </>
        )}
      </SectionCard>
      {editable && data && (
        <AddConditionDialog
          patientId={patientId}
          gender={gender}
          conditions={data.resources}
          opened={adding}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
