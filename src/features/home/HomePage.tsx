import {
  Anchor,
  Box,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import {
  IconChevronRight,
  IconClock,
  IconInfoCircle,
  IconMountain,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link } from 'react-router';
import { StatusAlert, StatusBadge } from '@/components/status';
import { formatRut } from '@/domain/rut';
import { useActivePatientCount } from '@/features/patients/api';
import { useHomeWorksitesSummary } from '@/features/occupational/api';
import { formatDateTime } from '@/features/patients/format';
import { DEMO_CLINICIAN } from './demoClinician';
import { formatLongDate, formatOpenedAt, greetingFor } from './greeting';
import { loadRecent } from './recentPatients';

/** Home (Home.dc.html, DS38–DS41): start screen at `/`. */

// The app has no sign-in yet: the session starts when the app is loaded.
const SESSION_START = new Date();

const cardStyle = {
  border: '1px solid var(--haws-border)',
  borderRadius: 'var(--mantine-radius-md)',
  padding: 24,
  minHeight: 200,
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  color: 'var(--haws-text)',
} as const;

function CardHead({
  icon,
  right,
  tone = 'soft',
}: {
  icon: ReactNode;
  right: ReactNode;
  tone?: 'soft' | 'muted' | 'inverse';
}) {
  const colors = {
    soft: { bg: 'var(--haws-primary-soft)', fg: 'var(--haws-primary-soft-text)' },
    muted: { bg: 'var(--haws-surface-muted)', fg: 'var(--haws-text-muted)' },
    inverse: { bg: 'var(--haws-surface)', fg: 'var(--haws-primary)' },
  }[tone];
  return (
    <Group justify="space-between" align="flex-start">
      <ThemeIcon
        size={40}
        radius="md"
        style={{ background: colors.bg, color: colors.fg }}
        aria-hidden
      >
        {icon}
      </ThemeIcon>
      {right}
    </Group>
  );
}

const chevron = (
  <IconChevronRight size={20} stroke={1.75} color="var(--haws-text-muted)" aria-hidden />
);

function PatientsCard() {
  const count = useActivePatientCount();
  return (
    <Box
      component={Link}
      to="/patients"
      className="home-card"
      bg="var(--haws-surface)"
      style={cardStyle}
    >
      <CardHead icon={<IconSearch size={20} stroke={1.75} />} right={chevron} />
      <Stack gap={4}>
        <Title order={2} fz={17} lh="24px">
          Patients
        </Title>
        <Text size="sm" c="var(--haws-text-muted)">
          Search a worker by name, open their chart, edit or archive the record.
        </Text>
      </Stack>
      {/* The count loads on its own and never blocks the screen (constitution VII). */}
      <Group gap={6} align="baseline" mt="auto" aria-live="polite">
        {count.data !== undefined ? (
          <>
            <Text className="haws-num" fz={26} lh="32px" fw={600}>
              {count.data}
            </Text>
            <Text size="sm" c="var(--haws-text-muted)">
              active patient{count.data === 1 ? '' : 's'}
            </Text>
          </>
        ) : (
          <Text size="sm" c="var(--haws-text-muted)">
            {count.isError ? 'Patient count unavailable' : 'Counting patients…'}
          </Text>
        )}
      </Group>
    </Box>
  );
}

function NewPatientCard() {
  return (
    <Box
      component={Link}
      to="/patients/new"
      className="home-quick"
      bg="var(--haws-primary)"
      style={{
        ...cardStyle,
        border: '1px solid var(--haws-primary)',
        color: 'var(--haws-on-primary)',
      }}
    >
      <CardHead
        tone="inverse"
        icon={<IconPlus size={20} stroke={1.75} />}
        right={
          <Text fz={11} lh="16px" fw={600} tt="uppercase" style={{ letterSpacing: '0.06em' }}>
            Shortcut
          </Text>
        }
      />
      <Stack gap={4}>
        <Title order={2} fz={17} lh="24px">
          New patient
        </Title>
        <Text size="sm">
          Create a patient record: name, gender, birth date, and optional RUT and contact details.
        </Text>
      </Stack>
      <Group gap={4} mt="auto" fw={500}>
        Create patient
        <IconChevronRight size={16} stroke={1.75} aria-hidden />
      </Group>
    </Box>
  );
}

function RecentlyOpened() {
  const [recent] = useState(loadRecent);
  const now = new Date();
  return (
    <Paper
      component="section"
      aria-labelledby="recent-title"
      withBorder
      radius="md"
      bg="var(--haws-surface)"
    >
      <Group
        justify="space-between"
        px="md"
        py="sm"
        style={{ borderBottom: '1px solid var(--haws-border)' }}
      >
        <Title
          id="recent-title"
          order={2}
          fz={17}
          lh="24px"
          style={{ display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <IconClock size={16} stroke={1.75} aria-hidden />
          Recently opened
        </Title>
        <Anchor component={Link} to="/patients" size="sm" fw={500} underline="never">
          All patients
        </Anchor>
      </Group>
      {recent.length === 0 ? (
        <Text size="sm" c="var(--haws-text-muted)" px="md" py="md">
          Patients you open appear here (saved in this browser only).
        </Text>
      ) : (
        <Box component="ul" m={0} p={0} py={4} style={{ listStyle: 'none' }}>
          {recent.map((r) => (
            <li key={r.id}>
              <UnstyledButton
                component={Link}
                to={`/patients/${r.id}`}
                className="home-row"
                px="md"
                py={8}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <Stack gap={0} miw={0}>
                  <Text size="sm" fw={600} c="var(--haws-link)" truncate>
                    {r.name}
                  </Text>
                  <Text size="xs" c="var(--haws-text-muted)" ff={r.rut ? 'monospace' : undefined}>
                    {r.rut ? formatRut(r.rut) : 'No RUT'}
                  </Text>
                </Stack>
                <Text
                  size="xs"
                  c="var(--haws-text-muted)"
                  className="haws-num"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  {formatOpenedAt(r.openedAt, now)}
                </Text>
              </UnstyledButton>
            </li>
          ))}
        </Box>
      )}
    </Paper>
  );
}

function WorksitesCard() {
  const summary = useHomeWorksitesSummary();
  return (
    <Box component={Link} to="/worksites" className="home-card" bg="var(--haws-surface)" style={{ ...cardStyle, minHeight: undefined }}>
      <CardHead tone="muted" icon={<IconMountain size={20} stroke={1.75} />} right={chevron} />
      <Stack gap={4}>
        <Title order={2} fz={17} lh="24px">
          Worksites
        </Title>
        <Text size="sm" c="var(--haws-text-muted)">
          Worksites with their altitude, principal company and enrolled workers.
        </Text>
      </Stack>
      {/* Counts load on their own (DS57) */}
      <Text size="sm" c="var(--haws-text-muted)" mt="auto" className="haws-num" aria-live="polite">
        {summary.data
          ? `${summary.data.worksites} worksites · ${summary.data.enrolled} enrolled`
          : summary.isError
            ? 'Counts unavailable'
            : 'Counting…'}
      </Text>
    </Box>
  );
}

function AboutCard() {
  return (
    <Box
      component={Link}
      to="/about"
      className="home-card"
      bg="var(--haws-surface)"
      style={{ ...cardStyle, minHeight: undefined }}
    >
      <CardHead tone="muted" icon={<IconInfoCircle size={20} stroke={1.75} />} right={chevron} />
      <Stack gap={4}>
        <Title order={2} fz={17} lh="24px">
          About
        </Title>
        <Text size="sm" c="var(--haws-text-muted)">
          Purpose of the app, decision-support disclaimer, regulatory references and data policy.
        </Text>
      </Stack>
      <Text size="xs" c="var(--haws-text-muted)" mt="auto">
        Synthetic data only · FHIR R4
      </Text>
    </Box>
  );
}

function SignedInPanel() {
  const c = DEMO_CLINICIAN;
  const rows: [string, ReactNode][] = [
    ['Clinic', c.clinic],
    ['Worksite', `${c.worksite} · ${c.altitudeM.toLocaleString('en-US')} m`],
    [
      'RUT',
      <span style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}>
        {formatRut(c.rut)}
      </span>,
    ],
    ['Email', <span style={{ overflowWrap: 'anywhere' }}>{c.email}</span>],
    [
      'Session',
      <span className="haws-num">Since {formatDateTime(SESSION_START.toISOString())}</span>,
    ],
  ];
  return (
    <Paper
      component="section"
      aria-labelledby="user-title"
      withBorder
      radius="md"
      bg="var(--haws-surface)"
    >
      <Box px="md" py="sm" style={{ borderBottom: '1px solid var(--haws-border)' }}>
        <Title id="user-title" order={2} fz={17} lh="24px">
          Signed in as
        </Title>
      </Box>
      <Stack p="md" gap="md">
        <Group gap="sm" wrap="nowrap">
          <Box
            aria-hidden
            w={48}
            h={48}
            style={{
              flex: 'none',
              borderRadius: '50%',
              background: 'var(--haws-primary-soft)',
              color: 'var(--haws-primary-soft-text)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 17,
              fontWeight: 600,
            }}
          >
            {c.initials}
          </Box>
          <Stack gap={0} miw={0}>
            <Text fz={15} lh="22px" fw={600}>
              {c.name}
            </Text>
            <Text size="sm" c="var(--haws-text-muted)">
              {c.role}
            </Text>
          </Stack>
        </Group>
        <Box
          component="dl"
          m={0}
          fz={13}
          lh="18px"
          style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '8px 16px' }}
        >
          {rows.map(([label, value]) => (
            <Box key={label} style={{ display: 'contents' }}>
              <Text component="dt" fz={13} c="var(--haws-text-muted)">
                {label}
              </Text>
              <Box component="dd" m={0}>
                {value}
              </Box>
            </Box>
          ))}
        </Box>
        <Group gap="xs">
          <StatusBadge tone="primary">Clinician</StatusBadge>
          <StatusBadge tone="neutral" icon={<IconMountain size={14} stroke={1.75} />}>
            High-altitude program
          </StatusBadge>
        </Group>
      </Stack>
      <Group
        justify="flex-end"
        px="md"
        py="sm"
        style={{ borderTop: '1px solid var(--haws-border)' }}
      >
        <Tooltip label="Demo profile: sign-in is not available yet">
          <Button variant="default" size="sm" data-disabled onClick={(e) => e.preventDefault()}>
            Sign out
          </Button>
        </Tooltip>
      </Group>
    </Paper>
  );
}

export function HomePage() {
  const today = new Date();
  return (
    <Stack gap="lg">
      <Stack gap={4}>
        <Title order={1}>
          {greetingFor(today)}, {DEMO_CLINICIAN.greetingName}
        </Title>
        <Text size="sm" c="var(--haws-text-muted)">
          {formatLongDate(today)} · Choose where to start.
        </Text>
      </Stack>
      <Group align="flex-start" gap="lg" wrap="wrap">
        <Box
          style={{
            flex: '999 1 640px',
            minWidth: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: 16,
          }}
        >
          <PatientsCard />
          <NewPatientCard />
          <RecentlyOpened />
          <WorksitesCard />
          <AboutCard />
        </Box>
        <Stack
          component="aside"
          aria-label="Session"
          gap="md"
          style={{ flex: '1 1 300px', minWidth: 0, maxWidth: '100%' }}
        >
          <SignedInPanel />
          <StatusAlert tone="info" title="Decision support only">
            Fitness for work is signed by a physician.
          </StatusAlert>
        </Stack>
      </Group>
    </Stack>
  );
}
