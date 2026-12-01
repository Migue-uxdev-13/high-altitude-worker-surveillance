import { ActionIcon, Button, Group, Menu, Modal, Radio, Stack, Text } from '@mantine/core';
import { IconDots, IconTrashX } from '@tabler/icons-react';
import { useState } from 'react';
import { ENTERED_IN_ERROR_REASONS, type EnteredInErrorReason } from '@/fhir/profiles';
import { StatusAlert } from './status';

/**
 * Record actions menu (DS53) and the "Mark as entered in error" dialog (DS54): a record, a whole
 * evaluation, or the conflict state when someone changed the record meanwhile.
 */

export function RecordActionsMenu({
  label,
  onMarkEnteredInError,
}: {
  label: string;
  onMarkEnteredInError: () => void;
}) {
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" aria-label={`More actions for ${label}`}>
          <IconDots size={16} stroke={1.75} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown aria-label="Record actions">
        <Menu.Item
          leftSection={<IconTrashX size={16} stroke={1.75} />}
          onClick={onMarkEnteredInError}
        >
          Mark as entered in error
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

export type AnnulDialogError = { kind: 'conflict' } | { kind: 'error'; message: string };

export function MarkEnteredInErrorDialog({
  opened,
  variant = 'record',
  description,
  context,
  counts,
  totalRecords,
  pending,
  error,
  onConfirm,
  onClose,
  onReload,
}: {
  opened: boolean;
  variant?: 'record' | 'evaluation';
  /** "Hemoglobin 17.2 g/dL · 1 Dec 2026, 09:40" or "Periodic occupational · 1 Dec 2026, 09:40". */
  description: string;
  /** "Laboratory · Periodic occupational · Dr. Paula Vergara". */
  context?: string;
  /** Evaluation only: "Vital signs (6), laboratory (3), …". */
  counts?: string;
  totalRecords?: number;
  pending: boolean;
  error?: AnnulDialogError;
  onConfirm: (reason: EnteredInErrorReason) => void;
  onClose: () => void;
  onReload?: () => void;
}) {
  const [reason, setReason] = useState<EnteredInErrorReason | ''>('');
  const evaluation = variant === 'evaluation';
  const title = evaluation ? 'Mark evaluation as entered in error' : 'Mark as entered in error';
  const close = () => {
    setReason('');
    onClose();
  };
  const conflict = error?.kind === 'conflict';

  return (
    <Modal opened={opened} onClose={close} title={title} size="md">
      <Stack gap="md">
        {conflict && (
          <StatusAlert tone="review" title="Someone else changed this record">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">
                Nothing was changed. Reload the latest version of the record and try again.
              </Text>
              {onReload && (
                <Button size="xs" variant="default" onClick={onReload}>
                  Reload
                </Button>
              )}
            </Stack>
          </StatusAlert>
        )}
        <div>
          <Text size="sm">
            You are about to mark this {evaluation ? 'evaluation' : 'record'} as entered in error:
          </Text>
          <Text size="sm" fw={600} mt={4}>
            {description}
          </Text>
          {context && (
            <Text size="xs" c="var(--haws-text-muted)">
              {context}
            </Text>
          )}
        </div>
        <Radio.Group
          label="Reason"
          withAsterisk
          value={reason}
          onChange={(v) => setReason(v as EnteredInErrorReason)}
        >
          <Stack gap={6} mt={6}>
            {Object.entries(ENTERED_IN_ERROR_REASONS).map(([value, label]) => (
              <Radio key={value} value={value} label={label} />
            ))}
          </Stack>
        </Radio.Group>
        {evaluation ? (
          <StatusAlert
            tone="unfit"
            title={`This evaluation and its ${totalRecords ?? 0} record${totalRecords === 1 ? '' : 's'} will be marked`}
          >
            {counts ? `${counts}. ` : ''}All records change together, or none do. They stay in the
            server history.
          </StatusAlert>
        ) : (
          <StatusAlert tone="neutral" title="The record stays in the server history">
            It is no longer shown in the chart or used in calculations. This cannot be undone from
            the app.
          </StatusAlert>
        )}
        {error?.kind === 'error' && (
          <StatusAlert tone="unfit" title="Nothing was changed">
            {error.message}
          </StatusAlert>
        )}
        <Group justify="flex-end" gap="sm">
          {(conflict || !reason) && (
            <Text size="xs" c="var(--haws-text-muted)" mr="auto">
              {conflict ? 'Reload the latest version first' : 'Choose a reason first'}
            </Text>
          )}
          <Button variant="default" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button
            color="red"
            onClick={() => reason && onConfirm(reason)}
            disabled={!reason || conflict}
            loading={pending}
          >
            {title}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
