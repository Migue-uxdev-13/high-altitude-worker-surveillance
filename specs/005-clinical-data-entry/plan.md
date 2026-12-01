# Implementation Plan: Registro de datos clínicos

**Branch**: `005-clinical-data-entry` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-clinical-data-entry/spec.md`

## Summary

Primera spec del Hito B (Fase 4). Permite al clínico:
- registrar una evaluación completa con un asistente de 6 pasos, guardada en **una transacción
  todo o nada**;
- ver la lista de evaluaciones del paciente y el detalle de cada una;
- agregar condiciones (lista cerrada SNOMED) y medicamentos (lista curada RxNorm + ATC);
- anular un dato o una evaluación completa como *entered-in-error*, con auditoría.

El spike 005 (research R2–R5) confirmó que las escrituras son rápidas en este servidor:
- la transacción de 26 recursos tarda 0,7 s y devuelve cada recurso con su ETag, así que el
  detalle se siembra sin buscar;
- anular tarda 0,15 s (0,43 s una evaluación de 25 recursos);
- un `If-Match` vencido rechaza toda la transacción, así que el conflicto es atómico.

Las búsquedas siguen costando ~1 s por resultado (22 resultados = 16,7 s): la lista de evaluaciones
y los 4 grupos del detalle se leen con `searchByOffset` (D23). Framingham usa un código local,
porque la tabla MINSAL es la adaptación chilena (D26). El total de Lake Louise lo calcula la app
(D25). Sin semáforo (Fase 6).

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24

**Primary Dependencies**: las existentes: Mantine 9 (incluye `Select` con grupos y `SegmentedControl`/`Radio`),
React Router 8 (`useBlocker`, rutas anidadas), TanStack Query, react-hook-form + zod, dayjs,
`@types/fhir`. Sin dependencias nuevas

**Storage**: servidor FHIR del challenge vía proxy (lectura y escritura: transacciones, `POST`,
`PUT` con `If-Match`); `localStorage` solo para el último profesional usado (R11)

**Testing**: Vitest para la lógica pura (rangos, Lake Louise, IMC, completitud) y los builders FHIR
(transacción de evaluación, condición, medicamento, anulación, auditoría y lectura de la respuesta);
UI con `quickstart.md` contra el servidor real; spike `entry-spike.mts` reutilizable

**Target Platform**: SPA en navegadores modernos; Vercel

**Project Type**: aplicación web (misma estructura que las specs 001–003)

**Performance Goals**: guardado ≈ 1 s en el caso normal (≤ 40 s con pausas del servidor, con aviso);
detalle tras guardar < 2 s sin búsqueda (SC-003); condición o medicamento visible < 2 s (SC-008);
cada grupo del detalle < 1 s en el caso normal

**Constraints**: ~1 s por resultado en búsquedas y ~7 % de pausas de 10–24 s (D23); proxy con
timeout de 55 s; edición siempre sobre el original con `If-Match` (constitución II)

**Scale/Scope**: 3 rutas nuevas (asistente con 6 pasos, pestaña, detalle), 3 diálogos, ~12
componentes, 15 códigos nuevos en el catálogo, 3 CodeSystems locales nuevos y 1 código nuevo en
`audit-action`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación | Estado |
|---|---|---|
| I. Challenge First | Hito B, Fase 4; el Hito A está entregado (`v0.1.0-challenge`). FR-034 y SC-009 protegen *Overview* y la lista; `e2e:patients` en el quickstart | ✅ |
| II. FHIR R4 Conformance | Encounter, Observation (perfil Vital Signs: PA como panel, SpO₂ 2708-6 + 59408-5), DiagnosticReport, Condition y MedicationStatement estándar; LOINC, SNOMED, RxNorm + ATC y UCUM; 15 códigos nuevos verificados en tx.fhir.org y en el catálogo (R7); CodeSystems locales con URL canónica, documentados en `docs/fhir-profiles.md` (R8); anulación sobre el original con `If-Match`; con-5 respetado (R5); Framingham sin código engañoso (R1, D26) | ✅ |
| III. Secrets | Sin cambios en el proxy salvo verificar que reenvía `Prefer`; el spike no imprime token ni URL base (usa `lib.ts`) | ✅ |
| IV. Pure, tested functions | Rangos, Lake Louise, IMC y completitud en `src/domain/`; builders y lectura de respuesta en `src/fhir/`, todo con tests table-driven y bordes (mínimo, máximo, justo fuera) | ✅ |
| V. Decision support | Sin semáforo ni vigencia (decisión del responsable). Los rangos son de tipeo, no clínicos | N/A |
| VI. Privacy & Auditability | Solo pacientes de prueba en el quickstart; `AuditEvent` en cada anulación, sin nombre, valores ni texto libre (motivos cerrados); `meta.tag` en todo lo creado | ✅ |
| VII. Performance-resilient UX | Grupos del detalle con estado propio; *Retry* por grupo; guardado con aviso de 40 s; cachés actualizadas con la respuesta del servidor (R13); lecturas por `searchByOffset`. Una excepción acotada al anular el último valor de un signo vital (Complexity Tracking) | ✅ con excepción justificada |
| VIII. Simplicity | Sin dependencias; un solo formulario para el asistente; historial sigue siendo modal; sin borradores en el navegador | ✅ |

**Post-diseño (re-check):** una excepción justificada a VII (ver Complexity Tracking; hallazgo C1 de `/speckit-analyze`). Dos excepciones del plan ya registradas como
decisiones, no violaciones: D25 (total de Lake Louise calculado) y D26 (Framingham local).

## Project Structure

### Documentation (this feature)

```text
specs/005-clinical-data-entry/
├── plan.md · research.md · data-model.md · quickstart.md
├── contracts/
│   ├── fhir-interactions.md   # Escrituras, lecturas, claves de caché y su actualización
│   └── ui-routes.md           # Rutas, componentes nuevos y cambios en pantallas existentes
├── checklists/requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── routes.tsx                  # + /patients/:id/evaluations, …/new/:step, …/:encId
│   └── App.tsx                     # Notifications bottom-right (DS56)
├── components/
│   ├── RecordActionsMenu.tsx       # NUEVO: menú dots "Mark as entered in error"
│   └── MarkEnteredInErrorDialog.tsx # NUEVO: dato / evaluación / conflicto
├── domain/
│   ├── evaluationRanges.ts (+ .test.ts) # NUEVO: checkValue, rangos, parseo con coma (R12)
│   ├── evaluationForm.ts (+ .test.ts)   # NUEVO: schema zod, Lake Louise, completitud, estudio parcial
│   ├── evaluations.ts (+ .test.ts)      # NUEVO: resumen, ítems del detalle, origen (R6)
│   ├── vitals.ts                        # + computeBmi extraído de bmiSummary
│   └── conditions.ts                    # muestra code.text si existe (R7)
├── fhir/
│   ├── codes.ts                    # + 15 códigos; grupos 'study' y 'result'; equivalentes de duplicado
│   ├── profiles.ts                 # + CodeSystems evaluation-type, altitude-scores, entered-in-error-reason; identifier
│   ├── auditEvent.ts               # + acción entered-in-error (dato o evaluación)
│   ├── client.ts                   # transaction({ prefer: 'representation' })
│   ├── evaluationTransaction.ts (+ .test.ts) # NUEVO: formulario → Bundle; respuesta → recursos
│   ├── clinicalItems.ts (+ .test.ts)         # NUEVO: Condition y MedicationStatement
│   ├── enteredInError.ts (+ .test.ts)        # NUEVO: marcar recurso; transacciones de anulación
│   └── evaluationSearch.ts (+ .test.ts)      # NUEVO: parámetros de lista, detalle y reintento
├── features/
│   ├── evaluations/                # NUEVO
│   │   ├── api.ts                  # keys, queries, mutaciones (guardar, anular dato/evaluación)
│   │   ├── EvaluationsTab.tsx · EvaluationDetailPage.tsx
│   │   ├── wizard/                 # EvaluationWizardPage, Stepper, WizardFooter, 6 pasos, DiscardEvaluationDialog
│   │   └── fields/                 # NumberField, BloodPressureField, CalculatedField, ScoreSegment, ResultSegment
│   ├── chart/
│   │   ├── AddConditionDialog.tsx · AddMedicationDialog.tsx   # NUEVOS
│   │   ├── ConditionsSection.tsx · MedicationsSection.tsx · VitalHistoryModal.tsx  # acciones
│   │   └── api.ts                  # mutaciones de condición y medicamento; helpers de caché
│   └── patients/
│       ├── PatientPage.tsx · PatientHeader.tsx  # ChartTabs, New evaluation
│       └── api.ts                  # useDeletePatient también quita ['evaluations', id]
scripts/spikes/entry-spike.mts      # NUEVO (spike 005)
docs/
├── fhir-profiles.md                # + CodeSystems e identificador nuevos
├── PLAN.md                         # D25, D26 (ya agregadas)
└── INFORMATION-ARCHITECTURE.md     # rutas del asistente por paso; sin preview de semáforo
```

**Structure Decision**: se sigue `docs/PLAN.md` §3.2 y lo hecho en la spec 003:
- reglas puras en `src/domain/`;
- builders y parámetros FHIR en `src/fhir/`;
- la UI de evaluaciones en un módulo propio (`src/features/evaluations/`), porque crecerá con la
  Fase 6;
- los diálogos de condición y medicamento junto a sus secciones en `features/chart/`;
- el menú y el diálogo de anulación en `src/components/`, porque los usan la ficha, el historial y
  el detalle.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Constitución VII ("después de una escritura DEBE actualizarse la caché con la respuesta del servidor en lugar de volver a buscar"): al anular el último valor de un signo vital, si el historial de ese concepto no está en caché, se vuelve a pedir ese concepto (`_count=1`, ~0,12 s) | La respuesta de la anulación devuelve el recurso anulado, no el valor anterior; sin esa lectura, *Overview* mostraría "Not recorded" aunque exista una medición anterior (spec, caso borde "anular el último valor") | Mostrar "Not recorded" hasta la próxima visita es un dato clínico incorrecto, y pedir siempre el historial completo cuesta más. Primero se usa el historial en caché (R13); la lectura se acota a un concepto y no oculta datos ya cargados |
