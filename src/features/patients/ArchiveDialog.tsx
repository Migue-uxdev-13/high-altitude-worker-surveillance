import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StatusAlert } from '@/components/status';
import { FhirError } from '@/fhir/errors';
import { fetchPatientRecord, useArchivePatient } from './api';

const MAX_REASON = 500;

type Props = {
  patientId: string;
  patientName: string;
  opened: boolean;
  onClose: () => void;
  onArchived?: () => void;
};

/** Archive patient (ArchiveDialog.dc.html, Modal.md): reversible, optional reason. */
export function ArchiveDialog({ patientId, patientName, opened, onClose, onArchived }: Props) {
  const qc = useQueryClient();
  const archive = useArchivePatient();
  const [reason, setReason] = useState('');
  const fullScreen = useMediaQuery('(max-width: 48em)');
  const tooLong = reason.length > MAX_REASON;

  const close = () => {
    if (archive.isPending) return;
    archive.reset();
    setReason('');
    onClose();
  };

  const confirm = async () => {
    try {
      const record = await fetchPatientRecord(qc, patientId);
      await archive.mutateAsync({ record, reason: reason.trim() || undefined });
      notifications.show({
        color: 'green',
        title: 'Patient archived',
        message: `${patientName} is hidden from the list.`,
      });
      setReason('');
      onClose();
      onArchived?.();
    } catch {
      // Error shown inline from archive.error.
    }
  };

  const error = archive.error;
  return (
    <Modal
      opened={opened}
      onClose={close}
      title="Archive patient"
      size="md"
      fullScreen={fullScreen}
    >
      <Stack gap="md">
        <Text size="sm">
          <strong>{patientName}</strong> will be hidden from the patient list. You can restore the
          record at any time.
        </Text>
        <Textarea
          label="Reason (optional)"
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value)}
          autosize
          minRows={2}
          error={tooLong ? `Use at most ${MAX_REASON} characters` : undefined}
        />
        {error && (
          <StatusAlert tone="unfit" title="Could not archive the patient">
            {error instanceof FhirError && error.kind === 'conflict'
              ? 'Someone else changed this patient. Close this dialog and try again.'
              : error.message}
          </StatusAlert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close} disabled={archive.isPending}>
            Cancel
          </Button>
          <Button onClick={confirm} loading={archive.isPending} disabled={tooLong}>
            Archive patient
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
