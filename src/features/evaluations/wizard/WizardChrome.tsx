import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { IconAlertCircle, IconCheck } from '@tabler/icons-react';
import { Link } from 'react-router';
import type { StepStatus, WizardStep } from '@/domain/evaluationForm';
import '../p4.css';

/** Stepper (Stepper.dc.html, DS44): six steps as links; "Step N of 6" below 768 px. */
export function Stepper({
  steps,
  hrefFor,
}: {
  steps: StepStatus[];
  hrefFor: (step: WizardStep) => string;
}) {
  const index = Math.max(
    0,
    steps.findIndex((s) => s.state === 'current'),
  );
  const current = steps[index];
  return (
    <nav aria-label="Evaluation steps">
      <ol className="p4-steps">
        {steps.map((s, i) => (
          <li key={s.step} className="p4-step" data-s={s.state}>
            <Link
              to={hrefFor(s.step)}
              className="p4-step-link"
              aria-current={s.state === 'current' ? 'step' : undefined}
              aria-label={`Step ${i + 1}, ${s.label}${s.caption ? `, ${s.caption}` : ''}`}
            >
              <span className="p4-dot" aria-hidden>
                {s.state === 'done' ? (
                  <IconCheck size={14} />
                ) : s.state === 'error' ? (
                  <IconAlertCircle size={14} />
                ) : (
                  i + 1
                )}
              </span>
              <span className="p4-step-text" aria-hidden>
                <span className="p4-step-label">{s.label}</span>
                {s.caption && <span className="p4-step-cap">{s.caption}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="p4-steps-compact">
        <Text size="xs" c="var(--haws-text-muted)">{`Step ${index + 1} of ${steps.length}`}</Text>
        <Text fw={600}>{current?.label}</Text>
      </div>
    </nav>
  );
}

/** Sticky footer (WizardFooter.dc.html, DS45). While saving, a double click sends only one save. */
export function WizardFooter({
  onCancel,
  backHref,
  nextHref,
  last,
  saving,
  blockedReason,
  onSave,
}: {
  onCancel: () => void;
  backHref?: string;
  nextHref?: string;
  last: boolean;
  saving: boolean;
  blockedReason?: string;
  onSave: () => void;
}) {
  return (
    <div className="p4-footer">
      <div className="p4-footer-in">
        <Button variant="subtle" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Group gap="sm" ml="auto" wrap="wrap" justify="flex-end">
          {saving && (
            <Text size="xs" c="var(--haws-text-muted)">
              Saving can take up to 40 s. Keep this page open.
            </Text>
          )}
          {last && !saving && blockedReason && (
            <Text size="xs" c="var(--haws-error-text)" id="save-blocked">
              {blockedReason}
            </Text>
          )}
          {backHref && (
            <Button variant="default" component={Link} to={backHref} disabled={saving}>
              Back
            </Button>
          )}
          {last ? (
            <Button
              onClick={onSave}
              loading={saving}
              disabled={!!blockedReason || saving}
              aria-describedby={blockedReason ? 'save-blocked' : undefined}
            >
              {saving ? 'Saving…' : 'Save evaluation'}
            </Button>
          ) : (
            nextHref && (
              <Button component={Link} to={nextHref}>
                Next
              </Button>
            )
          )}
        </Group>
      </div>
    </div>
  );
}

/** "Discard this evaluation?" (DiscardEvaluationDialog.dc.html). */
export function DiscardEvaluationDialog({
  opened,
  stepsWithData,
  onKeep,
  onDiscard,
}: {
  opened: boolean;
  stepsWithData: number;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  return (
    <Modal opened={opened} onClose={onKeep} title="Discard this evaluation?" centered>
      <Stack gap="md">
        <Text size="sm">
          {stepsWithData > 0
            ? `You have entered data in ${stepsWithData} step${stepsWithData === 1 ? '' : 's'} of this evaluation. `
            : ''}
          If you leave now, nothing is saved and the data is lost.
        </Text>
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onKeep} data-autofocus>
            Keep editing
          </Button>
          <Button color="red" onClick={onDiscard}>
            Discard evaluation
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
