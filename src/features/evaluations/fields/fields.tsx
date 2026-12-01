import { IconAlertCircle, IconAlertTriangle } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { FieldIssue } from '@/domain/evaluationForm';
import '../p4.css';

/**
 * Form fields of the clinical data entry (Phase4Components.dc.html, DS46–DS50): number with unit,
 * blood pressure, calculated BMI, 0–3 score, study result, text, textarea, date and radios.
 * Native inputs with the p4 classes so they match the Claude Design artboards.
 */

type State = 'normal' | 'error' | 'unusual' | 'confirmed';

function stateOf(issue: FieldIssue | undefined, confirmed?: boolean): State {
  if (!issue) return 'normal';
  if (issue.level === 'unusual') return confirmed ? 'confirmed' : 'unusual';
  return 'error';
}

export function FieldMessage({
  id,
  issue,
  confirmed,
}: {
  id: string;
  issue?: FieldIssue;
  confirmed?: boolean;
}) {
  if (!issue) return null;
  if (issue.level === 'unusual') {
    return (
      <span id={id} className="p4-msg p4-msg-review">
        <IconAlertTriangle size={14} aria-hidden />
        {confirmed ? `${issue.message.replace(/\.$/, '')} · confirmed.` : issue.message}
      </span>
    );
  }
  return (
    <span id={id} className="p4-msg p4-msg-error">
      <IconAlertCircle size={14} aria-hidden />
      {issue.message}
    </span>
  );
}

type Common = {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  issue?: FieldIssue;
};

function Label({
  id,
  label,
  required,
  extra,
}: {
  id: string;
  label: string;
  required?: boolean;
  extra?: ReactNode;
}) {
  return (
    <label className="p4-label" htmlFor={id}>
      <span>
        {label}
        {required && (
          <span className="p4-req" aria-hidden>
            *
          </span>
        )}
      </span>
      {extra}
    </label>
  );
}

const describedBy = (id: string, hint?: string, issue?: FieldIssue) =>
  [hint && !issue ? `${id}-h` : '', issue ? `${id}-m` : ''].filter(Boolean).join(' ') || undefined;

/** Number with a fixed unit suffix; unusual values ask for confirmation (DS46, DS47). */
export function NumberField({
  id,
  label,
  unit,
  size = 'md',
  required,
  hint,
  issue,
  value,
  onChange,
  onBlur,
  confirmed,
  onConfirm,
  placeholder,
  tag,
}: Common & {
  unit?: string;
  size?: 'md' | 'lg';
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  confirmed?: boolean;
  onConfirm?: (confirmed: boolean) => void;
  placeholder?: string;
  /** Small tag after the label, e.g. "calculated". */
  tag?: string;
}) {
  const state = stateOf(issue, confirmed);
  return (
    <div className="p4-field" data-size={size} data-state={state}>
      <Label
        id={id}
        label={label}
        required={required}
        extra={tag ? <span className="p4-tag">{tag}</span> : undefined}
      />
      <div className="p4-box">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          aria-required={required || undefined}
          aria-invalid={state === 'error' || undefined}
          aria-describedby={describedBy(id, hint, issue)}
          onChange={(e) => onChange(e.currentTarget.value)}
          onBlur={onBlur}
        />
        {unit && <span className="p4-unit">{unit}</span>}
      </div>
      {hint && !issue && (
        <span id={`${id}-h`} className="p4-desc">
          {hint}
        </span>
      )}
      <FieldMessage id={`${id}-m`} issue={issue} confirmed={confirmed} />
      {issue?.level === 'unusual' && onConfirm && (
        <label className="p4-confirm">
          <input
            type="checkbox"
            checked={!!confirmed}
            onChange={(e) => onConfirm(e.currentTarget.checked)}
          />
          Confirm unusual value
        </label>
      )}
    </div>
  );
}

/** Systolic / diastolic in one box with a single mmHg suffix (BPField.dc.html). */
export function BloodPressureField({
  id,
  size = 'md',
  systolic,
  diastolic,
  onChange,
  onBlur,
  issue,
  confirmed,
  onConfirm,
}: {
  id: string;
  size?: 'md' | 'lg';
  systolic: string;
  diastolic: string;
  onChange: (part: 'systolic' | 'diastolic', value: string) => void;
  onBlur?: () => void;
  issue?: FieldIssue;
  confirmed?: boolean;
  onConfirm?: (confirmed: boolean) => void;
}) {
  const state = stateOf(issue, confirmed);
  return (
    <div
      className="p4-field"
      data-size={size}
      data-state={state}
      role="group"
      aria-labelledby={`${id}-l`}
    >
      <span id={`${id}-l`} className="p4-label">
        Blood pressure
      </span>
      <div className="p4-box">
        <input
          id={id}
          aria-label="Systolic"
          inputMode="decimal"
          autoComplete="off"
          value={systolic}
          aria-describedby={issue ? `${id}-m` : undefined}
          onChange={(e) => onChange('systolic', e.currentTarget.value)}
          onBlur={onBlur}
        />
        <span className="p4-sep" aria-hidden>
          /
        </span>
        <input
          aria-label="Diastolic"
          inputMode="decimal"
          autoComplete="off"
          value={diastolic}
          aria-describedby={issue ? `${id}-m` : undefined}
          onChange={(e) => onChange('diastolic', e.currentTarget.value)}
          onBlur={onBlur}
        />
        <span className="p4-unit">mmHg</span>
      </div>
      <FieldMessage id={`${id}-m`} issue={issue} confirmed={confirmed} />
      {issue?.level === 'unusual' && onConfirm && (
        <label className="p4-confirm">
          <input
            type="checkbox"
            checked={!!confirmed}
            onChange={(e) => onConfirm(e.currentTarget.checked)}
          />
          Confirm unusual value
        </label>
      )}
    </div>
  );
}

