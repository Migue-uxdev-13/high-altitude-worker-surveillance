import { Anchor, Button, Group, Paper, Skeleton, Stack, Text } from '@mantine/core';
import { IconAlertTriangle, IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import dayjs from 'dayjs';
import type { Patient } from 'fhir/r4';
import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { StatusAlert } from '@/components/status';
import { evaluationSummary } from '@/domain/evaluations';
import type { Sex } from '@/domain/fitness/types';
import {
  cutoffsFor,
  markOf,
  pointFrom,
  pointValue,
  trendPoints,
  trendSummary,
} from '@/domain/trends';
import { TREND_TOPICS, type TrendTopic } from '@/fhir/trendSearch';
import { useEvaluations } from '@/features/evaluations/api';
import { useTrendCount, useTrendLatest, useTrendSeries } from './api';
import {
  CAPPED,
  HIDE_TABLE,
  LOADING_SERIES,
  OTHERS_UNAFFECTED,
  SERIES_ERROR,
  SHOW_TABLE,
  SINGLE_POINT,
  SKIPPED,
  STILL_LOADING,
  TOPIC_EMPTY,
  TOPIC_LABEL,
  TRENDS_NOTE,
} from './labels';
import { TrendDataTable } from './TrendDataTable';
import './trends.css';

/**
 * Trends of the Surveillance tab (spec 009 FR-001 to FR-006, DS75–DS77). Starts collapsed: each
 * row shows the newest value from the tab's caches and a count; its series is read only when the
 * row is opened. Nothing here changes the fitness light.
 */

const TrendChart = lazy(() => import('./TrendChart'));
const STILL_LOADING_MS = 10_000;

const sexOf = (p: Patient): Sex =>
  p.gender === 'male' || p.gender === 'female' ? p.gender : 'unknown';

function StillLoading() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), STILL_LOADING_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <Stack gap={6} aria-busy="true">
      <Text size="sm" c="var(--haws-text-muted)" role="status">
        {LOADING_SERIES} {late ? STILL_LOADING : ''}
      </Text>
      <Skeleton height={200} />
    </Stack>
  );
}

function TrendPanel({
  patientId,
  topic,
  sex,
  evaluationTypes,
}: {
  patientId: string;
  topic: TrendTopic;
  sex: Sex;
  evaluationTypes: Record<string, string>;
}) {
  const series = useTrendSeries(patientId, topic, true);
  const [table, setTable] = useState(false);
  const cutoffs = cutoffsFor(topic, sex);
  const drawn = useMemo(
    () =>
      series.data ? trendPoints(series.data.resources, topic, sex, evaluationTypes) : undefined,
    [series.data, topic, sex, evaluationTypes],
  );

  if (series.isPending) return <StillLoading />;
  if (series.isError || !drawn)
    return (
      <StatusAlert tone="unfit" title={SERIES_ERROR}>
        <Group gap="sm" mt={4}>
          <Button size="xs" variant="default" onClick={() => void series.refetch()}>
            Retry
          </Button>
          <Text size="sm">{OTHERS_UNAFFECTED}</Text>
        </Group>
      </StatusAlert>
    );

  const summary = trendSummary(drawn.points, series.data.total);
  const label = `${TOPIC_LABEL[topic]} trend`;
  if (!summary) return <Text size="sm">{TOPIC_EMPTY[topic]}</Text>;
  return (
    <Stack gap="sm">
      <Text size="sm">
        {summary.text}
        {summary.capped ? ` · ${CAPPED}` : ''}
      </Text>
      {cutoffs.note && (
        <Text size="sm" c="var(--haws-text-muted)">
          {cutoffs.note}.{' '}
          <Anchor component={Link} to={`/patients/${patientId}/edit`} size="sm">
            Edit patient
          </Anchor>
        </Text>
      )}
      <Suspense fallback={<Skeleton height={220} />}>
        <TrendChart topic={topic} points={drawn.points} cutoffs={cutoffs} label={label} />
      </Suspense>
      {summary.single && (
        <Text size="sm" c="var(--haws-text-muted)">
          {SINGLE_POINT}
        </Text>
      )}
      {drawn.skipped > 0 && (
        <Text size="xs" c="var(--haws-text-muted)">
          {SKIPPED(drawn.skipped)}
        </Text>
      )}
      <div>
        <Button variant="subtle" size="xs" px={0} onClick={() => setTable((t) => !t)}>
          {table ? HIDE_TABLE : SHOW_TABLE}
        </Button>
      </div>
      {table && <TrendDataTable points={drawn.points} caption={`${label}, data table`} />}
    </Stack>
  );
}

