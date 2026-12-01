import type { Condition } from 'fhir/r4';
import { conceptByKey } from '@/fhir/codes';
import { PROJECT_TAG_SYSTEM } from '@/fhir/tags';

export type ConditionKind = 'disorder' | 'finding';
export interface ConditionItem {
  id: string;
  name: string;
  kind: ConditionKind;
  onset?: string;
  /** Created by this app (meta.tag), shown as "added in this app" (spec 005 DS53). */
  addedInThisApp: boolean;
  /** The record, for "Mark as entered in error" and the duplicate check (spec 005). */
  resource: Condition;
}
export interface ConditionGroups {
  disorders: ConditionItem[];
  findings: ConditionItem[];
}

const SNOMED = 'http://snomed.info/sct';

/** SNOMED codes shown with the diseases even if tagged "(finding)": conceptByKey() equivalents of prediabetes, chronic-pain, chronic-neck-pain, chronic-low-back-pain. */
export const CONDITION_PROMOTED: ReadonlySet<string> = new Set(
  ['prediabetes', 'chronic-pain', 'chronic-neck-pain', 'chronic-low-back-pain'].flatMap((k) => conceptByKey(k)?.equivalents.map((e) => e.code) ?? []),
);

const FINDING_TAGS: ReadonlySet<string> = new Set([
  'finding',
  'situation',
  'event',
  'person',
  'social concept',
  'observable entity',
  'regime/therapy',
]);

const ACTIVE_CLINICAL = new Set(['active', 'recurrence', 'relapse']);
const EXCLUDED_VERIFICATION = new Set(['refuted', 'entered-in-error']);

/** Lower-cased text inside the final parentheses of a SNOMED display, e.g. "finding"; undefined if none. */
export function semanticTag(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const match = /\(([^()]*)\)\s*$/.exec(text.trim());
  const tag = match?.[1]?.trim().toLowerCase();
  return tag || undefined;
}

/** Removes a trailing " (tag)" and trims. */
export function stripSemanticTag(text: string): string {
  return text.replace(/\s*\([^()]*\)\s*$/, '').trim();
}

function displayText(condition: Condition): string | undefined {
  const codings = condition.code?.coding ?? [];
  const snomed = codings.find((c) => c.system === SNOMED && c.display);
  return snomed?.display ?? condition.code?.text ?? codings.find((c) => c.display)?.display;
}

export function classifyCondition(condition: Condition): ConditionKind {
  const codings = condition.code?.coding ?? [];
  if (codings.some((c) => c.system === SNOMED && c.code && CONDITION_PROMOTED.has(c.code))) {
    return 'disorder';
  }
  const tag = semanticTag(displayText(condition));
  if (tag && FINDING_TAGS.has(tag)) return 'finding';
  return 'disorder';
}

/** False when verificationStatus is refuted or entered-in-error, or when clinicalStatus is present and not active/recurrence/relapse. */
export function isListedCondition(condition: Condition): boolean {
  const verification = condition.verificationStatus?.coding ?? [];
  if (verification.some((c) => c.code && EXCLUDED_VERIFICATION.has(c.code))) return false;
  const clinical = (condition.clinicalStatus?.coding ?? []).filter((c) => c.code);
  if (clinical.length > 0 && !clinical.some((c) => ACTIVE_CLINICAL.has(c.code as string))) return false;
  return true;
}

export function toConditionItem(condition: Condition): ConditionItem {
  const own = !!condition.meta?.tag?.some((t) => t.system === PROJECT_TAG_SYSTEM);
  // For conditions the app created, its label in code.text wins (e.g. "Polycythemia" for SNOMED
  // "Erythrocytosis", spec 005 R7); other systems keep the SNOMED display first (spec 003).
  const label = own && condition.code?.text ? condition.code.text : displayText(condition);
  const name = stripSemanticTag(label ?? '') || 'Unnamed condition';
  const onset = condition.onsetDateTime ?? condition.onsetPeriod?.start ?? condition.recordedDate;
  const item: ConditionItem = {
    id: condition.id ?? '',
    name,
    kind: classifyCondition(condition),
    addedInThisApp: own,
    resource: condition,
  };
  if (onset) item.onset = onset;
  return item;
}

/** Epoch ms of an onset, or undefined when missing or unparseable (offsets may differ). */
function onsetTime(onset: string | undefined): number | undefined {
  if (!onset) return undefined;
  const t = Date.parse(onset);
  return Number.isNaN(t) ? undefined : t;
}

function compareItems(a: ConditionItem, b: ConditionItem): number {
  const ta = onsetTime(a.onset);
  const tb = onsetTime(b.onset);
  if (ta !== tb) {
    if (ta === undefined) return 1;
    if (tb === undefined) return -1;
    return tb - ta;
  }
  return a.name.localeCompare(b.name);
}

/** Filters with isListedCondition, maps with toConditionItem, splits by kind; each group sorted by onset descending, items without onset last, ties by name. */
export function groupConditions(conditions: Condition[]): ConditionGroups {
  const items = conditions.filter(isListedCondition).map(toConditionItem).sort(compareItems);
  return {
    disorders: items.filter((i) => i.kind === 'disorder'),
    findings: items.filter((i) => i.kind === 'finding'),
  };
}