/** BMI: calculated and read-only, or entered manually with Recalculate (CalcField.dc.html, DS48). */
export function CalculatedField({
  id,
  size = 'md',
  value,
  calculatedValue,
  overridden,
  onOverride,
  onRecalculate,
  onChange,
  issue,
  confirmed,
  onConfirm,
}: {
  id: string;
  size?: 'md' | 'lg';
  value: string;
  calculatedValue: string;
  overridden: boolean;
  onOverride: () => void;
  onRecalculate: () => void;
  onChange: (value: string) => void;
  issue?: FieldIssue;
  confirmed?: boolean;
  onConfirm?: (confirmed: boolean) => void;
}) {
  const state = stateOf(issue, confirmed);
  const tag = overridden ? 'entered manually' : 'calculated';
  return (
    <div className="p4-field" data-size={size} data-state={state}>
      <Label id={id} label="BMI" extra={<span className="p4-tag">{tag}</span>} />
      <div className="p4-box" data-calculated={overridden ? undefined : ''}>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          readOnly={!overridden}
          value={overridden ? value : calculatedValue}
          placeholder={overridden ? '' : 'From weight and height'}
          aria-describedby={`${id}-h${issue ? ` ${id}-m` : ''}`}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
        <span className="p4-unit">kg/m²</span>
      </div>
      <span
        id={`${id}-h`}
        className="p4-desc"
        style={{ display: 'flex', gap: 8, alignItems: 'center' }}
      >
        {overridden ? (
          <>
            {calculatedValue ? `Calculated value: ${calculatedValue} kg/m²` : 'No calculated value'}
            <button type="button" className="p4-linkbtn" onClick={onRecalculate}>
              Recalculate
            </button>
          </>
        ) : (
          <>
            From weight and height.
            <button type="button" className="p4-linkbtn" onClick={onOverride}>
              Override
            </button>
          </>
        )}
      </span>
      <FieldMessage id={`${id}-m`} issue={issue} confirmed={confirmed} />
      {issue?.level === 'unusual' && onConfirm && (
        <label className="p4-confirm">
          <input
            type="checkbox"
            checked={!!confirmed}
            onChange={(e) => onConfirm(e.currentTarget.checked)}
          />
          Confirm unusual value
        </label>
      )}
    </div>
  );
}

