import {
  Chip,
  Group,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import {
  AGE_MAX,
  FITNESS_FILTERS,
  type FitnessFilter,
  type GenderFilter,
  type PatientListFilters,
  type SurveillanceFilter,
} from '@/domain/patientFilters';
import { EXPOSURE_TYPES, type ExposureType } from '@/fhir/profiles';
import { useOrganizations, useWorksites } from '@/features/occupational/api';

/**
 * Advanced search (current assignment: worksite, employer, job title) and the filter bar of the
 * patient list. Changes are applied to the URL by the page; typed fields wait 400 ms.
 */

type Props = {
  filters: PatientListFilters;
  onChange: (patch: Partial<PatientListFilters>) => void;
};

/** A text or number field that applies its value 400 ms after the last keystroke. */
function useDebouncedField<T>(value: T, apply: (v: T) => void) {
  const [draft, setDraft] = useState(value);
  const [debounced] = useDebouncedValue(draft, 400);
  useEffect(() => {
    if (debounced !== value) apply(debounced);
    // Only a new typed value applies; outside changes (Clear all) reset the draft below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setDraft(value);
  }
  return [draft, setDraft] as const;
}

export function AdvancedSearch({ id, filters, onChange }: Props & { id: string }) {
  const worksites = useWorksites();
  const organizations = useOrganizations();
  const [job, setJob] = useDebouncedField(filters.jobTitle ?? '', (v) =>
    onChange({ jobTitle: v.trim() || undefined }),
  );
  const worksiteOptions = (worksites.data ?? []).map((l) => ({
    value: l.id as string,
    label: l.name ?? (l.id as string),
  }));
  const employerOptions = (organizations.data ?? []).map((o) => ({
    value: o.id as string,
    label: o.name ?? (o.id as string),
  }));
  return (
    <Paper id={id} withBorder p="md" radius="md">
      <Text size="xs" c="var(--haws-text-muted)" mb="xs">
        Matches the current assignment of enrolled patients.
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Select
          label="Worksite"
          placeholder={worksites.isPending ? 'Loading…' : 'Any worksite'}
          data={worksiteOptions}
          value={filters.worksite ?? null}
          onChange={(v) => onChange({ worksite: v ?? undefined })}
          clearable
          searchable
          nothingFoundMessage="No worksites"
        />
        <Select
          label="Employer"
          placeholder={organizations.isPending ? 'Loading…' : 'Any employer'}
          data={employerOptions}
          value={filters.employer ?? null}
          onChange={(v) => onChange({ employer: v ?? undefined })}
          clearable
          searchable
          nothingFoundMessage="No employers"
        />
        <TextInput
          label="Job title"
          placeholder="Any part of the job title"
          value={job}
          onChange={(e) => setJob(e.currentTarget.value)}
        />
      </SimpleGrid>
    </Paper>
  );
}

const SURVEILLANCE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'enrolled', label: 'Enrolled' },
  { value: 'not-enrolled', label: 'Not enrolled' },
];
const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
const EXPOSURE_OPTIONS = Object.entries(EXPOSURE_TYPES).map(([value, label]) => ({ value, label }));
const FITNESS_OPTIONS = Object.entries(FITNESS_FILTERS).map(([value, label]) => ({
  value,
  label,
}));

const toAge = (v: string | number) =>
  v === '' || v === undefined ? undefined : Math.max(0, Math.min(AGE_MAX, Math.floor(Number(v))));

export function FilterBar({ filters, onChange }: Props) {
  const [ageMin, setAgeMin] = useDebouncedField<string | number>(filters.ageMin ?? '', (v) =>
    onChange({ ageMin: toAge(v) }),
  );
  const [ageMax, setAgeMax] = useDebouncedField<string | number>(filters.ageMax ?? '', (v) =>
    onChange({ ageMax: toAge(v) }),
  );
  return (
    <Group gap="sm" wrap="wrap" align="flex-end" role="group" aria-label="Filters">
      <div>
        <Text size="xs" fw={500} mb={4} id="f-surveillance">
          Surveillance
        </Text>
        <SegmentedControl
          size="xs"
          aria-labelledby="f-surveillance"
          data={SURVEILLANCE_OPTIONS}
          value={filters.surveillance ?? 'all'}
          onChange={(v) =>
            onChange({ surveillance: v === 'all' ? undefined : (v as SurveillanceFilter) })
          }
        />
      </div>
      <Select
        size="xs"
        label="Gender"
        placeholder="Any"
        data={GENDER_OPTIONS}
        value={filters.gender ?? null}
        onChange={(v) => onChange({ gender: (v as GenderFilter | null) ?? undefined })}
        clearable
        w={110}
      />
      <Group gap={4} align="flex-end" wrap="nowrap">
        <NumberInput
          size="xs"
          label="Age from"
          placeholder="Min"
          min={0}
          max={AGE_MAX}
          allowDecimal={false}
          allowNegative={false}
          value={ageMin}
          onChange={setAgeMin}
          w={80}
        />
        <NumberInput
          size="xs"
          label="to"
          placeholder="Max"
          min={0}
          max={AGE_MAX}
          allowDecimal={false}
          allowNegative={false}
          value={ageMax}
          onChange={setAgeMax}
          w={80}
        />
      </Group>
      <Select
        size="xs"
        label="Exposure"
        placeholder="Any"
        data={EXPOSURE_OPTIONS}
        value={filters.exposure ?? null}
        onChange={(v) => onChange({ exposure: (v as ExposureType | null) ?? undefined })}
        clearable
        w={170}
      />
      <Select
        size="xs"
        label="Fitness"
        placeholder="Any"
        data={FITNESS_OPTIONS}
        value={filters.fitness ?? null}
        onChange={(v) => onChange({ fitness: (v as FitnessFilter | null) ?? undefined })}
        clearable
        w={190}
      />
      <Chip
        size="sm"
        checked={!!filters.extreme}
        onChange={(c) => onChange({ extreme: c || undefined })}
        mb={2}
      >
        Extreme altitude ≥ 5,500 m
      </Chip>
      <Switch
        label="Show archived"
        checked={filters.showArchived}
        onChange={(e) => onChange({ showArchived: e.currentTarget.checked })}
        mb={6}
      />
    </Group>
  );
}