function TrendRow({
  patientId,
  topic,
  sex,
  evaluationTypes,
}: {
  patientId: string;
  topic: TrendTopic;
  sex: Sex;
  evaluationTypes: Record<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const count = useTrendCount(patientId, topic);
  const latest = useTrendLatest(patientId, topic);
  const point = latest.record ? pointFrom(latest.record, topic) : undefined;
  const mark = point ? markOf(point, topic, cutoffsFor(topic, sex))?.mark : undefined;
  const empty = count.data === 0;
  const dash = '—';
  const value = point ? `${pointValue(point)} ${point.unit}` : dash;
  const date = point ? dayjs(point.date).format('D MMM YYYY') : dash;
  const n = count.data ?? dash;

  return (
    <li>
      <button
        type="button"
        className="haws-trend-row"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-disabled={empty || undefined}
        onClick={() => !empty && setOpen((o) => !o)}
      >
        <span className="haws-trend-chevron" aria-hidden>
          {empty ? null : open ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
        </span>
        <span className="haws-trend-topic">{TOPIC_LABEL[topic]}</span>
        {empty ? (
          <span className="haws-trend-empty">{TOPIC_EMPTY[topic]}</span>
        ) : (
          <span className="haws-trend-meta">
            <span>
              <span className="haws-trend-cellname">Last value </span>
              {value}
            </span>
            <span>
              <span className="haws-trend-cellname">on </span>
              {date}
            </span>
            <span>
              {n}
              <span className="haws-trend-cellname">
                {n === 1 ? ' measurement' : ' measurements'}
              </span>
            </span>
          </span>
        )}
        <span className="haws-trend-mark">
          {mark && !empty && (
            <>
              <IconAlertTriangle size={14} aria-hidden />
              {mark}
            </>
          )}
        </span>
      </button>
      {open && (
        <div id={panelId} className="haws-trend-panel">
          <TrendPanel
            patientId={patientId}
            topic={topic}
            sex={sex}
            evaluationTypes={evaluationTypes}
          />
        </div>
      )}
    </li>
  );
}

export function TrendsSection({ patient }: { patient: Patient }) {
  const patientId = patient.id as string;
  const evaluations = useEvaluations(patientId);
  const evaluationTypes = useMemo(
    () =>
      Object.fromEntries(
        (evaluations.data ?? []).map((e) => [e.id, evaluationSummary(e).typeLabel]),
      ),
    [evaluations.data],
  );
  const sex = sexOf(patient);
  return (
    <Paper p={0} className="haws-trends">
      <Stack gap={4} p="md" pb="sm">
        <Text fw={600} fz={17} component="h2">
          Trends
        </Text>
        <Text size="sm" c="var(--haws-text-muted)">
          {TRENDS_NOTE}
        </Text>
      </Stack>
      <div className="haws-trend-colhead" aria-hidden>
        <span />
        <span>Topic</span>
        <span>Last value</span>
        <span>Date</span>
        <span>Measurements</span>
        <span>Cut-off</span>
      </div>
      <ul className="haws-trend-rows">
        {TREND_TOPICS.map((t) => (
          <TrendRow
            key={t}
            patientId={patientId}
            topic={t}
            sex={sex}
            evaluationTypes={evaluationTypes}
          />
        ))}
      </ul>
    </Paper>
  );
}
