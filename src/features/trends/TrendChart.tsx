import dayjs from 'dayjs';
import {
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { pointValue, type CutoffSet, type TrendPoint } from '@/domain/trends';
import type { TrendTopic } from '@/fhir/trendSearch';
import { SOURCE_LABEL } from '@/features/surveillance/labels';

/**
 * Low-ink line chart of one trend (DS76, FR-004): dashed cut-offs labelled at the end, no legend,
 * no animation, points outside a cut-off drawn as a diamond. Loaded with React.lazy, so Recharts is
 * downloaded only when a row is opened (research R1). Default export for React.lazy.
 */

const SERIES_1 = 'var(--haws-chart-series-1)';
const SERIES_2 = 'var(--haws-chart-series-2)';
const CUTOFF = 'var(--haws-chart-cutoff)';
const GRID = 'var(--haws-chart-grid)';
const MUTED = 'var(--haws-text-muted)';
const MONTH = 30 * 24 * 3600 * 1000;

type Row = TrendPoint & { t: number };

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: Row;
}

function makeDot(color: string) {
  return function Dot({ cx, cy, index, payload }: DotProps) {
    if (cx === undefined || cy === undefined) return <g key={index} />;
    if (payload?.mark) {
      const r = 6;
      return (
        <path
          key={index}
          d={`M${cx},${cy - r} L${cx + r},${cy} L${cx},${cy + r} L${cx - r},${cy} Z`}
          fill={CUTOFF}
          stroke="var(--haws-surface)"
          strokeWidth={1.5}
        />
      );
    }
    return (
      <circle
        key={index}
        cx={cx}
        cy={cy}
        r={4}
        fill={color}
        stroke="var(--haws-surface)"
        strokeWidth={1.5}
      />
    );
  };
}

function endLabel(name: string, last: number, color: string) {
  return function EndLabel(props: { x?: number | string; y?: number | string; index?: number }) {
    if (props.index !== last) return null;
    return (
      <text x={Number(props.x) + 10} y={Number(props.y) + 4} fill={color} fontSize={12}>
        {name}
      </text>
    );
  };
}

function TooltipBox({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: Row }[];
}) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="haws-trend-tooltip">
      <div className="haws-trend-tooltip-date">{dayjs(p.date).format('D MMM YYYY, HH:mm')}</div>
      <div>
        <strong>
          {pointValue(p)} {p.unit}
        </strong>
        {p.mark ? ` · ◆ ${p.mark}` : ''}
      </div>
      {p.evaluationType && <div>{p.evaluationType}</div>}
      <div className="haws-trend-tooltip-source">{SOURCE_LABEL[p.source]}</div>
    </div>
  );
}

function yDomain(points: TrendPoint[], set: CutoffSet): [number, number] {
  const values = points.flatMap((p) =>
    [p.value, p.systolic, p.diastolic].filter((v): v is number => v !== undefined),
  );
  const all = [...values, ...set.cutoffs.map((c) => c.value)];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const pad = Math.max((max - min) * 0.15, 1);
  // Round ends so the ticks are round numbers (10 mmHg, 5 or 1 unit)
  const step = max - min > 40 ? 10 : max - min > 10 ? 5 : 1;
  return [Math.floor((min - pad) / step) * step, Math.ceil((max + pad) / step) * step];
}

export default function TrendChart({
  topic,
  points,
  cutoffs,
  label,
}: {
  topic: TrendTopic;
  points: TrendPoint[];
  cutoffs: CutoffSet;
  /** Accessible name of the chart ("Hemoglobin trend"). */
  label: string;
}) {
  const data: Row[] = points.map((p) => ({ ...p, t: dayjs(p.date).valueOf() }));
  const last = data.length - 1;
  const bp = topic === 'blood-pressure';
  return (
    <figure className="haws-trend-chart" aria-label={label}>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 12, right: 132, bottom: 4, left: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={([min, max]: readonly number[]) =>
              min === max ? [min! - MONTH, max! + MONTH] : [min!, max!]
            }
            tickFormatter={(t: number) => dayjs(t).format('MMM YY')}
            tick={{ fill: MUTED, fontSize: 12 }}
            stroke={GRID}
            minTickGap={24}
          />
          <YAxis
            domain={yDomain(points, cutoffs)}
            tick={{ fill: MUTED, fontSize: 12 }}
            stroke={GRID}
            width={40}
            allowDecimals={false}
          />
          {cutoffs.cutoffs.map((c) => (
            <ReferenceLine
              key={c.label}
              y={c.value}
              stroke={CUTOFF}
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
              label={{ value: c.label, position: 'right', fill: CUTOFF, fontSize: 12 }}
            />
          ))}
          <Tooltip content={<TooltipBox />} cursor={{ stroke: GRID }} />
          <Line
            dataKey={bp ? 'systolic' : 'value'}
            name={bp ? 'Systolic' : undefined}
            stroke={SERIES_1}
            strokeWidth={2}
            dot={makeDot(SERIES_1)}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
            connectNulls
          >
            {bp && <LabelList content={endLabel('Systolic', last, SERIES_1)} />}
          </Line>
          {bp && (
            <Line
              dataKey="diastolic"
              name="Diastolic"
              stroke={SERIES_2}
              strokeWidth={2}
              dot={makeDot(SERIES_2)}
              activeDot={{ r: 6 }}
              isAnimationActive={false}
              connectNulls
            >
              <LabelList content={endLabel('Diastolic', last, SERIES_2)} />
            </Line>
          )}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
