/**
 * Cut-offs shared by the traffic light (rules.ts) and the trend charts (spec 009 research R4), so
 * both always use the same numbers. MINSAL technical guide §8.6: ">" and "<" are strict.
 */

export const HB_HIGH = { male: 18.5, female: 17.5 } as const;
export const HB_LOW = { male: 12, female: 11 } as const;
export const BMI_MAX = 35;
export const BMI_STRESS_MIN = 30;
export const SYSTOLIC_MAX = 139;
export const DIASTOLIC_MAX = 89;
