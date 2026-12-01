import { Anchor, Box, Container, Group, Text } from '@mantine/core';
import { IconMountain } from '@tabler/icons-react';
import { Link, NavLink, Outlet } from 'react-router';

/** App header (DS21, DS38, DS57): the app name links to Home; Home · Patients · Worksites · About; synthetic-data notice. */
export function AppShell() {
  const link = (to: string, label: string) => (
    <Anchor
      component={NavLink}
      to={to}
      end={to === '/'}
      size="sm"
      fw={600}
      underline="never"
      // NavLink adds the `active` class and aria-current="page"; the look is in global.css.
      className="haws-nav-link"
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
              <Anchor
                component={Link}
                to="/"
                underline="never"
                c="var(--haws-text)"
                className="haws-focus"
              >
                <Group gap="xs">
                  <IconMountain size={22} stroke={1.75} color="var(--haws-primary)" aria-hidden />
                  <Text fw={600} size="md">
                    High-Altitude Worker Surveillance
                  </Text>
                </Group>
              </Anchor>
              <Group gap="md" component="nav" aria-label="Main">
                {link('/', 'Home')}
                {link('/patients', 'Patients')}
                {link('/worksites', 'Worksites')}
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
