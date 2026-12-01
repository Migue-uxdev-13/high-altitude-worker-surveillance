import { Button, Group, Modal, Select, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import type { Condition, Patient } from 'fhir/r4';
import { useState } from 'react';
import { StatusAlert } from '@/components/status';
import { toConditionItem } from '@/domain/conditions';
import { MEDICATION_GROUPS } from '@/fhir/codes';
import {
  conditionOptions,
  findActiveDuplicate,
  type ConditionClinicalStatus,
  type ConditionVerificationStatus,
} from '@/fhir/clinicalItems';
import { formatDate } from '@/features/patients/format';
import {
  DateField,
  RadioGroupField,
  SelectField,
  TextareaField,
  TextField,
} from '@/features/evaluations/fields/fields';
import { useAddCondition, useAddMedication } from './api';

/** "Add condition" and "Add medication" (AddConditionDialog, AddMedicationDialog .dc.html; spec 005 US3). */

const CLINICAL: { value: ConditionClinicalStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'recurrence', label: 'Recurrence' },
  { value: 'remission', label: 'Remission' },
  { value: 'resolved', label: 'Resolved' },
];
const VERIFICATION: { value: ConditionVerificationStatus; label: string }[] = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'provisional', label: 'Provisional' },
  { value: 'unconfirmed', label: 'Unconfirmed' },
];

const today = () => dayjs().format('YYYY-MM-DD');
const future = (date: string) => !!date && dayjs(date).isAfter(dayjs(), 'day');

export function AddConditionDialog({
  patientId,
  gender,
  conditions,
  opened,
  onClose,
}: {
  patientId: string;
  gender: Patient['gender'];
  /** Active conditions already loaded, for "Already recorded as active" (FR-020). */
  conditions: Condition[];
  opened: boolean;
  onClose: () => void;
}) {
  const add = useAddCondition(patientId);
  const [key, setKey] = useState('');
  const [clinical, setClinical] = useState<ConditionClinicalStatus>('active');
  const [verification, setVerification] = useState<ConditionVerificationStatus>('confirmed');
  const [onset, setOnset] = useState('');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);

  const duplicate = key ? findActiveDuplicate(key, conditions) : undefined;
  const dupItem = duplicate ? toConditionItem(duplicate) : undefined;
  const keyIssue =
    tried && !key ? { level: 'required' as const, message: 'Select a condition.' } : undefined;
  const onsetIssue = future(onset)
    ? { level: 'invalid' as const, message: 'Cannot be in the future.' }
    : undefined;
  const noteIssue =
    note.trim().length > 500
      ? { level: 'invalid' as const, message: 'Use 500 characters or fewer.' }
      : undefined;

  const close = () => {
    setKey('');
    setClinical('active');
    setVerification('confirmed');
    setOnset('');
    setNote('');
    setTried(false);
    add.reset();
    onClose();
  };

  const submit = () => {
    setTried(true);
    if (!key || onsetIssue || noteIssue || add.isPending) return;
    add.mutate(
      { key, clinicalStatus: clinical, verificationStatus: verification, onset, note },
      {
        onSuccess: () => {
          notifications.show({ color: 'green', message: 'Condition added' });
          close();
        },
      },
    );
  };

  return (
    <Modal opened={opened} onClose={close} title="Add condition" size="lg">
      <Stack gap="md">
        <SelectField
          id="ac-condition"
          label="Condition"
          required
          placeholder="Select a condition"
          value={key}
          issue={keyIssue}
          options={conditionOptions(gender).map((o) => ({ value: o.key, label: o.label }))}
          onChange={setKey}
        />
        {dupItem && (
          <StatusAlert tone="review" title="Already recorded as active">
            {dupItem.name} is active{dupItem.onset ? ` since ${formatDate(dupItem.onset)}` : ''}.
            Add it again only if this is a separate record.
          </StatusAlert>
        )}
        <RadioGroupField
          name="ac-clinical"
          label="Clinical status"
          options={CLINICAL}
          value={clinical}
          onChange={(v) => setClinical(v as ConditionClinicalStatus)}
        />
        <RadioGroupField
          name="ac-verification"
          label="Verification status"
          options={VERIFICATION}
          value={verification}
          onChange={(v) => setVerification(v as ConditionVerificationStatus)}
        />
        <DateField
          id="ac-onset"
          label="Onset date"
          hint="Optional. Cannot be in the future."
          value={onset}
          max={today()}
          issue={onsetIssue}
          onChange={setOnset}
        />
        <TextareaField
          id="ac-note"
          label="Note"
          max={500}
          value={note}
          note="Optional."
          issue={noteIssue}
          onChange={setNote}
          rows={2}
        />
        {add.isError && (
          <StatusAlert tone="unfit" title="Could not add the condition">
            {add.error.message}
          </StatusAlert>
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close} disabled={add.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={add.isPending}>
            {duplicate ? 'Add condition anyway' : 'Add condition'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

const MEDICATION_DATA = MEDICATION_GROUPS.map((g) => ({
  group: g.group,
  items: g.items.map((i) => ({ value: i.key, label: i.label })),
}));

export function AddMedicationDialog({
  patientId,
  opened,
  onClose,
}: {
  patientId: string;
  opened: boolean;
  onClose: () => void;
}) {
  const add = useAddMedication(patientId);
  const [key, setKey] = useState<string | null>(null);
  const [dose, setDose] = useState('');
  const [start, setStart] = useState(today);
  const [tried, setTried] = useState(false);
  const startIssue = !start
    ? tried
      ? { level: 'required' as const, message: 'Enter the start date.' }
      : undefined
    : future(start)
      ? { level: 'invalid' as const, message: 'Cannot be in the future.' }
      : undefined;
  const doseIssue =
    dose.trim().length > 200
      ? { level: 'invalid' as const, message: 'Use 200 characters or fewer.' }
      : undefined;

  const close = () => {
    setKey(null);
    setDose('');
    setStart(today());
    setTried(false);
    add.reset();
    onClose();
  };

  const submit = () => {
    setTried(true);
    if (!key || !start || startIssue || doseIssue || add.isPending) return;
    add.mutate(
      { key, dose, start },
      {
        onSuccess: () => {
          notifications.show({ color: 'green', message: 'Medication added' });
          close();
        },
      },
    );
  };

  return (
    <Modal opened={opened} onClose={close} title="Add medication" size="lg">
      <Stack gap="md">
        <Select
          label="Medication"
          withAsterisk
          placeholder="Search by name or class"
          searchable
          data={MEDICATION_DATA}
          value={key}
          onChange={setKey}
          nothingFoundMessage="No medication in the list"
          error={tried && !key ? 'Select a medication.' : undefined}
          comboboxProps={{ withinPortal: true }}
        />
        <TextField
          id="am-dose"
          label="Dose"
          max={200}
          placeholder="For example: 50 mg once daily"
          value={dose}
          issue={doseIssue}
          onChange={setDose}
        />
        <DateField
          id="am-start"
          label="Start date"
          hint="Defaults to today."
          value={start}
          max={today()}
          issue={startIssue}
          onChange={setStart}
        />
        <Text size="xs" c="var(--haws-text-muted)">
          Saved as Reported (MedicationStatement).
        </Text>
        {add.isError && (
          <StatusAlert tone="unfit" title="Could not add the medication">
            {add.error.message}
          </StatusAlert>
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close} disabled={add.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={add.isPending}>
            Add medication
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
