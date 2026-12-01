import type { LLS_SYMPTOMS, StudyKey } from '@/domain/evaluationValues';

/** UI labels of the Lake Louise items (LLS 2018) and the studies. */
export const LLS_ITEMS: Record<
  (typeof LLS_SYMPTOMS)[number] | 'functional',
  { label: string; levels: [string, string, string, string] }
> = {
  headache: {
    label: 'Headache',
    levels: [
      'No headache',
      'Mild headache',
      'Moderate headache',
      'Severe headache, incapacitating',
    ],
  },
  gastrointestinal: {
    label: 'Gastrointestinal symptoms',
    levels: [
      'Good appetite',
      'Poor appetite or nausea',
      'Moderate nausea or vomiting',
      'Severe nausea and vomiting, incapacitating',
    ],
  },
  fatigue: {
    label: 'Fatigue and/or weakness',
    levels: [
      'Not tired or weak',
      'Mild fatigue or weakness',
      'Moderate fatigue or weakness',
      'Severe fatigue or weakness, incapacitating',
    ],
  },
  dizziness: {
    label: 'Dizziness / light-headedness',
    levels: [
      'No dizziness',
      'Mild dizziness',
      'Moderate dizziness',
      'Severe dizziness, incapacitating',
    ],
  },
  functional: {
    label: 'Functional score (optional)',
    levels: [
      'Not at all',
      'Symptoms present, but did not force any change in activity',
      'Symptoms forced a stop of the ascent or a descent on own power',
      'Had to be evacuated to a lower altitude',
    ],
  },
};

export const STUDY_LABELS: Record<StudyKey, string> = {
  ecg: 'ECG',
  chestXray: 'Chest X-ray',
  stressTest: 'Stress test',
};
