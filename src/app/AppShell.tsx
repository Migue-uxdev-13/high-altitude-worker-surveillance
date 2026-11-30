import { Anchor, Box, Container, Group, Text } from '@mantine/core';
import { IconMountain } from '@tabler/icons-react';
import { NavLink, Outlet } from 'react-router';

/** App header (DS21): Patients · About, and the synthetic-data notice. */
export function AppShell() {
  const link = (to: string, label: string) => (
    <Anchor
      component={NavLink}
      to={to}
      size="sm"
      fw={600}
      underline="never"
      style={({ isActive }: { isActive: boolean }) => ({
        color: isActive ? 'var(--haws-primary)' : 'var(--haws-text-muted)',
        borderBottom: isActive ? '2px solid var(--haws-primary)' : '2px solid transparent',
        paddingBlock: 4,
      })}
    >
      {label}
    </Anchor>
  );

  return (
    <Box mih="100vh" bg="var(--haws-page)">
      <Box
        component="header"
        style={{ background: 'var(--haws-surface)', borderBottom: '1px solid var(--haws-border)' }}
      >
        <Container size="lg" py="sm">
          <Group justify="space-between" wrap="wrap" gap="sm">
            <Group gap="lg" wrap="wrap">
              <Group gap="xs">
                <IconMountain size={22} stroke={1.75} color="var(--haws-primary)" aria-hidden />
                <Text fw={600} size="md">
                  High-Altitude Worker Surveillance
                </Text>
              </Group>
              <Group gap="md" component="nav" aria-label="Main">
                {link('/patients', 'Patients')}
                {link('/about', 'About')}
              </Group>
            </Group>
            <Text size="xs" c="dimmed">
              Synthetic data · FHIR R4
            </Text>
          </Group>
        </Container>
      </Box>
      <Container size="lg" py="lg" component="main">
        <Outlet />
      </Container>
    </Box>
  );
}
