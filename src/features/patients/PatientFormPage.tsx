import {
  Anchor,
  Box,
  Breadcrumbs,
  Button,
  Loader,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { StatusAlert } from '@/components/status';
import { displayName, isArchived } from '@/domain/patient';
import { formValuesFromPatient } from '@/domain/patientForm';
import { FhirError } from '@/fhir/errors';
import { patientKeys, useCreatePatient, usePatient, useUpdatePatient } from './api';
import { PatientForm } from './PatientForm';

/** New patient (`/patients/new`) and Edit patient (`/patients/:id/edit`) — DS26–DS28. */
export function PatientFormPage({ mode }: { mode: 'new' | 'edit' }) {
  return mode === 'new' ? <NewPatient /> : <EditPatient />;
}

function NewPatient() {
  const navigate = useNavigate();
  const create = useCreatePatient();
  const [existingId, setExistingId] = useState<string | undefined>();

  return (
    <Stack gap="md">
      <Breadcrumbs>
        <Anchor component={Link} to="/patients" size="sm">
          Patients
        </Anchor>
        <Text size="sm">New patient</Text>
      </Breadcrumbs>
      <Title order={1}>New patient</Title>
      <PatientForm
        submitLabel="Save patient"
        showDuplicateHint
        submitting={create.isPending}
        onCancel={() => navigate('/patients')}
        onSubmit={async (values) => {
          setExistingId(undefined);
          try {
            const result = await create.mutateAsync(values);
            if (result.created) {
              notifications.show({
                color: 'green',
                title: 'Patient created',
                message: displayName(result.record.resource),
              });
              navigate(`/patients/${result.record.resource.id}`);
            } else {
              setExistingId(result.existingId);
            }
          } catch {
            // Shown below from create.error; the form keeps its data.
          }
        }}
        alerts={
          <>
            {existingId && (
              <StatusAlert tone="review" title="A patient with this RUT already exists">
                <Button size="xs" variant="default" component={Link} to={`/patients/${existingId}`}>
                  Open existing record
                </Button>
              </StatusAlert>
            )}
            {create.error && (
              <StatusAlert tone="unfit" title="Could not save the patient">
                {create.error.message}
              </StatusAlert>
            )}
          </>
        }
      />
    </Stack>
  );
}

function EditPatient() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const patient = usePatient(id);
  const update = useUpdatePatient();
  const [formKey, setFormKey] = useState(0);
  const conflict = update.error instanceof FhirError && update.error.kind === 'conflict';

  useEffect(() => {
    if (patient.data && isArchived(patient.data.resource)) {
      notifications.show({
        color: 'gray',
        title: 'Archived patient',
        message: 'Restore the patient to edit.',
      });
    }
  }, [patient.data]);

  if (patient.isPending) return <Loader size="sm" aria-label="Loading patient" />;
  if (patient.isError) {
    const notFound = patient.error instanceof FhirError && patient.error.kind === 'not-found';
    return (
      <StatusAlert
        tone={notFound ? 'neutral' : 'unfit'}
        title={notFound ? 'Patient not found' : 'Could not load the patient'}
      >
        <Anchor component={Link} to="/patients" size="sm">
          Back to patients
        </Anchor>
      </StatusAlert>
    );
  }

  const record = patient.data;
  if (isArchived(record.resource)) return <Navigate to={`/patients/${id}`} replace />;

  const name = displayName(record.resource);
  const genderNeedsChoice =
    record.resource.gender !== 'male' && record.resource.gender !== 'female';

  const reload = async () => {
    await qc.invalidateQueries({ queryKey: patientKeys.detail(id) });
    await patient.refetch();
    update.reset();
    setFormKey((k) => k + 1);
  };

  return (
    <Stack gap="md">
      <Breadcrumbs>
        <Anchor component={Link} to="/patients" size="sm">
          Patients
        </Anchor>
        <Anchor component={Link} to={`/patients/${id}`} size="sm">
          {name}
        </Anchor>
        <Text size="sm">Edit</Text>
      </Breadcrumbs>
      <Title order={1}>Edit patient</Title>
      <PatientForm
        key={formKey}
        defaultValues={formValuesFromPatient(record.resource)}
        submitLabel="Save changes"
        submitting={update.isPending}
        onCancel={() => navigate(`/patients/${id}`)}
        onSubmit={async (values) => {
          try {
            await update.mutateAsync({ record, values });
            notifications.show({ color: 'green', title: 'Changes saved', message: name });
            navigate(`/patients/${id}`);
          } catch {
            // Shown below.
          }
        }}
        alerts={
          <>
            {genderNeedsChoice && (
              <StatusAlert tone="review" title="Gender needs a value">
                This record has gender “{record.resource.gender ?? 'unknown'}”. Select Male or
                Female to continue.
              </StatusAlert>
            )}
            {conflict && (
              <StatusAlert tone="review" title="Someone else changed this patient">
                <Button size="xs" variant="default" onClick={() => void reload()}>
                  Reload latest version
                </Button>
              </StatusAlert>
            )}
            {update.error && !conflict && (
              <StatusAlert tone="unfit" title="Could not save the changes">
                {update.error.message}
              </StatusAlert>
            )}
          </>
        }
        extraSection={
          <Box p="md" style={{ borderTop: '1px solid var(--haws-border)' }}>
            <Text size="xs" fw={600} tt="uppercase" lts="0.06em" c="dimmed" mb="sm">
              Record
            </Text>
            <TextInput
              label="FHIR id"
              value={id}
              readOnly
              styles={{
                input: {
                  background: 'var(--haws-surface-muted)',
                  fontFamily: 'var(--mantine-font-family-monospace)',
                },
              }}
            />
            <Text size="xs" c="dimmed" mt="xs">
              Identifiers and data this app does not manage are preserved.
            </Text>
          </Box>
        }
      />
    </Stack>
  );
}
