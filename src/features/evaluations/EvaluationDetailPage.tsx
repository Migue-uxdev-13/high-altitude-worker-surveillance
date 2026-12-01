import {
  Anchor,
  Breadcrumbs,
  Button,
  Group,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { SectionCard } from '@/components/SectionCard';
import { sectionState } from '@/components/sectionState';
import { StatusAlert } from '@/components/status';
import { evaluationItems, evaluationSummary, type EvaluationItem } from '@/domain/evaluations';
import { displayName, isArchived, patientRut } from '@/domain/patient';
import { formatRut } from '@/domain/rut';
import { FhirError } from '@/fhir/errors';
import { EVALUATION_GROUPS, type EvaluationGroup } from '@/fhir/evaluationSearch';
import { usePatient } from '@/features/patients/api';
import { formatDate, formatDateTime, formatWhen } from '@/features/patients/format';
import { AnnulEvaluationAction, AnnulRecordAction } from './AnnulActions';
import { useEvaluation, useEvaluationGroup, type EvaluationRecord } from './api';
import './p4.css';

/** Evaluation detail (EvaluationDetail.dc.html, DS52): header and four groups that load on their own. */

const GROUP_TITLES: Record<EvaluationGroup, string> = {
  'vital-signs': 'Vital signs',
  laboratory: 'Laboratory',
  survey: 'Scores',
  studies: 'Studies',
};

export type RowAction = (item: EvaluationItem) => ReactNode;

function ItemRow({ item, action }: { item: EvaluationItem; action?: ReactNode }) {
  return (
    <li className="p4-row">
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span className="p4-row-label" style={{ color: 'var(--haws-text)', fontWeight: 500 }}>
          {item.label}
          {item.result && item.date ? ` · ${formatDate(item.date)}` : ''}
        </span>
        {item.detail && (
          <Text size="xs" c="var(--haws-text-muted)">
            {item.result ? `“${item.detail}”` : item.detail}
          </Text>
        )}
        {item.result && !item.detail && (
          <Text size="xs" c="var(--haws-text-muted)">
            No conclusion recorded
          </Text>
        )}
      </span>
      <span className="p4-row-value">
        {item.result ?? item.value}
        {item.unit && <small>{item.unit}</small>}
        {item.calculated && (
          <span className="p4-tag" style={{ marginLeft: 8 }}>
            calculated
          </span>
        )}
      </span>
      <span>{action}</span>
    </li>
  );
}

export function GroupCard({
  encounterId,
  group,
  rowAction,
}: {
  encounterId: string;
  group: EvaluationGroup;
  rowAction?: RowAction;
}) {
  const query = useEvaluationGroup(encounterId, group);
  const { state, refreshing } = sectionState(
    query,
    (rows: EvaluationRecord[]) => rows.length === 0,
  );
  const items = evaluationItems(group, query.data ?? [], formatWhen);
  const sample = group === 'laboratory' ? items[0]?.date : undefined;
  return (
    <SectionCard
      title={GROUP_TITLES[group]}
      state={state === 'ready' && items.length === 0 ? 'empty' : state}
      refreshing={refreshing}
      skeleton={
        <Stack gap="xs">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={28} />
          ))}
        </Stack>
      }
      emptyText="Nothing recorded"
      errorTitle={`Could not load ${GROUP_TITLES[group].toLowerCase()}`}
      errorMessage={query.error?.message}
      onRetry={() => void query.refetch()}
    >
      {sample && (
        <Text size="xs" c="var(--haws-text-muted)" mb={4}>
          Sample {formatDate(sample)}
        </Text>
      )}
      <ul className="p4-rows">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} action={rowAction?.(item)} />
        ))}
      </ul>
    </SectionCard>
  );
}

export function EvaluationDetailPage({
  headerAction,
  rowAction,
}: { headerAction?: ReactNode; rowAction?: RowAction } = {}) {
  const { id = '', encId = '' } = useParams();
  const patient = usePatient(id);
  const evaluation = useEvaluation(encId);

  if (evaluation.isError) {
    const notFound = evaluation.error instanceof FhirError && evaluation.error.kind === 'not-found';
    return (
      <StatusAlert
        tone={notFound ? 'neutral' : 'unfit'}
        title={notFound ? 'Evaluation not found' : 'Could not load the evaluation'}
      >
        <Group gap="sm">
          {!notFound && (
            <Button size="xs" variant="default" onClick={() => void evaluation.refetch()}>
              Retry
            </Button>
          )}
          <Anchor component={Link} to={`/patients/${id}/evaluations`} size="sm">
            Back to evaluations
          </Anchor>
        </Group>
      </StatusAlert>
    );
  }

  const summary = evaluation.data ? evaluationSummary(evaluation.data) : undefined;
  const p = patient.data?.resource;
  const name = p ? displayName(p) : '…';
  const rut = p ? patientRut(p) : undefined;
  const annulled = evaluation.data?.status === 'entered-in-error';
  const context = summary
    ? [summary.typeLabel, summary.professional].filter(Boolean).join(' · ')
    : undefined;
  const header =
    headerAction ??
    (evaluation.data && summary ? (
      <AnnulEvaluationAction
        patientId={id}
        encounter={evaluation.data}
        description={`${summary.typeLabel} · ${formatDateTime(summary.date)}`}
      />
    ) : null);
  const rows: RowAction =
    rowAction ??
    ((item) => (
      <AnnulRecordAction
        patientId={id}
        resource={item.target.resource}
        label={item.label}
        description={item.target.description}
        context={context}
      />
    ));

  return (
    <Stack gap="md">
      <Breadcrumbs>
        <Anchor component={Link} to="/patients" size="sm">
          Patients
        </Anchor>
        <Anchor component={Link} to={`/patients/${id}`} size="sm">
          {name}
        </Anchor>
        <Anchor component={Link} to={`/patients/${id}/evaluations`} size="sm">
          Evaluations
        </Anchor>
        <Text size="sm">{summary?.typeLabel ?? 'Evaluation'}</Text>
      </Breadcrumbs>
      <Paper withBorder radius="md" p="md" bg="var(--haws-surface)">
        {summary ? (
          <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
            <Stack gap={4}>
              <Text
                size="xs"
                tt="uppercase"
                fw={600}
                c="var(--haws-text-muted)"
                style={{ letterSpacing: '0.06em' }}
              >
                Evaluation
              </Text>
              <Title order={1} fz={26}>
                {summary.typeLabel}
              </Title>
              <Text size="sm" className="haws-num">
                {formatDateTime(summary.date)} ·{' '}
                {summary.professional ?? 'No professional recorded'}
              </Text>
              <Text size="sm" c="var(--haws-text-muted)">
                {name}
                {rut ? ` · RUT ${formatRut(rut)}` : ''} · Encounter{' '}
                <Text span ff="monospace" inherit>
                  {summary.id}
                </Text>
              </Text>
            </Stack>
            {p && !isArchived(p) && !annulled && header}
          </Group>
        ) : (
          <Skeleton height={80} />
        )}
      </Paper>
      {annulled && (
        <StatusAlert tone="neutral" title="This evaluation was marked as entered in error">
          It stays in the server history but is no longer shown in the chart.
        </StatusAlert>
      )}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        {EVALUATION_GROUPS.map((g) => (
          <GroupCard
            key={g}
            encounterId={encId}
            group={g}
            rowAction={p && !isArchived(p) && !annulled ? rows : undefined}
          />
        ))}
      </SimpleGrid>
    </Stack>
  );
}
