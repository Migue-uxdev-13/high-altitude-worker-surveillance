import { examValidity, validityReasons } from '../validity';
import { RULES } from './rules';
import {
  FITNESS_DISCLAIMER,
  FITNESS_MESSAGE,
  RULE_ORDER,
  SEREMI_NOTE,
  type FitnessResult,
  type FitnessSnapshot,
  type Reason,
} from './types';

const rank = (r: Reason) => (r.color === 'red' ? 0 : 1) * 100 + RULE_ORDER.indexOf(r.rule);

/**
 * Traffic light of fitness for high-altitude work (spec 007 FR-001 to FR-010). Pure and
 * deterministic: `today` (YYYY-MM-DD) is an input. Acclimatization (Lake Louise, SpO₂) is not part
 * of the snapshot (D13). The result is decision support and is never stored.
 */
export function evaluateFitness(snapshot: FitnessSnapshot, today: string): FitnessResult {
  const validity = examValidity(snapshot, today);
  const reasons = [...RULES.flatMap((rule) => rule(snapshot, today)), ...validityReasons(validity)]
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map(({ r }) => r);
  const color = reasons.some((r) => r.color === 'red')
    ? 'red'
    : reasons.length
      ? 'yellow'
      : 'green';
  return {
    color,
    reasons,
    notes: snapshot.exposure?.extreme ? [SEREMI_NOTE] : [],
    message: FITNESS_MESSAGE,
    disclaimer: FITNESS_DISCLAIMER,
    validity,
  };
}
