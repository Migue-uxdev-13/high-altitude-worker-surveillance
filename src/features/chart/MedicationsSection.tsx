import { Text } from '@mantine/core';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { SOURCE_LABEL } from '@/domain/medications';
import { useMedications, type Capped } from './api';
import { CapNote, ListRow, ListSkeleton, PlainList, SinceLine } from './sectionParts';

/** Active medications: prescriptions and reported use in one list, origin as secondary text (D10, DS30). */
export function MedicationsSection({ patientId }: { patientId: string }) {
  const query = useMedications(patientId);
  const { state, refreshing } = sectionState(query, (d: Capped<unknown[]>) => d.items.length === 0);
  const data = query.data;

  return (
    <SectionCard
      title="Active medications"
      state={state}
      refreshing={refreshing}
      skeleton={<ListSkeleton />}
      emptyText="No active medications recorded."
      errorTitle="Could not load medications"
      onRetry={() => void query.refetch()}
    >
      {data && (
        <>
          <PlainList>
            {data.items.map((m) => (
              <ListRow key={m.id} title={m.name}>
                <Text size="sm">{m.dose ?? 'No dosage recorded'}</Text>
                <SinceLine date={m.date} />
                <Text size="xs" c="dimmed">
                  {SOURCE_LABEL[m.source]}
                </Text>
              </ListRow>
            ))}
          </PlainList>
          <CapNote shown={data.shown} total={data.total} />
        </>
      )}
    </SectionCard>
  );
}
