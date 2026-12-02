import {
  Badge,
  Button,
  Collapse,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconChevronDown, IconChevronRight, IconInfoCircle } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  MarkEnteredInErrorDialog,
  RecordActionsMenu,
  type AnnulDialogError,
} from '@/components/MarkEnteredInErrorDialog';
import { StatusAlert } from '@/components/status';
import { decisionView, type DecisionView } from '@/domain/fitnessDecision';
import { FhirError } from '@/fhir/errors';
import { localToday } from '@/fhir/occupationalSearch';
import { useMarkEnteredInError } from '@/features/evaluations/api';
import { formatDate } from '@/features/patients/format';
import { forgetDecision, surveillanceKeys, useDecisions, type DecisionEntry } from './api';
import './surveillance.css';

/** Physician decision (DS71, spec 008 FR-010, FR-011). */

function Validity({ v }: { v: DecisionView }) {
  if (v.validity.kind === 'until')
    return (
      <Text size="sm" c="var(--haws-text-muted)">
        Valid until {formatDate(v.validity.date)}
      </Text>
    );
  if (v.validity.kind === 'expired')
    return (
      <Text size="sm" c="var(--haws-error-text, var(--haws-unfit-text))" fw={600}>
        Expired on {formatDate(v.validity.date)}
      </Text>
    );
  return (
    <Text size="sm" c="var(--haws-text-muted)">
      No expiry date
    </Text>
  );
}

function AnnulDecision({ patientId, entry }: { patientId: string; entry: DecisionEntry }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const annul = useMarkEnteredInError(patientId);
  const error: AnnulDialogError | undefined = annul.error
    ? annul.error instanceof FhirError && annul.error.kind === 'conflict'
      ? { kind: 'conflict' }
      : {
          kind: 'error',
          message: annul.error instanceof Error ? annul.error.message : 'Unexpected error.',
        }
    : undefined;
  const close = () => {
    setOpen(false);
    annul.reset();
  };
  return (
    <>
      <RecordActionsMenu label="fitness decision" onMarkEnteredInError={() => setOpen(true)} />
      <MarkEnteredInErrorDialog
        opened={open}
        description={`Fitness decision · ${formatDate(entry.date)}`}
        context={entry.recordedBy ? `Recorded by ${entry.recordedBy}` : undefined}
        pending={annul.isPending}
        error={error}
        onClose={close}
        onReload={() => {
          void qc.invalidateQueries({ queryKey: surveillanceKeys.decisions(patientId) });
          close();
        }}
        onConfirm={(reason) =>
          annul.mutate(
            { resource: entry.resource, reason },
            {
              onSuccess: () => {
                forgetDecision(qc, patientId, entry.id);
                notifications.show({ color: 'green', message: 'Marked as entered in error' });
                close();
              },
            },
          )
        }
      />
    </>
  );
}

export function DecisionCard({
  patientId,
  editable,
  lastExamDate,
  onRecord,
}: {
  patientId: string;
  editable: boolean;
  lastExamDate?: string;
  onRecord: () => void;
}) {
  const decisions = useDecisions(patientId);
  const [prevOpen, setPrevOpen] = useState(false);
  const today = localToday();

  const head = (entry?: DecisionEntry) => (
    <Group justify="space-between" wrap="nowrap">
      <Text
        size="xs"
        fw={700}
        tt="uppercase"
        c="var(--haws-text-muted)"
        style={{ letterSpacing: 0.4 }}
      >
        Physician decision
      </Text>
      {entry && editable && <AnnulDecision patientId={patientId} entry={entry} />}
    </Group>
  );

  if (decisions.isPending)
    return (
      <Paper p="md" aria-busy="true">
        {head()}
        <Skeleton height={60} mt="sm" />
      </Paper>
    );
  if (decisions.isError)
    return (
      <Paper p="md">
        {head()}
        <StatusAlert tone="unfit" title="Could not load the fitness decisions" mt="sm">
          <Button size="xs" variant="default" onClick={() => void decisions.refetch()}>
            Retry
          </Button>
        </StatusAlert>
      </Paper>
    );

  const [last, ...previous] = decisions.data;
  if (!last)
    return (
      <Paper p="md">
        <Stack gap="sm">
          {head()}
          <Text size="sm" fw={600}>
            No fitness decision recorded.
          </Text>
          <Text size="sm" c="var(--haws-text-muted)">
            The physician records the decision after reviewing the fitness light and the exams.
          </Text>
          {editable && (
            <Button w="fit-content" onClick={onRecord}>
              Record fitness decision
            </Button>
          )}
        </Stack>
      </Paper>
    );

  const v = decisionView(last, { today, lastExamDate });
  return (
    <Paper p="md">
      <Stack gap="sm">
        {head(last)}
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <Group gap={8} wrap="nowrap">
            <span className="haws-decision-marker" data-tone={v.tone} aria-hidden />
            <Text fw={600} fz={17}>
              {v.label}
            </Text>
          </Group>
          <Validity v={v} />
        </Group>
        <Text size="sm" c="var(--haws-text-muted)">
          Decided on {formatDate(v.date)}
        </Text>
        {v.restrictions.length > 0 && (
          <Group gap={6}>
            {v.restrictions.map((r) => (
              <Badge key={r} color="gray" variant="light">
                {r}
              </Badge>
            ))}
          </Group>
        )}
        {v.notes && <Text size="sm">{v.notes}</Text>}
        {v.systemNotes.map((n) => (
          <Group key={n} gap={6} wrap="nowrap">
            <IconInfoCircle size={14} stroke={1.75} color="var(--haws-text-muted)" aria-hidden />
            <Text size="xs" c="var(--haws-text-muted)">
              {n}
            </Text>
          </Group>
        ))}
        {v.recordedBy && (
          <Text size="xs" c="var(--haws-text-muted)">
            Recorded by {v.recordedBy}
          </Text>
        )}
        {previous.length > 0 && (
          <div>
            <UnstyledButton
              onClick={() => setPrevOpen((o) => !o)}
              aria-expanded={prevOpen}
              className="haws-focus"
            >
              <Group gap={4}>
                {prevOpen ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
                <Text size="sm" fw={600}>
                  Previous decisions ({previous.length})
                </Text>
              </Group>
            </UnstyledButton>
            <Collapse expanded={prevOpen}>
              <Stack gap={4} mt={6}>
                {previous.map((p) => {
                  const pv = decisionView(p, { today, lastExamDate });
                  return (
                    <Text key={p.id} size="xs" c="var(--haws-text-muted)">
                      {pv.label} · {formatDate(pv.date)}
                      {pv.recordedBy ? ` · ${pv.recordedBy}` : ''}
                    </Text>
                  );
                })}
              </Stack>
            </Collapse>
          </div>
        )}
      </Stack>
    </Paper>
  );
}
