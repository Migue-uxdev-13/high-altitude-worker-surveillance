import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Card, Group, Radio, Stack, Text, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import type { ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { patientFormSchema, type PatientFormValues } from '@/domain/patientForm';
import { formatRut, isValidRut, normalizeRut } from '@/domain/rut';

type Props = {
  defaultValues?: Partial<PatientFormValues>;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (values: PatientFormValues) => void;
  onCancel: () => void;
  /** Alerts shown above the form (server errors, duplicates, conflicts). */
  alerts?: ReactNode;
  /** Extra section at the end (Record, on edit). */
  extraSection?: ReactNode;
  /** Footer note about duplicate RUTs (new patient only). */
  showDuplicateHint?: boolean;
};

const Section = ({
  title,
  children,
  first,
}: {
  title: string;
  children: ReactNode;
  first?: boolean;
}) => (
  <Box p="md" style={first ? undefined : { borderTop: '1px solid var(--haws-border)' }}>
    <Text size="xs" fw={600} tt="uppercase" lts="0.06em" c="dimmed" mb="sm">
      {title}
    </Text>
    <Stack gap="sm">{children}</Stack>
  </Box>
);

const today = new Date();

/** Patient form (DS26–DS27, TextInput.md). Validation: domain/patientForm.ts. */
export function PatientForm({
  defaultValues,
  submitLabel,
  submitting,
  onSubmit,
  onCancel,
  alerts,
  extraSection,
  showDuplicateHint,
}: Props) {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    defaultValues: { given: '', family: '', rut: '', phone: '', email: '', ...defaultValues },
  });

  const formatRutOnBlur = () => {
    const raw = getValues('rut');
    if (raw && isValidRut(raw)) {
      const n = normalizeRut(raw);
      if (n) setValue('rut', formatRut(n), { shouldValidate: true });
    }
  };

  return (
    <Stack gap="md" maw={760}>
      {alerts}
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Card p={0}>
          <Section title="Identity" first>
            <Group grow align="flex-start" wrap="wrap">
              <TextInput
                label="Given name(s)"
                withAsterisk
                error={errors.given?.message}
                {...register('given')}
              />
              <TextInput
                label="Family name(s)"
                withAsterisk
                error={errors.family?.message}
                {...register('family')}
              />
            </Group>
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <Radio.Group
                  label="Gender"
                  withAsterisk
                  value={field.value ?? null}
                  onChange={(v) => field.onChange(v)}
                  onBlur={field.onBlur}
                  error={errors.gender?.message}
                >
                  <Group gap="lg" mt={4}>
                    <Radio value="male" label="Male" />
                    <Radio value="female" label="Female" />
                  </Group>
                </Radio.Group>
              )}
            />
            <Group grow align="flex-start" wrap="wrap">
              <Controller
                control={control}
                name="birthDate"
                render={({ field }) => (
                  <DateInput
                    label="Birth date"
                    withAsterisk
                    description="Day, month and year, e.g. 3 Mar 1988."
                    valueFormat="DD MMM YYYY"
                    maxDate={today}
                    value={field.value || null}
                    onChange={(v) => field.onChange(v ?? '')}
                    onBlur={field.onBlur}
                    error={errors.birthDate?.message}
                    clearable
                  />
                )}
              />
              <TextInput
                label="RUT"
                description="Optional. For example 12.345.678-5."
                styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
                error={errors.rut?.message}
                {...register('rut', { onBlur: formatRutOnBlur })}
              />
            </Group>
          </Section>
          <Section title="Contact">
            <Group grow align="flex-start" wrap="wrap">
              <TextInput
                label="Phone"
                type="tel"
                error={errors.phone?.message}
                {...register('phone')}
              />
              <TextInput
                label="Email"
                type="email"
                error={errors.email?.message}
                {...register('email')}
              />
            </Group>
          </Section>
          {extraSection}
          <Group
            justify="space-between"
            p="md"
            wrap="wrap"
            style={{
              background: 'var(--haws-surface-muted)',
              borderTop: '1px solid var(--haws-border)',
            }}
          >
            <Text size="xs" c="dimmed">
              {showDuplicateHint
                ? 'If the RUT already exists, you will be offered the existing record.'
                : ''}
            </Text>
            <Group gap="sm">
              <Button variant="default" onClick={onCancel} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                {submitLabel}
              </Button>
            </Group>
          </Group>
        </Card>
      </form>
    </Stack>
  );
}
