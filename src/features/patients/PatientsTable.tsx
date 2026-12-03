import {
  ActionIcon,
  Anchor,
  Card,
  Group,
  Menu,
  Stack,
  Table,
  Text,
  UnstyledButton,
  VisuallyHidden,
} from '@mantine/core';
import {
  IconArchive,
  IconArrowDown,
  IconArrowUp,
  IconArrowsSort,
  IconDots,
  IconExternalLink,
  IconPencil,
  IconRestore,
} from '@tabler/icons-react';
import type { Patient } from 'fhir/r4';
import { Link, useNavigate } from 'react-router';
import { ArchivedBadge } from '@/components/status';
import { SurveillanceCell } from '@/features/occupational/SurveillanceCell';
import { ageInYears, displayName, genderLabel, isArchived, patientRut } from '@/domain/patient';
import type { ListSort, SortColumn } from '@/domain/patientFilters';
import { DecisionCell } from '@/features/surveillance/DecisionCell';
import { formatRut } from '@/domain/rut';
import { formatBirthDate } from './format';

const SORT_HINT: Record<SortColumn, { asc: string; desc: string }> = {
  name: { asc: 'A–Z', desc: 'Z–A' },
  age: { asc: 'youngest first', desc: 'oldest first' },
  gender: { asc: 'female first', desc: 'male first' },
};

/** Column header that orders the list (aria-sort, arrow for the active direction). */
function SortableTh({
  column,
  label,
  sort,
  onSort,
}: {
  column: SortColumn;
  label: string;
  sort: ListSort | undefined;
  onSort: (column: SortColumn) => void;
}) {
  const s = sort ?? { column: 'name', dir: 'asc' };
  const active = s.column === column;
  const Icon = !active ? IconArrowsSort : s.dir === 'asc' ? IconArrowUp : IconArrowDown;
  const next = active && s.dir === 'asc' ? 'desc' : 'asc';
  return (
    <Table.Th aria-sort={active ? (s.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <UnstyledButton
        onClick={() => onSort(column)}
        className="haws-focus"
        aria-label={`${label}, sort ${SORT_HINT[column][next]}`}
        style={{ fontWeight: 'inherit', fontSize: 'inherit' }}
      >
        <Group gap={4} wrap="nowrap">
          {label}
          <Icon
            size={14}
            stroke={1.75}
            color={active ? 'var(--haws-text)' : 'var(--haws-text-muted)'}
            aria-hidden
          />
        </Group>
      </UnstyledButton>
    </Table.Th>
  );
}

type Props = {
  patients: Patient[];
  sort: ListSort | undefined;
  onSort: (column: SortColumn) => void;
  onArchive: (patient: Patient) => void;
  onRestore: (patient: Patient) => void;
};

/** Patients table (DS24, DataTable.md). Fitness shows the last decision; never computes the light (D12). */
export function PatientsTable({ patients, sort, onSort, onArchive, onRestore }: Props) {
  const navigate = useNavigate();
  return (
    <Card p={0}>
      <Table.ScrollContainer minWidth={760}>
        <Table highlightOnHover verticalSpacing="xs" fz="sm">
          <Table.Thead>
            <Table.Tr>
              <SortableTh column="name" label="Name" sort={sort} onSort={onSort} />
              <SortableTh column="age" label="Age" sort={sort} onSort={onSort} />
              <SortableTh column="gender" label="Gender" sort={sort} onSort={onSort} />
              <Table.Th>Surveillance</Table.Th>
              <Table.Th>Fitness</Table.Th>
              <Table.Th w={48}>
                <VisuallyHidden>Actions</VisuallyHidden>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {patients.map((p) => {
              const archived = isArchived(p);
              const rut = patientRut(p);
              const age = ageInYears(p.birthDate);
              const open = () => navigate(`/patients/${p.id}`);
              return (
                <Table.Tr
                  key={p.id}
                  onClick={open}
                  style={{
                    cursor: 'pointer',
                    color: archived ? 'var(--haws-text-muted)' : undefined,
                  }}
                >
                  <Table.Td>
                    <Stack gap={2}>
                      <Group gap="xs">
                        <Anchor
                          component={Link}
                          to={`/patients/${p.id}`}
                          fw={600}
                          size="sm"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {displayName(p)}
                        </Anchor>
                        {archived && <ArchivedBadge />}
                      </Group>
                      <Text size="xs" c="dimmed" ff={rut ? 'monospace' : undefined}>
                        {rut ? formatRut(rut) : 'No RUT'}
                      </Text>
                    </Stack>
                  </Table.Td>
                  <Table.Td className="haws-num" title={formatBirthDate(p.birthDate)}>
                    {age === undefined ? '—' : age}
                  </Table.Td>
                  <Table.Td>{genderLabel(p.gender)}</Table.Td>
                  <Table.Td>{p.id && <SurveillanceCell patientId={p.id} />}</Table.Td>
                  <Table.Td>{p.id && <DecisionCell patientId={p.id} />}</Table.Td>
                  <Table.Td onClick={(e) => e.stopPropagation()}>
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          aria-label={`More actions for ${displayName(p)}`}
                        >
                          <IconDots size={16} stroke={1.75} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item leftSection={<IconExternalLink size={16} />} onClick={open}>
                          Open
                        </Menu.Item>
                        {!archived && (
                          <Menu.Item
                            leftSection={<IconPencil size={16} />}
                            onClick={() => navigate(`/patients/${p.id}/edit`)}
                          >
                            Edit
                          </Menu.Item>
                        )}
                        {archived ? (
                          <Menu.Item
                            leftSection={<IconRestore size={16} />}
                            onClick={() => onRestore(p)}
                          >
                            Restore patient
                          </Menu.Item>
                        ) : (
                          <Menu.Item
                            leftSection={<IconArchive size={16} />}
                            onClick={() => onArchive(p)}
                          >
                            Archive patient
                          </Menu.Item>
                        )}
                      </Menu.Dropdown>
                    </Menu>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Card>
  );
}
