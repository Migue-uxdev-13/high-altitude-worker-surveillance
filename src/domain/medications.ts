import type { CodeableConcept, MedicationRequest, MedicationStatement, Reference } from 'fhir/r4';

export type MedicationSource = 'request' | 'statement';

export interface MedicationItem {
  id: string;
  name: string;
  dose?: string;
  date?: string;
  source: MedicationSource;
  /** Reported medications only: the record, for "Mark as entered in error" (spec 005). */
  statement?: MedicationStatement;
}

export const SOURCE_LABEL: Record<MedicationSource, string> = {
  request: 'Prescription (MedicationRequest)',
  statement: 'Reported (MedicationStatement)',
};

/** concept.text → first coding display → reference display → 'Unnamed medication'. */
export function medicationName(concept?: CodeableConcept, reference?: Reference): string {
  const text = concept?.text?.trim();
  if (text) return text;
  const display = concept?.coding?.find((c) => c.display?.trim())?.display?.trim();
  if (display) return display;
  return reference?.display?.trim() || 'Unnamed medication';
}

/** Trims and removes a trailing SNOMED semantic tag such as " (qualifier value)"; undefined for empty input. */
export function cleanDoseText(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const cleaned = text.trim().replace(/\s*\([a-z][a-z ]*\)$/i, '').trim();
  return cleaned || undefined;
}

function firstDose(texts: Array<string | undefined>): string | undefined {
  for (const t of texts) {
    const cleaned = cleanDoseText(t);
    if (cleaned) return cleaned;
  }
  return undefined;
}

export function fromRequest(r: MedicationRequest): MedicationItem {
  return {
    id: `request/${r.id ?? ''}`,
    name: medicationName(r.medicationCodeableConcept, r.medicationReference),
    dose: firstDose((r.dosageInstruction ?? []).map((d) => d.text)),
    date: r.authoredOn,
    source: 'request',
  };
}

export function fromStatement(s: MedicationStatement): MedicationItem {
  return {
    id: `statement/${s.id ?? ''}`,
    name: medicationName(s.medicationCodeableConcept, s.medicationReference),
    dose: firstDose((s.dosage ?? []).map((d) => d.text)),
    date: s.effectivePeriod?.start ?? s.effectiveDateTime ?? s.dateAsserted,
    source: 'statement',
    statement: s,
  };
}

function timestamp(date: string | undefined): number | undefined {
  if (!date) return undefined;
  const t = Date.parse(date);
  return Number.isNaN(t) ? undefined : t;
}

/** Active requests and statements, newest first (undated last, ties by name). No deduplication. */
export function activeMedications(
  requests: MedicationRequest[],
  statements: MedicationStatement[],
): MedicationItem[] {
  const items = [
    ...requests.filter((r) => r.status === 'active').map(fromRequest),
    ...statements.filter((s) => s.status === 'active').map(fromStatement),
  ];
  return items.sort((a, b) => {
    const ta = timestamp(a.date);
    const tb = timestamp(b.date);
    if (ta !== tb) {
      if (ta === undefined) return 1;
      if (tb === undefined) return -1;
      return tb - ta;
    }
    return a.name.localeCompare(b.name);
  });
}
