import {
  ActionIcon,
  Anchor,
  Card,
  Group,
  Menu,
  Stack,
  Table,
  Text,
  VisuallyHidden,
} from '@mantine/core';
import {
  IconArchive,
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
import { DecisionCell } from '@/features/surveillance/DecisionCell';
import { formatRut } from '@/domain/rut';
import { formatBirthDate } from './format';

type Props = {
  patients: Patient[];
  onArchive: (patient: Patient) => void;
  onRestore: (patient: Patient) => void;
};

/** Patients table (DS24, DataTable.md). Fitness shows the last decision; never computes the light (D12). */
export function PatientsTable({ patients, onArchive, onRestore }: Props) {
  const navigate = useNavigate();
  return (
    <Card p={0}>
      <Table.ScrollContainer minWidth={760}>
        <Table highlightOnHover verticalSpacing="xs" fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Age</Table.Th>
              <Table.Th>Gender</Table.Th>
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
