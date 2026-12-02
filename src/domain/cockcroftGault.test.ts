import { describe, expect, it } from 'vitest';
import { cockcroftGault } from './cockcroftGault';

describe('cockcroftGault (FR-014)', () => {
  it.each([
    // (140 − 40) × 70 / (72 × 1.0) = 97.2
    [{ age: 40, weightKg: 70, sex: 'male', creatinineMgDl: 1.0 }, 97.2],
    // × 0.85 → 82.6
    [{ age: 40, weightKg: 70, sex: 'female', creatinineMgDl: 1.0 }, 82.6],
    // (140 − 60) × 54 / (72 × 1.0) = 60.0: on the border, not below 60
    [{ age: 60, weightKg: 54, sex: 'male', creatinineMgDl: 1.0 }, 60],
    // (140 − 60) × 53.9 / 72 = 59.9
    [{ age: 60, weightKg: 53.9, sex: 'male', creatinineMgDl: 1.0 }, 59.9],
    // (140 − 25) × 80 / (72 × 0.9) = 142.0
    [{ age: 25, weightKg: 80, sex: 'male', creatinineMgDl: 0.9 }, 142],
  ] as const)('%o → %d ml/min', (input, expected) => expect(cockcroftGault(input)).toBe(expected));

  it.each([
    { age: 40, weightKg: 70, sex: 'unknown', creatinineMgDl: 1 },
    { weightKg: 70, sex: 'male', creatinineMgDl: 1 },
    { age: 40, sex: 'male', creatinineMgDl: 1 },
    { age: 40, weightKg: 70, sex: 'male' },
    { age: 40, weightKg: 70, sex: 'male', creatinineMgDl: 0 },
  ] as const)('is not computed without every value: %o', (input) =>
    expect(cockcroftGault(input)).toBeUndefined(),
  );
});
