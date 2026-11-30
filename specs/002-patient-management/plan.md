# Implementation Plan: Gestión de pacientes

**Branch**: `002-patient-management` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-patient-management/spec.md`

## Summary

Reemplazar la página de verificación por la gestión de pacientes del Hito A:
- lista paginada con búsqueda, y archivados ocultos;
- alta y edición validadas (zod + react-hook-form) que conservan los datos ajenos (`applyPatientForm`
  + `If-Match`);
- página mínima del paciente;
- archivar, restaurar y eliminar definitivamente.

Archivar, restaurar y eliminar se envían como **transacciones FHIR atómicas que incluyen el
`AuditEvent`**. La eliminación localiza los dependientes buscando cada tipo del compartimento Patient en paralelo
(research R5, revisada: `_revinclude=*` tarda más de 3 minutos con un paciente Synthea), y el
mini-spike 002 confirmó que la transacción con `DELETE` y el `POST AuditEvent` funcionan con el
token del challenge. La lógica vive en funciones puras con tests (`src/domain/`,
`src/fhir/`) y la UI sigue las pantallas de Claude Design.

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24

**Primary Dependencies**: las existentes (Mantine 9, React Router, TanStack Query, `@types/fhir`)
más `react-hook-form`, `zod`, `@hookform/resolvers`, `@mantine/dates` + `dayjs` y
`@mantine/notifications` (justificación en research R9)

**Storage**: servidor FHIR del challenge, vía proxy (spec 001)

**Testing**: Vitest (lógica pura); validación de UI con quickstart.md

**Target Platform**: SPA en navegadores modernos; Vercel

**Project Type**: aplicación web (la misma estructura de la spec 001)

**Performance Goals**: la UI refleja la confirmación del servidor en < 2 s (SC-003) mediante
actualización de caché; las búsquedas no bloquean la pantalla

**Constraints**: búsquedas de 0,1 a 9 s (variable); transacciones atómicas; sin datos personales en
la auditoría; límite de 1.000 dependientes por eliminación (research R5)

**Scale/Scope**: 4 rutas + `/about` mínima, 2 diálogos, ~6 módulos de dominio con tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación | Estado |
|---|---|---|
| I. Challenge First | Spec del Hito A (semana 1 del challenge). Nada del Hito B (la columna Surveillance es fija) | ✅ |
| II. FHIR R4 Conformance | `active` estándar; extensión `patient-archive` y CodeSystem `audit-action` con base canónica y documentados en `docs/fhir-profiles.md`; RUT según CL Core; edición sobre el original con `If-Match` | ✅ |
| III. Secrets | Sin cambios en el proxy; todo pasa por `/api/fhir` | ✅ |
| IV. Pure, tested functions | RUT, esquema, mappers, `applyPatientForm` y builders de transacción y auditoría como funciones puras con tests | ✅ |
| V. Decision support | No aplica (sin reglas clínicas) | N/A |
| VI. Privacy & Auditability | Archivar antes de borrar; nombre exacto + motivo; `AuditEvent` atómico sin nombre ni datos clínicos, excluido del borrado; tag `app` en lo creado | ✅ |
| VII. Performance-resilient UX | Debounce + abort; resultados anteriores visibles; estados por pantalla; caché con actualización local | ✅ |
| VIII. Simplicity | Dependencias justificadas (R9); sin librerías de tests de UI; `_revinclude=*` en vez de 64 búsquedas por tipo; límite explícito en lugar de paginar dependientes | ✅ |

**Post-diseño (re-check):** sin violaciones. Sin entradas en Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/002-patient-management/
├── plan.md · research.md · data-model.md · quickstart.md
├── contracts/
│   ├── ui-routes.md          # Rutas, pantallas, diálogos y estados
│   └── fhir-interactions.md  # Peticiones FHIR por caso de uso
├── checklists/requirements.md
└── tasks.md                  # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── App.tsx               # + Notifications, DatesProvider
│   ├── routes.tsx            # /, /patients, /patients/new, /patients/:id, /patients/:id/edit, /about
│   └── AppShell.tsx          # Header (DS21) + breadcrumb slot
├── domain/
│   ├── rut.ts (+ .test.ts)            # validar / normalizar / formatear
│   ├── patient.ts (+ .test.ts)        # nombre visible, edad, RUT, género, archivo
│   └── patientForm.ts (+ .test.ts)    # esquema zod + formValuesFromPatient
├── fhir/
│   ├── client.ts             # + prevUrl / prevPage (contrato 001 ampliado)
│   ├── profiles.ts           # BASE canónica, URLs de extensión y CodeSystem, RUN system
│   ├── patientWrite.ts (+ .test.ts)   # applyPatientForm, newPatientFromForm
│   ├── auditEvent.ts (+ .test.ts)     # buildAuditEvent
│   ├── patientTransactions.ts (+ .test.ts) # archive / restore / delete bundles, planDeletion
│   └── __fixtures__/synthea-patient.json  # fixture real (sin datos de personas reales)
├── features/patients/
│   ├── api.ts                # hooks TanStack Query (lista, paciente, mutaciones)
│   ├── PatientsPage.tsx · PatientsTable.tsx
│   ├── PatientFormPage.tsx (new + edit) · PatientForm.tsx
│   ├── PatientPage.tsx · PatientHeader.tsx
│   ├── ArchiveDialog.tsx · DeleteDialog.tsx
└── features/about/AboutPage.tsx
docs/fhir-profiles.md          # extensión patient-archive, CodeSystem audit-action, base canónica
```

Se elimina `src/features/verification/`.

**Structure Decision**: lógica de dominio en `src/domain/` (sin FHIR crudo cuando es posible) y
traducción a FHIR en `src/fhir/`; la UI de la funcionalidad en `src/features/patients/`, como define
`docs/PLAN.md` §3.2.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
