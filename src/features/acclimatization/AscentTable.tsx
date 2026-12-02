import { Skeleton, Table, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import {
  CONTROL_KINDS,
  descendAlert,
  KIND_LABEL,
  SYMPTOM_LABEL,
  SYMPTOMS,
  type Ascent,
  type ControlInfo,
  type ControlKind,
  type ControlValues,
} from '@/domain/acclimatization';
import {
  DESCEND,
  FUNCTIONAL_NOTE,
  INCOMPLETE,
  INCOMPLETE_NOTE,
  noControl,
  NOT_RECORDED,
} from './labels';
import { OctagonX } from './OctagonX';

/**
 * One ascent as a compact table: a column per control (Arrival · 24 h · 48 h) and a row per
 * measure (DS78–DS80). At most one "Descend or treat" alert, on `alertOn` (FR-010). Below 48 em,
 * one card per control in the same order (FR-010).
 */

const when = (iso: string) => dayjs(iso).format('D MMM YYYY, HH:mm');

function High({ children }: { children: ReactNode }) {
  return (
    <span className="haws-accl-high">
      <IconAlertTriangle size={14} aria-hidden />
      {children}
    </span>
  );
}

function Alert({ reasons }: { reasons: string[] }) {
  return (
    <div className="haws-accl-alert" role="note">
      <OctagonX size={16} />
      <span>
        <strong>{DESCEND}</strong> · {reasons.join(' · ')}
      </span>
    </div>
  );
}

type Row = { label: string; hint?: string; cell: (v: ControlValues, c: ControlInfo) => ReactNode };

const ROWS: Row[] = [
  {
    label: 'SpO₂',
    cell: (v) => (v.spo2 !== undefined ? `${v.spo2} %` : NOT_RECORDED),
  },
  {
    label: 'Blood pressure',
    cell: (v) =>
      v.systolic !== undefined || v.diastolic !== undefined
        ? `${v.systolic ?? '—'}/${v.diastolic ?? '—'} mmHg`
        : NOT_RECORDED,
  },
  ...SYMPTOMS.map((s): Row => ({
    label: SYMPTOM_LABEL[s],
    cell: (v) => {
      const n = v.symptoms[s];
      if (!v.hasLakeLouise || n === undefined) return NOT_RECORDED;
      return n === 3 ? <High>3</High> : String(n);
    },
  })),
  {
    label: 'Lake Louise total',
    cell: (v) => {
      if (!v.hasLakeLouise) return NOT_RECORDED;
      if (v.total === 'incomplete')
        return (
          <span>
            {INCOMPLETE}
            <Text size="xs" c="var(--haws-text-muted)">
              {INCOMPLETE_NOTE}
            </Text>
          </span>
        );
      if (v.total === undefined) return NOT_RECORDED;
      return v.total > 6 ? <High>{`${v.total} / 12`}</High> : `${v.total} / 12`;
    },
  },
  {
    label: 'Functional score',
    hint: FUNCTIONAL_NOTE,
    cell: (v) => (v.functional !== undefined ? String(v.functional) : NOT_RECORDED),
  },
  { label: 'Recorded by', cell: (_v, c) => c.recordedBy ?? NOT_RECORDED },
];

function Cell({
  control,
  values,
  row,
}: {
  control?: ControlInfo;
  values?: ControlValues;
  row: Row;
}) {
  if (!control) return <span className="haws-accl-muted">—</span>;
  if (!values) return <Skeleton height={14} width={60} />;
  return <>{row.cell(values, control)}</>;
}

export function AscentTable({
  ascent,
  values,
  alertOn,
}: {
  ascent: Ascent;
  values: Record<string, ControlValues | undefined>;
  alertOn?: ControlInfo;
}) {
  const alertOf = (c?: ControlInfo) =>
    c && alertOn?.encounterId === c.encounterId ? descendAlert(values[c.encounterId]) : undefined;
  const anyAlert = !!alertOn;
  return (
    <>
      <Table.ScrollContainer minWidth={560} className="haws-accl-wide">
        <Table className="haws-accl-table" verticalSpacing={6} fz="sm" withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Measure</Table.Th>
              {CONTROL_KINDS.map((k) => {
                const c = ascent.controls[k];
                return (
                  <Table.Th key={k} scope="col">
                    <span className="haws-accl-colhead">
                      {KIND_LABEL[k]}
                      <small>{c ? when(c.dateTime) : NOT_RECORDED}</small>
                    </span>
                  </Table.Th>
                );
              })}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            <Table.Tr>
              <Table.Th scope="row">Alert</Table.Th>
              {CONTROL_KINDS.map((k) => {
                const c = ascent.controls[k];
                const reasons = alertOf(c);
                return (
                  <Table.Td key={k}>
                    {!c ? (
                      <span className="haws-accl-muted">{noControl(KIND_LABEL[k])}</span>
                    ) : reasons ? (
                      <Alert reasons={reasons} />
                    ) : (
                      <span className="haws-accl-muted">{anyAlert ? '—' : 'None'}</span>
                    )}
                  </Table.Td>
                );
              })}
            </Table.Tr>
            {ROWS.map((r) => (
              <Table.Tr key={r.label}>
                <Table.Th scope="row">
                  {r.label}
                  {r.hint && (
                    <Text size="xs" c="var(--haws-text-muted)" fw={400}>
                      {r.hint}
                    </Text>
                  )}
                </Table.Th>
                {CONTROL_KINDS.map((k) => {
                  const c = ascent.controls[k];
                  return (
                    <Table.Td key={k}>
                      <Cell control={c} values={c && values[c.encounterId]} row={r} />
                    </Table.Td>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>

      <div className="haws-accl-cards">
        {CONTROL_KINDS.map((k: ControlKind) => {
          const c = ascent.controls[k];
          const v = c && values[c.encounterId];
          const reasons = alertOf(c);
          return (
            <section key={k} className="haws-accl-card" aria-label={KIND_LABEL[k]}>
              <Text fw={600} size="sm">
                {KIND_LABEL[k]}{' '}
                <Text span size="xs" c="var(--haws-text-muted)" fw={400}>
                  {c ? when(c.dateTime) : NOT_RECORDED}
                </Text>
              </Text>
              {!c ? (
                <Text size="sm" c="var(--haws-text-muted)">
                  {noControl(KIND_LABEL[k])}
                </Text>
              ) : (
                <>
                  {reasons && <Alert reasons={reasons} />}
                  <dl>
                    {ROWS.map((r) => (
                      <div key={r.label} style={{ display: 'contents' }}>
                        <dt>{r.label}</dt>
                        <dd>{v ? r.cell(v, c) : <Skeleton height={12} width={50} />}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
