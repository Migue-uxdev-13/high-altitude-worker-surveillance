import { Button, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  MarkEnteredInErrorDialog,
  RecordActionsMenu,
  type AnnulDialogError,
} from '@/components/MarkEnteredInErrorDialog';
import { FhirError } from '@/fhir/errors';
import type { AnnullableResource } from '@/fhir/enteredInError';
import { EVALUATION_GROUPS, type EvaluationGroup } from '@/fhir/evaluationSearch';
import { chartKeys } from '@/features/chart/api';
import {
  useEvaluationGroup,
  useMarkEnteredInError,
  useMarkEvaluationEnteredInError,
  type EvaluationRecord,
  type SavedEncounter,
} from './api';

/** Menu + dialog to mark one record as entered in error (US4, DS53–DS54). */

function errorOf(e: unknown): AnnulDialogError | undefined {
  if (!e) return undefined;
  if (e instanceof FhirError && e.kind === 'conflict') return { kind: 'conflict' };
  return { kind: 'error', message: e instanceof Error ? e.message : 'Unexpected error.' };
}

export function AnnulRecordAction({
  patientId,
  resource,
  label,
  description,
  context,
}: {
  patientId: string;
  resource: AnnullableResource;
  label: string;
  description: string;
  context?: string;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const annul = useMarkEnteredInError(patientId);
  const close = () => {
    setOpen(false);
    annul.reset();
  };
  return (
    <>
      <RecordActionsMenu label={label} onMarkEnteredInError={() => setOpen(true)} />
      <MarkEnteredInErrorDialog
        opened={open}
        description={description}
        context={context}
        pending={annul.isPending}
        error={errorOf(annul.error)}
        onClose={close}
        onReload={() => {
          // Reload every view that may hold this record, then let the user try again.
          void qc.invalidateQueries({ queryKey: chartKeys.all(patientId) });
          void qc.invalidateQueries({ queryKey: ['evaluation'] });
          close();
        }}
        onConfirm={(reason) =>
          annul.mutate(
            { resource: resource as AnnullableResource & { id: string }, reason },
            {
              onSuccess: ({ alreadyAnnulled }) => {
                notifications.show({
                  color: 'green',
                  message: alreadyAnnulled
                    ? 'This record was already marked as entered in error'
                    : 'Marked as entered in error',
                });
                close();
              },
            },
          )
        }
      />
    </>
  );
}

const GROUP_NAMES: Record<EvaluationGroup, string> = {
  'vital-signs': 'Vital signs',
  laboratory: 'laboratory',
  survey: 'scores',
  studies: 'studies',
};

/** "Mark evaluation as entered in error": waits for the 4 groups (count and ETags), FR-026b, R14. */
export function AnnulEvaluationAction({
  patientId,
  encounter,
  description,
}: {
  patientId: string;
  encounter: SavedEncounter;
  description: string;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const annul = useMarkEvaluationEnteredInError(patientId);
  // Same queries (and cache) as the detail cards, so this re-renders when they load.
  const queries = [
    useEvaluationGroup(encounter.id, 'vital-signs'),
    useEvaluationGroup(encounter.id, 'laboratory'),
    useEvaluationGroup(encounter.id, 'survey'),
    useEvaluationGroup(encounter.id, 'studies'),
  ];
  const failed = queries.some((q) => q.isError);
  const loading = queries.some((q) => !q.data);
  const groups: EvaluationRecord[][] = queries.map((q) => q.data ?? []);
  const items = groups.flat() as (EvaluationRecord & { id: string })[];
  const counts = EVALUATION_GROUPS.map((g, i) => `${GROUP_NAMES[g]} (${groups[i]?.length ?? 0})`)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');
  const reason = failed ? 'Retry the failed group first' : loading ? 'Loading records…' : undefined;

  return (
    <>
      <Tooltip label={reason} disabled={!reason}>
        <Button
          variant="outline"
          color="red"
          onClick={() => setOpen(true)}
          data-disabled={!!reason || undefined}
          aria-disabled={!!reason || undefined}
        >
          Mark evaluation as entered in error
        </Button>
      </Tooltip>
      <MarkEnteredInErrorDialog
        opened={open && !reason}
        variant="evaluation"
        description={description}
        counts={counts}
        totalRecords={items.length}
        pending={annul.isPending}
        error={errorOf(annul.error)}
        onClose={() => {
          setOpen(false);
          annul.reset();
        }}
        onReload={() => {
          void qc.invalidateQueries({ queryKey: ['evaluation', encounter.id] });
          setOpen(false);
          annul.reset();
        }}
        onConfirm={(r) =>
          annul.mutate(
            { encounter, items, reason: r },
            {
              onSuccess: () => {
                notifications.show({ color: 'green', message: 'Marked as entered in error' });
                navigate(`/patients/${patientId}/evaluations`, { replace: true });
              },
            },
          )
        }
      />
    </>
  );
}
