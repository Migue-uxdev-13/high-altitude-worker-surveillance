import { QueryClient } from '@tanstack/react-query';
import type { Patient } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import type { SearchPage } from '@/fhir/client';
import {
  isDefaultListKey,
  loadStoredList,
  MAX_AGE_MS,
  parseStoredList,
  persistPatientList,
  saveStoredList,
  STORAGE_KEY,
} from './listStorage';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const p = (id: string): Patient => ({ resourceType: 'Patient', id });
const page = (ids: string[], extra: Partial<SearchPage<Patient>> = {}): SearchPage<Patient> => ({
  resources: ids.map(p),
  included: [],
  total: ids.length,
  ...extra,
});
const NOW = 1_800_000_000_000;

describe('parseStoredList', () => {
  it.each([
    ['empty', null],
    ['not JSON', '{oops'],
    ['no savedAt', JSON.stringify({ list: page(['1']) })],
    ['older than 24 h', JSON.stringify({ savedAt: NOW - MAX_AGE_MS - 1, list: page(['1']) })],
    ['from the future', JSON.stringify({ savedAt: NOW + 1000, list: page(['1']) })],
    [
      'nothing usable',
      JSON.stringify({ savedAt: NOW, list: { resources: [{ resourceType: 'Observation' }] } }),
    ],
  ])('ignores an entry that is %s', (_label, text) => {
    expect(parseStoredList(text, NOW)).toBeUndefined();
  });

  it('accepts an entry exactly 24 h old', () => {
    const text = JSON.stringify({ savedAt: NOW - MAX_AGE_MS, list: page(['1']), activeCount: 1 });
    expect(parseStoredList(text, NOW)).toMatchObject({ activeCount: 1, list: { total: 1 } });
  });

  it('keeps a valid count even when the list is malformed', () => {
    const text = JSON.stringify({ savedAt: NOW, list: 'x', activeCount: 7 });
    expect(parseStoredList(text, NOW)).toEqual({ savedAt: NOW, list: undefined, activeCount: 7 });
  });
});

describe('saveStoredList / loadStoredList', () => {
  it('saves the list without paging links and merges with the stored count', () => {
    const storage = memoryStorage();
    saveStoredList({ activeCount: 10 }, storage, NOW);
    saveStoredList(
      { list: page(['1', '2'], { nextUrl: '/api/fhir?_getpages=x', prevUrl: '/p' }) },
      storage,
      NOW + 1,
    );
    const stored = loadStoredList(storage, NOW + 2);
    expect(stored?.activeCount).toBe(10);
    expect(stored?.list).toEqual({ resources: [p('1'), p('2')], included: [], total: 2 });
  });

  it('does nothing without storage and survives a storage that throws', () => {
    expect(() => saveStoredList({ activeCount: 1 }, undefined, NOW)).not.toThrow();
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    expect(() => saveStoredList({ activeCount: 1 }, broken, NOW)).not.toThrow();
    expect(loadStoredList(broken, NOW)).toBeUndefined();
  });
});

describe('isDefaultListKey', () => {
  it.each([
    [['patients', 'list', { term: '', showArchived: false, page: 0 }], true],
    [['patients', 'list', { term: '', showArchived: false }], true],
    [['patients', 'list', { term: 'ana', showArchived: false, page: 0 }], false],
    [['patients', 'list', { term: '', showArchived: true, page: 0 }], false],
    [['patients', 'list', { term: '', showArchived: false, page: 1 }], false],
    [['patients', 'list', { term: '', showArchived: false, page: 0, gender: 'male' }], false],
    [
      [
        'patients',
        'list',
        { term: '', showArchived: false, page: 0, sort: { column: 'age', dir: 'asc' } },
      ],
      false,
    ],
    [
      ['patients', 'list', { term: '', showArchived: false, page: 0, surveillance: 'enrolled' }],
      false,
    ],
    [['patients', 'active-count'], false],
    [['patient', '1'], false],
  ])('%j → %s', (key, expected) => {
    expect(isDefaultListKey(key)).toBe(expected);
  });
});

describe('persistPatientList', () => {
  it('stores the default list and the count when their data changes, but never a search', () => {
    const storage = memoryStorage();
    const qc = new QueryClient();
    const stop = persistPatientList(qc, storage);
    qc.setQueryData(
      ['patients', 'list', { term: 'ana', showArchived: false, page: 0 }],
      page(['9']),
    );
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
    qc.setQueryData(
      ['patients', 'list', { term: '', showArchived: false, page: 0 }],
      page(['1', '2']),
    );
    qc.setQueryData(['patients', 'active-count'], 2);
    const stored = loadStoredList(storage);
    expect(stored?.list?.resources.map((r) => r.id)).toEqual(['1', '2']);
    expect(stored?.activeCount).toBe(2);
    // A local update (e.g. after deleting a patient) is saved too.
    qc.setQueryData(['patients', 'list', { term: '', showArchived: false, page: 0 }], page(['1']));
    expect(loadStoredList(storage)?.list?.resources.map((r) => r.id)).toEqual(['1']);
    stop();
  });
});
