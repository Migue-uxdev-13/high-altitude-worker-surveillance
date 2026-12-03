import {
  Chip,
  Group,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import {
  FITNESS_FILTERS,
  type FitnessFilter,
  type GenderFilter,
  type PatientListFilters,
  type SurveillanceFilter,
} from '@/domain/patientFilters';
import { EXPOSURE_TYPES, type ExposureType } from '@/fhir/profiles';
import { useOrganizations, useWorksites } from '@/features/occupational/api';

/**
 * Advanced search of the patient list: patient filters and the current assignment (worksite,
 * employer, job title, exposure, extreme altitude). Changes go to the URL; typed fields wait 400 ms.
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
      <Stack gap="md">
        <div>
          <Text size="sm" fw={600} mb="xs">
            Patient
          </Text>
          <Group gap="md" align="flex-end" wrap="wrap">
            <div>
              <Text size="sm" fw={500} mb={2} id="f-surveillance">
                Surveillance
              </Text>
              <SegmentedControl
                aria-labelledby="f-surveillance"
                data={SURVEILLANCE_OPTIONS}
                value={filters.surveillance ?? 'all'}
                onChange={(v) =>
                  onChange({ surveillance: v === 'all' ? undefined : (v as SurveillanceFilter) })
                }
              />
            </div>
            <Select
              label="Gender"
              placeholder="Any gender"
              data={GENDER_OPTIONS}
              value={filters.gender ?? null}
              onChange={(v) => onChange({ gender: (v as GenderFilter | null) ?? undefined })}
              clearable
              w={150}
            />
            <Select
              label="Fitness"
              placeholder="Any decision"
              data={FITNESS_OPTIONS}
              value={filters.fitness ?? null}
              onChange={(v) => onChange({ fitness: (v as FitnessFilter | null) ?? undefined })}
              clearable
              w={210}
            />
            <Switch
              label="Show archived"
              checked={filters.showArchived}
              onChange={(e) => onChange({ showArchived: e.currentTarget.checked })}
              mb={8}
            />
          </Group>
        </div>
        <div>
          <Text size="sm" fw={600}>
            Current assignment
          </Text>
          <Text size="xs" c="var(--haws-text-muted)" mb="xs">
            Matches only enrolled patients.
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
          <Group gap="md" align="flex-end" wrap="wrap" mt="sm">
            <Select
              label="Exposure"
              placeholder="Any exposure"
              data={EXPOSURE_OPTIONS}
              value={filters.exposure ?? null}
              onChange={(v) => onChange({ exposure: (v as ExposureType | null) ?? undefined })}
              clearable
              w={210}
            />
            <Chip
              checked={!!filters.extreme}
              onChange={(c) => onChange({ extreme: c || undefined })}
              mb={4}
            >
              Extreme altitude ≥ 5,500 m
            </Chip>
          </Group>
        </div>
      </Stack>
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
