import type { ExamValidity, FitnessColor } from './fitness/types';
import {
  FITNESS_DECISIONS,
  FITNESS_RESTRICTIONS,
  type FitnessDecisionCode,
  type FitnessRestrictionCode,
} from '@/fhir/profiles';

/**
 * Physician's fitness decision (spec 008 FR-008 to FR-010, research R3 to R5). Pure rules for the
 * dialog and the decision card; the traffic light itself is never stored (constitution V).
 */

export type DecisionOutcome = FitnessDecisionCode;
export type Restriction = FitnessRestrictionCode;

export const DECISION_NOTES_MAX = 500;
export const RECORDED_BY_MAX = 100;

export interface DecisionFormValues {
  outcome?: DecisionOutcome;
  restrictions: Restriction[];
  /** 'YYYY-MM-DD' */
  date: string;
  notes: string;
  recordedBy: string;
}

export type DecisionErrors = Partial<
  Record<'outcome' | 'restrictions' | 'date' | 'notes' | 'recordedBy', string>
>;

export const isFitOutcome = (o: DecisionOutcome | undefined) =>
  o === 'fit' || o === 'fit-with-restrictions';

export function validateDecision(v: DecisionFormValues, today: string): DecisionErrors {
  const e: DecisionErrors = {};
  if (!v.outcome) e.outcome = 'Choose a decision.';
  if (!v.date) e.date = 'Enter the date.';
  else if (v.date > today) e.date = 'The date cannot be in the future.';
  const notes = v.notes.trim();
  if (v.outcome === 'fit-with-restrictions') {
    if (!v.restrictions.length) e.restrictions = 'Select at least one restriction.';
    else if (v.restrictions.includes('other') && !notes) e.notes = 'Describe the restriction.';
  }
  if ((v.outcome === 'temporarily-unfit' || v.outcome === 'permanently-unfit') && !notes)
    e.notes = 'Describe the reason.';
  if (notes.length > DECISION_NOTES_MAX)
    e.notes = `Notes can have up to ${DECISION_NOTES_MAX} characters.`;
  const by = v.recordedBy.trim();
  if (!by) e.recordedBy = 'Enter who records the decision.';
  else if (by.length > RECORDED_BY_MAX) e.recordedBy = `Use up to ${RECORDED_BY_MAX} characters.`;
  return e;
}

/** Fitness decisions expire with the valid occupational exam (clarification 1, R3). */
export function decisionValidUntil(
  outcome: DecisionOutcome | undefined,
  validity: ExamValidity | undefined,
): string | undefined {
  if (!isFitOutcome(outcome) || !validity) return undefined;
  return validity.status === 'valid' || validity.status === 'due-soon'
    ? validity.expiresOn
    : undefined;
}

/** Fit with a red light, or unfit with a green one (R4). Yellow never differs. */
export function differsFromLight(
  outcome: DecisionOutcome | undefined,
  color: FitnessColor | undefined,
): boolean {
  if (!outcome || !color) return false;
  return isFitOutcome(outcome) ? color === 'red' : color === 'green';
}

/** A saved decision, read from the server (src/fhir/fitnessDecision.ts). */
export interface DecisionRecord {
  id: string;
  outcome: DecisionOutcome;
  restrictions: Restriction[];
  /** 'YYYY-MM-DD' */
  date: string;
  validUntil?: string;
  notes?: string;
  recordedBy?: string;
  lightColor?: FitnessColor;
  encounterId?: string;
}

export type DecisionTone = 'fit' | 'review' | 'unfit';
export type DecisionValidity =
  { kind: 'until'; date: string } | { kind: 'expired'; date: string } | { kind: 'none' };

export interface DecisionView {
  id: string;
  outcome: DecisionOutcome;
  label: string;
  tone: DecisionTone;
  date: string;
  validity: DecisionValidity;
  restrictions: string[];
  notes?: string;
  recordedBy?: string;
  systemNotes: string[];
}

export const DIFFERS_NOTE = 'Differs from the fitness light at the time of the decision';
export const BEFORE_LAST_EVALUATION_NOTE = 'Before the last evaluation';
export const NO_VALID_EXAM_NOTE = 'No valid occupational exam';

export function decisionView(
  d: DecisionRecord,
  o: { today: string; lastExamDate?: string },
): DecisionView {
  const fit = isFitOutcome(d.outcome);
  const validity: DecisionValidity =
    fit && d.validUntil
      ? o.today > d.validUntil
        ? { kind: 'expired', date: d.validUntil }
        : { kind: 'until', date: d.validUntil }
      : { kind: 'none' };
  const systemNotes: string[] = [];
  if (differsFromLight(d.outcome, d.lightColor)) systemNotes.push(DIFFERS_NOTE);
  if (o.lastExamDate && d.date < o.lastExamDate.slice(0, 10))
    systemNotes.push(BEFORE_LAST_EVALUATION_NOTE);
  if (fit && !d.validUntil) systemNotes.push(NO_VALID_EXAM_NOTE);
  return {
    id: d.id,
    outcome: d.outcome,
    label: FITNESS_DECISIONS[d.outcome],
    tone: d.outcome === 'fit' ? 'fit' : d.outcome === 'fit-with-restrictions' ? 'review' : 'unfit',
    date: d.date,
    validity,
    restrictions: d.restrictions.map((r) => FITNESS_RESTRICTIONS[r]),
    notes: d.notes,
    recordedBy: d.recordedBy,
    systemNotes,
  };
}
