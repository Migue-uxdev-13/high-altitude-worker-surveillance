import { Button, Group, Modal, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { StatusAlert } from '@/components/status';
import { displayName } from '@/domain/patient';
import type { DeleteReason } from '@/fhir/patientTransactions';
import type { DependentsProgress } from '@/fhir/patientDependents';
import {
  PartialDeletionError,
  TooManyLinkedRecordsError,
  useDeletePatient,
  type PatientRecord,
} from './api';

const REASONS: { value: DeleteReason['code']; label: string }[] = [
  { value: 'duplicate-record', label: 'Duplicate record' },
  { value: 'created-in-error', label: 'Created in error' },
  { value: 'data-subject-request', label: 'Data subject request' },
  { value: 'other', label: 'Other' },
];
const MAX_DETAIL = 500;

type Props = { record: PatientRecord; opened: boolean; onClose: () => void };

/** Delete patient permanently (DS33, DS35, Modal.md). Only reachable for archived patients. */
export function DeleteDialog({ record, opened, onClose }: Props) {
  const navigate = useNavigate();
  const remove = useDeletePatient();
  const fullScreen = useMediaQuery('(max-width: 48em)');
  const name = displayName(record.resource);
  const [typed, setTyped] = useState('');
  const [code, setCode] = useState<DeleteReason['code'] | null>(null);
  const [detail, setDetail] = useState('');
  const [phase, setPhase] = useState<'finding' | 'deleting' | null>(null);
  const [progress, setProgress] = useState<DependentsProgress | null>(null);

  const nameMatches = typed.trim() === name;
  const detailOk =
    code !== 'other' || (detail.trim().length > 0 && detail.trim().length <= MAX_DETAIL);
  const canConfirm = nameMatches && code !== null && detailOk && !remove.isPending;

  const close = () => {
    if (remove.isPending) return;
    remove.reset();
    setTyped('');
    setCode(null);
    setDetail('');
    onClose();
  };

  const confirm = async () => {
    if (!code) return;
    try {
      await remove.mutateAsync({
        record,
        reason: { code, detail: code === 'other' ? detail.trim() : undefined },
        onPhase: (ph, p) => {
          setPhase(ph);
          if (p) setProgress(p);
        },
      });
      notifications.show({
        color: 'green',
        title: 'Patient deleted',
        message: 'The patient and every linked record were removed.',
      });
      navigate('/patients', { replace: true });
    } catch {
      setPhase(null);
    }
  };

  const error = remove.error;
  return (
    <Modal
      opened={opened}
      onClose={close}
      title="Delete patient permanently"
      size="lg"
      fullScreen={fullScreen}
    >
      <Stack gap="md">
        <StatusAlert tone="unfit" title="This cannot be undone">
          This deletes this patient and every record linked to this patient. An audit record
          remains, without clinical data or the patient&apos;s name.
        </StatusAlert>
        <TextInput
          label="Type the patient's full name to confirm"
          description={name}
          value={typed}
          onChange={(e) => setTyped(e.currentTarget.value)}
          autoComplete="off"
          error={typed.length > 0 && !nameMatches ? 'The name does not match' : undefined}
        />
        <Select
          label="Reason"
          withAsterisk
          data={REASONS}
          value={code}
          onChange={(v) => setCode(v as DeleteReason['code'] | null)}
          placeholder="Select a reason"
          allowDeselect={false}
        />
        {code === 'other' && (
          <Textarea
            label="Details"
            withAsterisk
            value={detail}
            onChange={(e) => setDetail(e.currentTarget.value)}
            autosize
            minRows={2}
            error={detail.length > MAX_DETAIL ? `Use at most ${MAX_DETAIL} characters` : undefined}
          />
        )}
        <StatusAlert tone="neutral" title="Historical versions">
          The FHIR server keeps historical versions of deleted records (it does not support
          $expunge).
        </StatusAlert>
        {error && (
          <StatusAlert
            tone="unfit"
            title={
              error instanceof PartialDeletionError
                ? 'The patient was not deleted'
                : 'Nothing was deleted'
            }
          >
            {error instanceof TooManyLinkedRecordsError || error instanceof PartialDeletionError
              ? error.message
              : `The deletion failed: ${error.message}`}
          </StatusAlert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close} disabled={remove.isPending}>
            Cancel
          </Button>
          <Button color="red" onClick={confirm} disabled={!canConfirm} loading={remove.isPending}>
            Delete permanently
          </Button>
        </Group>
        {phase && (
          <Text size="sm" c="dimmed" aria-live="polite">
            {phase === 'finding'
              ? `Finding linked records… ${progress?.found ?? 0} found${progress?.typesTotal ? ` (${progress.typesDone}/${progress.typesTotal} record types checked)` : ''}. This can take a few minutes.`
              : `Deleting ${progress?.found ?? 0} linked records and the patient…`}
          </Text>
        )}
      </Stack>
    </Modal>
  );
}
