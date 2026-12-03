import {
  Button,
  CloseButton,
  Group,
  Progress,
  Skeleton,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { IconAdjustmentsHorizontal, IconPlus, IconSearch } from '@tabler/icons-react';
import type { Patient } from 'fhir/r4';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { StatusAlert } from '@/components/status';
import { displayName } from '@/domain/patient';
import { fetchPatientRecord, useActivePatientCount, useRestorePatient } from './api';
import { usePatientsList } from './listQuery';
import { AdvancedSearch } from './PatientFilters';
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
  hasAnyFilter,
  nextSort,
  type PatientListFilters,
} from '@/domain/patientFilters';
import { ArchiveDialog } from './ArchiveDialog';
import { PatientsTable } from './PatientsTable';
import { SurveillanceErrorAlert } from '@/features/occupational/SurveillanceCell';
import { PAGE_SIZE } from '@/fhir/patientSearch';

/** Patients list (DS23–DS25, contracts/ui-routes.md /patients). */
export function PatientsPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params);
  const setFilters = (patch: Partial<PatientListFilters>) =>
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true });
  // Typed fields wait 400 ms before searching; the URL keeps the applied value.
  const [term, setTerm] = useState(filters.term);
  const [debouncedTerm] = useDebouncedValue(term.trim(), 400);
  useEffect(() => {
    if (debouncedTerm !== filters.term) setFilters({ term: debouncedTerm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTerm]);
  const advancedCount = activeFilterCount(filters);
  const [advancedOpen, setAdvancedOpen] = useState(() => advancedCount > 0);
  const filtered = hasAnyFilter(filters);
  const clearAll = () => {
    setTerm('');
    // Clears search and filters; the column order stays.
    setParams(filtersToParams({ ...EMPTY_FILTERS, sort: filters.sort }), { replace: true });
  };
  const showArchived = filters.showArchived;
  // Paging belongs to one search: a new term or filter starts again at the first page.
  const searchKey = params.toString();
  const [paging, setPaging] = useState<{ key: string; index: number }>({
    key: searchKey,
    index: 0,
  });
  const pageIndex = paging.key === searchKey ? paging.index : 0;
  const [toArchive, setToArchive] = useState<Patient | null>(null);
  const restore = useRestorePatient();

  const list = usePatientsList({ ...filters, page: pageIndex });
  const activeCount = useActivePatientCount();
  const page = list.data;
  const total = page?.total;
  const from = pageIndex * PAGE_SIZE + 1;
  const to = pageIndex * PAGE_SIZE + (page?.resources.length ?? 0);

  const onRestore = async (p: Patient) => {
    try {
      const record = await fetchPatientRecord(qc, p.id as string);
      await restore.mutateAsync({ record });
      notifications.show({
        color: 'green',
        title: 'Patient restored',
        message: `${displayName(p)} is back in the list.`,
      });
    } catch (e) {
      notifications.show({
        color: 'red',
        title: 'Could not restore the patient',
        message: (e as Error).message,
      });
    }
  };

  const summary =
    activeCount.data !== undefined
      ? `${activeCount.data} active patient${activeCount.data === 1 ? '' : 's'} on the FHIR server.${showArchived ? '' : ' Archived patients are hidden.'}`
      : 'Counting patients…';

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={1}>Patients</Title>
          <Text size="sm" c="dimmed">
            {summary}
          </Text>
        </div>
        <Button
          component={Link}
          to="/patients/new"
          leftSection={<IconPlus size={16} stroke={1.75} />}
        >
          New patient
        </Button>
      </Group>

      <Group gap="md" wrap="wrap" align="center">
        <TextInput
          aria-label="Search by name or RUT"
          placeholder="Search by name or RUT"
          leftSection={<IconSearch size={16} stroke={1.75} />}
          rightSection={
            term ? (
              <CloseButton size="sm" aria-label="Clear search" onClick={() => setTerm('')} />
            ) : null
          }
          value={term}
          onChange={(e) => setTerm(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && term) setTerm('');
          }}
          style={{ flex: '1 1 260px', maxWidth: 420 }}
        />
        <Button
          variant={advancedOpen ? 'light' : 'default'}
          leftSection={<IconAdjustmentsHorizontal size={16} stroke={1.75} />}
          aria-expanded={advancedOpen}
          aria-controls="advanced-search"
          onClick={() => setAdvancedOpen((o) => !o)}
        >
          {advancedCount ? `Advanced search (${advancedCount})` : 'Advanced search'}
        </Button>
        {filtered && (
          <Button variant="subtle" onClick={clearAll}>
            Clear all
          </Button>
        )}
      </Group>
      {advancedOpen && (
        <AdvancedSearch id="advanced-search" filters={filters} onChange={setFilters} />
      )}

      <div style={{ minHeight: 4 }} aria-live="polite">
        {list.isFetching && page && (
          <Progress
            value={100}
            animated
            size="xs"
            aria-label={filtered ? 'Searching' : 'Updating list'}
          />
        )}
      </div>

      {list.isError && (
        <StatusAlert tone="unfit" title="Could not load patients">
          <Stack gap="xs" align="flex-start">
            <Text size="sm">{list.error.message}</Text>
            <Button size="xs" variant="default" onClick={() => void list.refetch()}>
              Retry
            </Button>
          </Stack>
        </StatusAlert>
      )}

      {!page && list.isPending && (
        <Stack gap="xs" aria-label="Loading patients">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height={44} radius="sm" />
          ))}
        </Stack>
      )}

      {page && page.resources.length === 0 && !list.isFetching && (
        <StatusAlert
          tone="neutral"
          title={
            filters.term && !hasAnyFilter({ ...filters, term: '' })
              ? `No patients match “${filters.term}”`
              : filtered
                ? 'No patients match these filters'
                : 'No patients yet'
          }
        >
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              {filtered
                ? 'Check the spelling, search by family name or RUT, or clear some filters.'
                : 'Create the first patient to get started.'}
            </Text>
            {filtered ? (
              <Button size="xs" variant="default" onClick={clearAll}>
                Clear all
              </Button>
            ) : (
              <Button size="xs" variant="default" component={Link} to="/patients/new">
                New patient
              </Button>
            )}
          </Stack>
        </StatusAlert>
      )}

      {page && page.resources.length > 0 && (
        <>
          <SurveillanceErrorAlert patientIds={page.resources.map((p) => p.id as string)} />
          <PatientsTable
            patients={page.resources}
            sort={filters.sort}
            onSort={(column) => setFilters({ sort: nextSort(filters.sort, column) })}
            onArchive={setToArchive}
            onRestore={onRestore}
          />
          <Group justify="space-between" wrap="wrap">
            <Text size="sm" c="dimmed" className="haws-num">
              Showing {from}–{to}
              {total !== undefined ? ` of ${total}` : ''} · {PAGE_SIZE} per page
            </Text>
            <Group gap="xs">
              <Button
                variant="default"
                disabled={pageIndex === 0 || list.isFetching}
                onClick={() => setPaging({ key: searchKey, index: Math.max(0, pageIndex - 1) })}
              >
                Previous
              </Button>
              <Button
                variant="default"
                disabled={total === undefined || to >= total || list.isFetching}
                onClick={() => setPaging({ key: searchKey, index: pageIndex + 1 })}
              >
                Next
              </Button>
            </Group>
          </Group>
        </>
      )}

      {toArchive && (
        <ArchiveDialog
          patientId={toArchive.id as string}
          patientName={displayName(toArchive)}
          opened
          onClose={() => setToArchive(null)}
        />
      )}
    </Stack>
  );
}
