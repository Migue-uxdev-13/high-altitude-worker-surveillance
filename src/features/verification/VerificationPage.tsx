import { Alert, Button, Card, Container, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import type { Patient } from 'fhir/r4';
import { useEffect, useState } from 'react';
import { fhirClient } from '@/fhir/client';
import { FhirError } from '@/fhir/errors';

/**
 * Temporary technical page (spec 001, FR-012): confirms the app reaches the FHIR server through
 * the proxy. Replaced by the patient list in spec 002.
 */

async function countPatients(signal: AbortSignal) {
  const started = performance.now();
  const page = await fhirClient.search<Patient>('Patient', { _summary: 'count' }, { signal });
  return { total: page.total ?? 0, seconds: (performance.now() - started) / 1000 };
}

function useElapsedSeconds(running: boolean) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const id = setInterval(() => setElapsed((Date.now() - started) / 1000), 250);
    return () => {
      clearInterval(id);
      setElapsed(0);
    };
  }, [running]);
  return elapsed;
}

export function VerificationPage() {
  const query = useQuery({
    queryKey: ['verification', 'patient-count'],
    queryFn: ({ signal }) => countPatients(signal),
    retry: false,
  });
  const elapsed = useElapsedSeconds(query.isFetching);
  const error = query.error instanceof FhirError ? query.error : null;

  return (
    <Container size="sm" py="xl">
      <Stack gap="md">
        <div>
          <Title order={1}>High-Altitude Worker Surveillance</Title>
          <Text c="dimmed" size="sm">
            Connection check: FHIR server through the secure proxy.
          </Text>
        </div>

        <Card>
          <Stack gap="sm">
            <Text size="xs" fw={600} tt="uppercase" lts="0.06em" c="dimmed">
              FHIR server
            </Text>

            {query.isFetching && (
              <Group gap="sm">
                <Loader size="sm" />
                <Text size="sm" className="haws-num">
                  Querying the server… {elapsed.toFixed(0)} s (searches can take up to 40 s)
                </Text>
              </Group>
            )}

            {!query.isFetching && query.data && (
              <>
                <Text size="lg" fw={600} className="haws-num">
                  Patients on server: {query.data.total}
                </Text>
                <Text size="sm" c="dimmed" className="haws-num">
                  Query time: {query.data.seconds.toFixed(1)} s
                </Text>
              </>
            )}

            {!query.isFetching && query.isError && (
              <Alert color="red" title={`Connection error (${error?.kind ?? 'unknown'})`}>
                {query.error.message}
              </Alert>
            )}

            <Group>
              <Button variant="default" onClick={() => void query.refetch()} disabled={query.isFetching}>
                Retry
              </Button>
            </Group>
          </Stack>
        </Card>
      </Stack>
    </Container>
  );
}
