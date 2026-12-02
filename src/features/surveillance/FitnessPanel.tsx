import { Anchor, Button, Group, Loader, Stack, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconMountain,
  IconOctagon,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { StatusAlert } from '@/components/status';
import { formatDate, formatDateTime } from '@/features/patients/format';
import type { FitnessColor, Reason } from '@/domain/fitness/types';
import { FITNESS_DISCLAIMER } from '@/domain/fitness/types';
import type { FitnessState } from './api';
import {
  CLASSIFICATION_LABEL,
  GREEN_TEXT,
  LIGHT_CLASS,
  LIGHT_LABEL,
  NEEDED_FOR,
  reasonsCount,
  SOURCE_LABEL,
} from './labels';
import './surveillance.css';

/** Fitness light (DS68–DS70, docs/design/components/FitnessLight.md). Never stored. */

const ICON: Record<FitnessColor, (size: number) => ReactNode> = {
  green: (s) => <IconCircleCheck size={s} stroke={1.75} />,
  yellow: (s) => <IconAlertTriangle size={s} stroke={1.75} />,
  red: (s) => <IconOctagon size={s} stroke={1.75} />,
};

function Disclaimer() {
  return (
    <div className="haws-fl-disclaimer">
      <IconInfoCircle size={14} stroke={1.75} aria-hidden />
      {FITNESS_DISCLAIMER}
    </div>
  );
}

function ReasonItem({ r, open, patientId }: { r: Reason; open: boolean; patientId: string }) {
  const level = r.color === 'red' ? 'Contraindication' : 'Requires review';
  const missing = r.rule === 'missing-data' ? r.text.replace(/^Missing /, '') : undefined;
  const encounter = r.values.find((v) => v.encounter)?.encounter;
  const rows: [string, ReactNode][] = [];
  for (const v of r.values) {
    rows.push([v.label, `${v.value}${v.unit ? ` ${v.unit === 'mm[Hg]' ? 'mmHg' : v.unit}` : ''}`]);
    if (v.date) rows.push(['Date', formatDate(v.date)]);
    if (v.source) rows.push(['Source', SOURCE_LABEL[v.source]]);
  }
  if (r.classification) rows.push(['Classification', CLASSIFICATION_LABEL[r.classification]]);
  if (missing && NEEDED_FOR[missing]) rows.push(['Needed for', NEEDED_FOR[missing]]);
  return (
    <li className="haws-fl-reason" data-level={r.color}>
      <details open={open}>
        <summary>
          <span className="haws-fl-ricon" aria-label={level}>
            {r.color === 'red' ? (
              <IconOctagon size={16} stroke={1.75} />
            ) : (
              <IconAlertTriangle size={16} stroke={1.75} />
            )}
          </span>
          <span>{r.text}</span>
        </summary>
        {(rows.length > 0 || encounter) && (
          <dl>
            {rows.map(([k, v], i) => (
              <div key={i} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            {encounter && (
              <>
                <dt>Evaluation</dt>
                <dd>
                  <Anchor
                    component={Link}
                    to={`/patients/${patientId}/evaluations/${encounter}`}
                    size="xs"
                  >
                    Open evaluation
                  </Anchor>
                </dd>
              </>
            )}
          </dl>
        )}
      </details>
    </li>
  );
}

function NeutralState({ state }: { state: FitnessState }) {
  const error = state.status === 'error';
  return (
    <section className="haws-fl haws-fl-neutral" aria-label="Fitness light" aria-busy={!error}>
      <div className="haws-fl-head">
        <span className="haws-fl-icon">
          {error ? <IconInfoCircle size={24} stroke={1.75} /> : <Loader size={22} />}
        </span>
        <Stack gap={4}>
          <Text className="haws-fl-label">
            {error ? 'Could not compute the fitness light' : 'Computing fitness light…'}
          </Text>
          <Text className="haws-fl-sub">
            {error
              ? 'The rules could not run because data did not load. No color is shown.'
              : 'Checking the latest data against the rules. The rest of the tab is already available.'}
          </Text>
          {error && (
            <Button size="xs" variant="default" w="fit-content" onClick={state.retry}>
              Retry
            </Button>
          )}
        </Stack>
      </div>
      <Disclaimer />
    </section>
  );
}

/** Full panel of the Surveillance tab (DS68, DS69). */
export function FitnessPanel({ state, patientId }: { state: FitnessState; patientId: string }) {
  if (state.status !== 'ready') return <NeutralState state={state} />;
  const { result, computedAt } = state;
  const n = result.reasons.length;
  return (
    <Stack gap="sm">
      <section className={`haws-fl ${LIGHT_CLASS[result.color]}`} aria-label="Fitness light">
        <div className="haws-fl-head">
          <span className="haws-fl-icon">{ICON[result.color](24)}</span>
          <Stack gap={2}>
            <Text className="haws-fl-label">{LIGHT_LABEL[result.color]}</Text>
            <Text className="haws-fl-sub">
              Computed {formatDateTime(new Date(computedAt).toISOString())} from the latest data ·
              not stored · {n ? reasonsCount(n) : 'no reasons'}
            </Text>
            <Text className="haws-fl-sub">{result.message}</Text>
          </Stack>
        </div>
        {n > 0 ? (
          <ul className="haws-fl-reasons">
            {result.reasons.map((r, i) => (
              <ReasonItem key={`${r.rule}-${i}`} r={r} open={i === 0} patientId={patientId} />
            ))}
          </ul>
        ) : (
          <div className="haws-fl-ok">{GREEN_TEXT}</div>
        )}
        <Disclaimer />
      </section>
      {/* SEREMI notice of an extreme-altitude worksite, below the light (DS67, D18) */}
      {result.notes.map((note) => (
        <StatusAlert
          key={note}
          tone="review"
          icon={<IconMountain size={20} stroke={1.75} />}
          title={`Extreme altitude${altitudeText(state.snapshot.exposure?.altitude)}`}
        >
          {note}.
        </StatusAlert>
      ))}
    </Stack>
  );
}

const altitudeText = (a?: number) => (a !== undefined ? ` (${a.toLocaleString('en-US')} m)` : '');

/** Compact light (DS70): Overview (with link) and the decision dialog (reference, no link). */
export function CompactFitnessLight({
  state,
  patientId,
  link = true,
}: {
  state: FitnessState;
  patientId: string;
  link?: boolean;
}) {
  if (state.status !== 'ready') {
    return (
      <section className="haws-fl haws-fl-neutral haws-fl-compact" aria-label="Fitness light">
        <div className="haws-fl-head">
          <span className="haws-fl-icon">
            {state.status === 'error' ? (
              <IconInfoCircle size={18} stroke={1.75} />
            ) : (
              <Loader size={16} />
            )}
          </span>
          <Text className="haws-fl-label">
            {state.status === 'error'
              ? 'Could not compute the fitness light'
              : 'Computing fitness light…'}
          </Text>
          {state.status === 'error' && (
            <Button size="compact-xs" variant="default" onClick={state.retry}>
              Retry
            </Button>
          )}
        </div>
        <Disclaimer />
      </section>
    );
  }
  const { color, reasons } = state.result;
  return (
    <section className={`haws-fl ${LIGHT_CLASS[color]} haws-fl-compact`} aria-label="Fitness light">
      <Group className="haws-fl-head" gap={8} justify="space-between">
        <Group gap={8}>
          <span className="haws-fl-icon">{ICON[color](18)}</span>
          <Text className="haws-fl-label">{LIGHT_LABEL[color]}</Text>
          <Text className="haws-fl-sub">
            · {reasons.length ? reasonsCount(reasons.length) : 'no reasons'}
          </Text>
        </Group>
        {link && (
          <Anchor component={Link} to={`/patients/${patientId}/surveillance`} size="sm" fw={600}>
            View surveillance
          </Anchor>
        )}
      </Group>
      <Disclaimer />
    </section>
  );
}
