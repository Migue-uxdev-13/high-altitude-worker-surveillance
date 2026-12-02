import { Anchor, Breadcrumbs, Button, Skeleton, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import { EVALUATION_TYPES, type EvaluationType } from '@/fhir/profiles';
import { StatusAlert } from '@/components/status';
import {
  blockedReason,
  blockingIssues,
  defaultEvaluationValues,
  framinghamSuggestion,
  withFraminghamSuggestion,
  stepOf,
  stepStatus,
  STEP_LABELS,
  validateEvaluation,
  WIZARD_STEPS,
  type Issues,
  type WizardStep,
} from '@/domain/evaluationForm';
import { stepValueCounts, type EvaluationFormValues } from '@/domain/evaluationValues';
import { displayName, isArchived } from '@/domain/patient';
import { FhirError } from '@/fhir/errors';
import { usePatient } from '@/features/patients/api';
import { useConditions } from '@/features/chart/api';
import { findActiveDuplicate } from '@/fhir/clinicalItems';
import type { Patient } from 'fhir/r4';
import { useSaveEvaluation } from '../api';
import { DiscardEvaluationDialog, Stepper, WizardFooter } from './WizardChrome';
import {
  LabStep,
  ReviewSteps,
  ScoresStep,
  StepIssuesAlert,
  StudiesStep,
  TypeStep,
  VitalsStep,
  type StepProps,
} from './steps';

/**
 * New evaluation wizard (DS43): one form for the six steps, which are child URLs so the form
 * survives moving between them. Leaving with data asks to discard (FR-014).
 */

const LAST_PROFESSIONAL_KEY = 'haws:last-professional:v1';

function readLastProfessional(): string {
  try {
    return localStorage.getItem(LAST_PROFESSIONAL_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveLastProfessional(name: string) {
  try {
    localStorage.setItem(LAST_PROFESSIONAL_KEY, name.trim());
  } catch {
    // Storage blocked: the next evaluation just starts empty.
  }
}

function setPath(
  values: EvaluationFormValues,
  path: string,
  value: string | boolean,
): EvaluationFormValues {
  const [a, b] = path.split('.') as [keyof EvaluationFormValues, string | undefined];
  if (!b) return { ...values, [a]: value };
  return { ...values, [a]: { ...(values[a] as object), [b]: value } };
}

function saveErrorText(e: unknown): { message: string; retry: boolean } {
  if (e instanceof FhirError && e.kind === 'not-found')
    return { message: 'This patient no longer exists.', retry: false };
  if (e instanceof FhirError && e.kind === 'timeout')
    return {
      message:
        'The FHIR server did not respond after 40 s. Your data is still here. Retry, or check back in a few minutes.',
      retry: true,
    };
  if (e instanceof FhirError && (e.kind === 'invalid' || e.kind === 'conflict'))
    return { message: e.message, retry: false };
  return {
    message: `${e instanceof Error ? e.message : 'Unexpected error.'} Your data is still here.`,
    retry: true,
  };
}

export function EvaluationWizardPage() {
  const { id = '', step: rawStep = 'type' } = useParams();
  const patient = usePatient(id);

  if (patient.isPending) {
    return (
      <Stack gap="md" aria-label="Loading">
        <Skeleton height={16} width={260} />
        <Skeleton height={300} radius="md" />
      </Stack>
    );
  }
  if (patient.isError) {
    const notFound = patient.error instanceof FhirError && patient.error.kind === 'not-found';
    return (
      <StatusAlert
        tone={notFound ? 'neutral' : 'unfit'}
        title={notFound ? 'This patient no longer exists' : 'Could not load the patient'}
      >
        <Anchor component={Link} to="/patients" size="sm">
          Back to patients
        </Anchor>
      </StatusAlert>
    );
  }
  const step = (WIZARD_STEPS as readonly string[]).includes(rawStep)
    ? (rawStep as WizardStep)
    : null;
  if (!step) return <Navigate to={`/patients/${id}/evaluations/new/type`} replace />;
  if (isArchived(patient.data.resource)) return <ArchivedRedirect patientId={id} />;
  return (
    <Wizard
      patientId={id}
      patient={patient.data.resource}
      patientName={displayName(patient.data.resource)}
      step={step}
    />
  );
}

function ArchivedRedirect({ patientId }: { patientId: string }) {
  useEffect(() => {
    notifications.show({
      color: 'gray',
      title: 'This patient is archived',
      message: 'Restore the patient to record an evaluation.',
    });
  }, []);
  return <Navigate to={`/patients/${patientId}`} replace />;
}

function Wizard({
  patientId,
  patient,
  patientName,
  step,
}: {
  patientId: string;
  patient: Patient;
  patientName: string;
  step: WizardStep;
}) {
  const navigate = useNavigate();
  const save = useSaveEvaluation(patientId);
  const [params] = useSearchParams();
  // "New acclimatization control" preselects the suggested type (spec 009 FR-011); invalid → ignored
  const [initial] = useState(() => {
    const v = defaultEvaluationValues(new Date(), readLastProfessional());
    const t = params.get('type');
    return t && t in EVALUATION_TYPES ? { ...v, type: t as EvaluationType } : v;
  });
  const [values, setValues] = useState<EvaluationFormValues>(initial);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [visited, setVisited] = useState<Set<WizardStep>>(new Set([step]));
  const [revealed, setRevealed] = useState<Set<WizardStep>>(new Set());
  const saved = useRef(false);
  const base = `/patients/${patientId}/evaluations/new`;
  const hrefFor = useCallback((s: WizardStep) => `${base}/${s}`, [base]);

  // Leaving a step reveals its required-field errors (DS46).
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current !== step) {
      const left = previous.current;
      setRevealed((r) => new Set(r).add(left));
      setVisited((v) => new Set(v).add(step));
      previous.current = step;
      window.scrollTo({ top: 0 });
    }
  }, [step]);

  const issues = useMemo(() => validateEvaluation(values), [values]);
  // Framingham suggestion (D27): diabetes comes from the patient's active conditions.
  const conditions = useConditions(patientId);
  const diabetes = conditions.data
    ? !!findActiveDuplicate('diabetes', conditions.data.resources)
    : undefined;
  const framingham = useMemo(
    () =>
      framinghamSuggestion(values, {
        gender: patient.gender,
        birthDate: patient.birthDate,
        diabetes,
      }),
    [values, patient.gender, patient.birthDate, diabetes],
  );
  const blocking = useMemo(() => blockingIssues(values, issues), [values, issues]);
  const shown: Issues = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(issues).filter(([path]) => {
          const s = stepOf(path);
          if (revealed.has(s) || step === 'review') return true;
          return touched.has(path);
        }),
      ),
    [issues, revealed, touched, step],
  );
  const stepShown = (s: WizardStep): Issues =>
    Object.fromEntries(Object.entries(shown).filter(([p]) => stepOf(p) === s));

  const counts = stepValueCounts(values);
  const dirty =
    values.type !== initial.type ||
    values.professional !== initial.professional ||
    counts.vitals + counts.laboratory + counts.scores + counts.studies > 0;
  const blocker = useBlocker(
    ({ nextLocation }) =>
      dirty && !saved.current && !save.isPending && !nextLocation.pathname.startsWith(base),
  );
  // Reloading or closing the tab with data also asks first (FR-014); the browser shows its own text.
  useEffect(() => {
    if (!dirty || saved.current) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const stepsWithData = [
    values.type ? 1 : 0,
    counts.vitals,
    counts.laboratory,
    counts.scores,
    counts.studies,
  ].filter(Boolean).length;

  const props: StepProps = {
    values,
    shown: stepShown(step),
    prefilled: !!initial.professional && values.professional === initial.professional,
    framingham,
    set: (path, value) =>
      setValues((v) => {
        const next = setPath(v, path, value);
        // A changed value needs a new confirmation (FR-008).
        if (typeof value === 'string' && v.confirmed[path])
          next.confirmed = { ...next.confirmed, [path]: false };
        return next;
      }),
    touch: (path) => setTouched((t) => (t.has(path) ? t : new Set(t).add(path))),
    confirm: (path, confirmed) =>
      setValues((v) => ({ ...v, confirmed: { ...v.confirmed, [path]: confirmed } })),
  };

  const reason = blockedReason(values, issues);
  const onSave = () => {
    if (reason || save.isPending) return;
    save.mutate(withFraminghamSuggestion(values, framingham), {
      onSuccess: ({ encounter }) => {
        saved.current = true;
        saveLastProfessional(values.professional);
        notifications.show({ color: 'green', message: 'Evaluation saved' });
        navigate(`/patients/${patientId}/evaluations/${encounter.id}`, { replace: true });
      },
    });
  };

  const index = WIZARD_STEPS.indexOf(step);
  const error = save.isError ? saveErrorText(save.error) : undefined;
  const blockingSteps = [...new Set(Object.keys(blocking).map(stepOf))];

  return (
    <Stack gap="lg" pb={0}>
      <Breadcrumbs>
        <Anchor component={Link} to="/patients" size="sm">
          Patients
        </Anchor>
        <Anchor component={Link} to={`/patients/${patientId}`} size="sm">
          {patientName}
        </Anchor>
        <Text size="sm">New evaluation</Text>
      </Breadcrumbs>
      <div>
        <Title order={1}>New evaluation</Title>
        <Text size="sm" c="var(--haws-text-muted)">
          Only Type &amp; date is required. Move between steps freely; nothing is lost until you
          leave.
        </Text>
      </div>
      <Stepper steps={stepStatus(values, issues, step, visited)} hrefFor={hrefFor} />

      <div className="p4-wizard-body" inert={save.isPending || undefined}>
        {step === 'review' ? (
          <Stack gap="md">
            {save.isPending && (
              <StatusAlert tone="info" title="Saving the evaluation">
                All records are sent together. The steps cannot be edited until saving finishes.
              </StatusAlert>
            )}
            {error && !save.isPending && (
              <StatusAlert tone="unfit" title="Nothing was saved">
                <Stack gap="xs" align="flex-start">
                  <Text size="sm">{error.message}</Text>
                  {error.retry ? (
                    <Button size="xs" variant="default" onClick={onSave}>
                      Retry
                    </Button>
                  ) : (
                    <Anchor component={Link} to="/patients" size="sm">
                      Back to patients
                    </Anchor>
                  )}
                </Stack>
              </StatusAlert>
            )}
            {!save.isPending && blockingSteps.length > 0 && (
              <StatusAlert
                tone="unfit"
                title={`Fix ${blockingSteps.length} step${blockingSteps.length === 1 ? '' : 's'} before saving`}
              >
                <Stack gap={4} align="flex-start">
                  {blockingSteps.map((s) => (
                    <Anchor key={s} component={Link} to={hrefFor(s)} size="sm">
                      Go to {STEP_LABELS[s]}
                    </Anchor>
                  ))}
                </Stack>
              </StatusAlert>
            )}
            {!save.isPending && !blockingSteps.length && reason && (
              <StatusAlert tone="review" title="Add at least one measurement, score or study">
                An evaluation needs at least one recorded value before it can be saved.
              </StatusAlert>
            )}
            <ReviewSteps
              values={values}
              issues={issues}
              framingham={framingham}
              hrefFor={hrefFor}
              editable={!save.isPending}
            />
          </Stack>
        ) : (
          <Stack gap="md">
            <StepIssuesAlert step={step} shown={revealed.has(step) ? stepShown(step) : {}} />
            {step === 'type' && <TypeStep {...props} />}
            {step === 'vitals' && <VitalsStep {...props} />}
            {step === 'laboratory' && <LabStep {...props} />}
            {step === 'scores' && <ScoresStep {...props} />}
            {step === 'studies' && <StudiesStep {...props} />}
          </Stack>
        )}
      </div>

      <WizardFooter
        onCancel={() => navigate(`/patients/${patientId}`)}
        backHref={index > 0 ? hrefFor(WIZARD_STEPS[index - 1] as WizardStep) : undefined}
        nextHref={
          index < WIZARD_STEPS.length - 1
            ? hrefFor(WIZARD_STEPS[index + 1] as WizardStep)
            : undefined
        }
        last={step === 'review'}
        saving={save.isPending}
        blockedReason={reason}
        onSave={onSave}
      />
      <DiscardEvaluationDialog
        opened={blocker.state === 'blocked'}
        stepsWithData={stepsWithData}
        onKeep={() => blocker.reset?.()}
        onDiscard={() => blocker.proceed?.()}
      />
    </Stack>
  );
}