/** Segmented radios: arrow keys move between options (ScoreSegment, ResultSegment). */
function Segmented({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="p4-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value}>
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

const SCORES = ['0', '1', '2', '3'].map((v) => ({ value: v, label: v }));

/** One Lake Louise item, 0–3, with the description of the chosen level (DS49). */
export function ScoreSegment({
  name,
  label,
  levels,
  value,
  onChange,
  issue,
  optional,
}: {
  name: string;
  label: string;
  levels: readonly [string, string, string, string];
  value: string;
  onChange: (value: string) => void;
  issue?: FieldIssue;
  optional?: string;
}) {
  const chosen =
    value === '' ? (optional ?? 'Not answered') : `${value} · ${levels[Number(value)]}`;
  return (
    <div className="p4-score" data-state={issue ? 'error' : 'normal'}>
      <div className="p4-field">
        <span className="p4-label">{label}</span>
        <span className="p4-desc">{chosen}</span>
        <FieldMessage id={`${name}-m`} issue={issue} />
      </div>
      <Segmented name={name} label={label} options={SCORES} value={value} onChange={onChange} />
    </div>
  );
}

const RESULTS = [
  { value: 'normal', label: 'Normal' },
  { value: 'abnormal', label: 'Abnormal' },
  { value: 'unspecified', label: 'Not specified' },
] as const;

/** Study result: Normal · Abnormal · Not specified (ResultSegment.dc.html, DS50). */
export function ResultSegment({
  name,
  value,
  onChange,
  issue,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  issue?: FieldIssue;
}) {
  return (
    <div className="p4-field" data-state={issue ? 'error' : 'normal'}>
      <span className="p4-label">Result</span>
      <Segmented name={name} label="Result" options={RESULTS} value={value} onChange={onChange} />
      <FieldMessage id={`${name}-m`} issue={issue} />
    </div>
  );
}

/** Text input with an optional counter. */
export function TextField({
  id,
  label,
  required,
  hint,
  issue,
  value,
  onChange,
  max,
  placeholder,
}: Common & {
  value: string;
  onChange: (value: string) => void;
  max?: number;
  placeholder?: string;
}) {
  return (
    <div className="p4-field" data-state={issue ? 'error' : 'normal'}>
      <Label
        id={id}
        label={label}
        required={required}
        extra={max ? <span className="p4-counter">{`${value.length} / ${max}`}</span> : undefined}
      />
      <input
        id={id}
        className="p4-text"
        value={value}
        maxLength={max ? max + 50 : undefined}
        placeholder={placeholder}
        aria-required={required || undefined}
        aria-invalid={issue ? true : undefined}
        aria-describedby={describedBy(id, hint, issue)}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {hint && !issue && (
        <span id={`${id}-h`} className="p4-desc">
          {hint}
        </span>
      )}
      <FieldMessage id={`${id}-m`} issue={issue} />
    </div>
  );
}

/** Textarea with a character counter and a note that can turn amber (TextareaField.dc.html). */
export function TextareaField({
  id,
  label,
  value,
  onChange,
  max,
  note,
  noteTone = 'muted',
  issue,
  rows = 3,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  max: number;
  note?: string;
  noteTone?: 'muted' | 'review';
  issue?: FieldIssue;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <div className="p4-field" data-state={issue ? 'error' : 'normal'}>
      <Label
        id={id}
        label={label}
        extra={<span className="p4-counter">{`${value.length} / ${max}`}</span>}
      />
      <textarea
        id={id}
        className="p4-textarea"
        rows={rows}
        value={value}
        placeholder={placeholder}
        aria-describedby={note || issue ? `${id}-m` : undefined}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {issue ? (
        <FieldMessage id={`${id}-m`} issue={issue} />
      ) : (
        note && (
          <span
            id={`${id}-m`}
            className={`p4-msg ${noteTone === 'review' ? 'p4-msg-review' : 'p4-msg-muted'}`}
          >
            {noteTone === 'review' && <IconAlertTriangle size={14} aria-hidden />}
            {note}
          </span>
        )
      )}
    </div>
  );
}

/** Date or date-time input (native picker); errors such as "Cannot be in the future." (DateTimeField). */
export function DateField({
  id,
  label,
  required,
  hint,
  issue,
  value,
  onChange,
  withTime,
  max,
}: Common & {
  value: string;
  onChange: (value: string) => void;
  withTime?: boolean;
  max?: string;
}) {
  return (
    <div className="p4-field" data-state={issue ? 'error' : 'normal'}>
      <Label id={id} label={label} required={required} />
      <input
        id={id}
        className="p4-text p4-num"
        type={withTime ? 'datetime-local' : 'date'}
        value={value}
        max={max}
        aria-required={required || undefined}
        aria-invalid={issue ? true : undefined}
        aria-describedby={describedBy(id, hint, issue)}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      {hint && !issue && (
        <span id={`${id}-h`} className="p4-desc">
          {hint}
        </span>
      )}
      <FieldMessage id={`${id}-m`} issue={issue} />
    </div>
  );
}

/** Native select with a placeholder option. */
export function SelectField({
  id,
  label,
  required,
  issue,
  value,
  onChange,
  placeholder,
  options,
}: Common & {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <div className="p4-field" data-state={issue ? 'error' : 'normal'}>
      <Label id={id} label={label} required={required} />
      <select
        id={id}
        className="p4-select"
        value={value}
        aria-required={required || undefined}
        aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? `${id}-m` : undefined}
        onChange={(e) => onChange(e.currentTarget.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <FieldMessage id={`${id}-m`} issue={issue} />
    </div>
  );
}

/** Radio group in a row or a column (RadioGroupField.dc.html). */
export function RadioGroupField({
  name,
  label,
  required,
  options,
  value,
  onChange,
  dir = 'row',
  issue,
}: {
  name: string;
  label: string;
  required?: boolean;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  dir?: 'row' | 'column';
  issue?: FieldIssue;
}) {
  return (
    <fieldset className="p4-field" data-state={issue ? 'error' : 'normal'}>
      <legend className="p4-label">
        {label}
        {required && (
          <span className="p4-req" aria-hidden>
            *
          </span>
        )}
      </legend>
      <div className="p4-radios" data-dir={dir}>
        {options.map((o) => (
          <label key={o.value}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
      <FieldMessage id={`${name}-m`} issue={issue} />
    </fieldset>
  );
}
