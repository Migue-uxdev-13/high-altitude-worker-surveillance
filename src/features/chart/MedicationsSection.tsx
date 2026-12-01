import { Button, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { SOURCE_LABEL, type MedicationItem } from '@/domain/medications';
import { AnnulRecordAction } from '@/features/evaluations/AnnulActions';
import { AddMedicationDialog } from './AddClinicalItemDialogs';
import { useMedications, type Capped } from './api';
import { CapNote, ListRow, ListSkeleton, PlainList, SinceLine } from './sectionParts';

/** Active medications: prescriptions and reported use in one list, origin as secondary text (D10, DS30). */
export function MedicationsSection({
  patientId,
  editable = false,
  rowAction,
}: {
  patientId: string;
  editable?: boolean;
  /** Only reported medications (statements) get an action; prescriptions never (FR-023). */
  rowAction?: (item: MedicationItem) => ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  const query = useMedications(patientId);
  const { state, refreshing } = sectionState(query, (d: Capped<unknown[]>) => d.items.length === 0);
  const data = query.data;

  return (
    <>
      <SectionCard
        title="Active medications"
        state={state}
        refreshing={refreshing}
        skeleton={<ListSkeleton />}
        emptyText="No active medications recorded."
        errorTitle="Could not load medications"
        onRetry={() => void query.refetch()}
        actions={
          editable && (
            <Button
              variant="subtle"
              size="xs"
              leftSection={<IconPlus size={14} stroke={1.75} />}
              onClick={() => setAdding(true)}
            >
              Add medication
            </Button>
          )
        }
      >
        {data && (
          <>
            <PlainList>
              {data.items.map((m) => (
                <ListRow
                  key={m.id}
                  title={m.name}
                  action={
                    editable && m.statement
                      ? (rowAction?.(m) ?? (
                          <AnnulRecordAction
                            patientId={patientId}
                            resource={m.statement}
                            label={m.name}
                            description={`${m.name}${m.dose ? ` · ${m.dose}` : ''}`}
                            context="Reported (MedicationStatement)"
                          />
                        ))
                      : undefined
                  }
                >
                  <Text size="sm">{m.dose ?? 'No dosage recorded'}</Text>
                  <SinceLine date={m.date} />
                  <Text size="xs" c="dimmed">
                    {SOURCE_LABEL[m.source]}
                  </Text>
                </ListRow>
              ))}
            </PlainList>
            <CapNote shown={data.shown} total={data.total} />
            {editable && data.items.some((m) => m.source === 'request') && (
              <Text size="xs" c="dimmed" mt="xs">
                Prescriptions come from the prescribing system and cannot be marked as entered in
                error here.
              </Text>
            )}
          </>
        )}
      </SectionCard>
      {editable && (
        <AddMedicationDialog
          patientId={patientId}
          opened={adding}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
