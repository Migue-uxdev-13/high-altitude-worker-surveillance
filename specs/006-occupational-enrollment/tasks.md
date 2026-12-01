---

description: "Task list for 006-occupational-enrollment"
---

# Tasks: Datos ocupacionales e inscripción en vigilancia

**Input**: Design documents from `/specs/006-occupational-enrollment/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: se incluyen para toda la lógica pura y los builders FHIR (constitución IV, spec FR-018).
La UI se valida con quickstart.md contra el servidor real. Tests en el mismo `*.test.ts`,
table-driven, con bordes (exactamente 18 años, fecha igual al inicio, 5.500 m exactos).

**Organization**: tareas agrupadas por historia de usuario (US1–US4 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US4
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 Agregar a `src/fhir/codes.ts` (grupo `social-history`) LOINC 11341-5 *History of Occupation* y 74159-5 *Work schedule* ([research.md](./research.md) R7), con tests en `src/fhir/codes.test.ts`, y correr `npm run validate-codes` revisando el código de salida
- [X] T002 [P] Agregar a `src/fhir/profiles.ts` los CodeSystems `exposure-type`, `work-shift`, `company-role` y `altitude-surveillance`, la extensión `{BASE}/StructureDefinition/worksite`, la URL de `odh-Employer-extension` y los identificadores `{BASE}/identifier/company-rut` y `{BASE}/identifier/worksite`, con mapas código → etiqueta en inglés (R7; [data-model.md](./data-model.md) `Organization.type`, `Observation.component`). Documentarlos en `docs/fhir-profiles.md` (convenciones: vigente = periodo sin fin, faena en `focus` y en la extensión, altitud copiada) y actualizar `docs/fhir-modeling-decisions.md` §B (Observation con `focus`; EpisodeOfCare sí existe en el servidor pero se descartó; identificadores del proyecto en lugar de `sii.cl`)
- [X] T003 [P] Agregar *Worksites* a la navegación de `src/app/AppShell.tsx` (Home · Patients · Worksites · About, DS57) y las rutas `/worksites` y `/worksites/:id` en `src/app/routes.tsx` con componentes provisionales en `src/features/occupational/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [ ] T004 [P] Crear `src/domain/occupational.ts` con tests en `src/domain/occupational.test.ts`: `isExtremeAltitude(altitude)` (≥ 5.500, D18); `currentAssignment(observations)` → la abierta de inicio más reciente y `openPeriods` (DS65, R2); `assignmentView(observation, orgs, locations)` según [data-model.md](./data-model.md) §5 (`Observation.effectivePeriod`, `Observation.focus`, `Observation.component`, `Observation.valueCodeableConcept`; faena sin altitud o referencia rota → nombre guardado, "Altitude unknown" y nunca extrema); `surveillanceStatus(...)`; `enrollEligibility(patient, today)` ("Only adults (18 or older) can be enrolled." · "Add the birth date to enroll." · archivado); `validateEnrollment(values, patient, today)` y `validateDateAgainst(start, date, today)` para [data-model.md](./data-model.md) `EnrollmentFormValues.rut`, `EnrollmentFormValues.worksiteId`, `EnrollmentFormValues.employerId`, `EnrollmentFormValues.shift`, `EnrollmentFormValues.exposureType`, `EnrollmentFormValues.jobTitle`, `EnrollmentFormValues.startDate`, `EnrollmentFormValues.changeDate`, `EnrollmentFormValues.endDate` (bordes: 18 años exactos a la fecha, fecha = inicio, hoy, mañana)
- [X] T005 [P] Crear `src/fhir/occupationalSearch.ts` con los parámetros de [contracts/fhir-interactions.md](./contracts/fhir-interactions.md) §Lecturas (vigente del paciente con `date=gt{hoy}` y `_count=2`, historial, faenas, empresas, conteo y lista por faena con `focus`, resumen de Home, paciente por RUT) y `localToday()`; tests en `src/fhir/occupationalSearch.test.ts`
- [X] T006 Crear `src/fhir/seedWorksites.ts` con las 4 empresas y 4 faenas de R4 y `buildSeedTransaction()` según [data-model.md](./data-model.md) `Organization.identifier`, `Organization.type`, `Location.identifier`, `Location.position`, `Location.managingOrganization` (con `ifNoneExist`, etiqueta `seed`), con tests en `src/fhir/seedWorksites.test.ts`; crear `scripts/seed-worksites.mts` (usa `scripts/spikes/lib.ts`, no imprime token ni URL; resume creados/existentes) y el script `seed:worksites` en `package.json` y `CLAUDE.md`. Correr el seed dos veces y comprobar que no duplica (SC-007) (depende de T002)
- [X] T007 Crear `src/features/occupational/api.ts` con `occupationalKeys` y las queries `useSurveillance(patientId)`, `useAssignmentHistory(patientId)`, `useOrganizations()`, `useWorksites()`, `useWorksite(id)`, `useOrganization(id)` con `searchByOffset`/lecturas por id y duplicación a los 2 s (R5); en `useDeletePatient` (`src/features/patients/api.ts`) quitar también las claves de vigilancia del paciente (depende de T005)

**Checkpoint**: seed cargado en el servidor; tests en verde.

---

## Phase 3: User Story 1 - Inscribir a un trabajador en vigilancia (Priority: P1) 🎯 MVP

**Goal**: inscripción con RUT si falta, aviso SEREMI y estado visible en el encabezado y en *Overview*.

**Independent Test**: quickstart §1–§3.

- [ ] T008 [P] [US1] Crear `src/fhir/assignmentTransactions.ts` con `buildAssignment(values, ctx)` según [data-model.md](./data-model.md) §3 (`Observation.category`, `Observation.code`, `Observation.focus`, `Observation.effectivePeriod`, `Observation.valueCodeableConcept`, `Observation.extension`, `Observation.component`) y `buildEnrollTransaction({ values, patient, etag, worksite, employer, now })` (`PUT Patient` con `ifMatch` solo si se agrega el RUT, conservando todo lo demás; `POST Observation`), y `readAssignmentResponse(bundle)`; tests en `src/fhir/assignmentTransactions.test.ts` (altitud copiada, extensiones y `focus`, sin `end`, Patient intacto salvo el RUT)
- [ ] T009 [P] [US1] Crear `src/features/occupational/SurveillanceBadge.tsx` (DS58) y usarlo en `src/features/patients/PatientHeader.tsx` en lugar de `NotEnrolledBadge`; agregar al encabezado el botón *Enroll in surveillance* (`default`, deshabilitado con tooltip del motivo, DS60) cuando el paciente está activo y no inscrito
- [ ] T010 [P] [US1] Crear `src/features/occupational/WorksiteSelect.tsx` (opciones con altitud y mandante, extrema marcada; `WorksiteSelect.dc.html`)
- [ ] T011 [US1] Agregar `useEnroll(patientId)` a `src/features/occupational/api.ts`: si hay RUT nuevo, busca el paciente por RUT y falla con "This RUT belongs to another patient" (con id para *Open chart*); envía la transacción con `prefer: 'representation'`; actualiza `['surveillance', pid]`, el historial, `patientKeys.detail(pid)` si cambió el RUT, el conteo de la faena y el resumen de Home con la respuesta (R6); 409 → conflicto (depende de T007, T008)
- [ ] T012 [US1] Crear `src/features/occupational/EnrollDialog.tsx` según `EnrollDialog*.dc.html` (DS62): subtítulo con nombre y nacimiento; RUT (si falta) con validación; faena; empleador (lista única alfabética con "· Principal / · Contractor"); turno y exposición en radios; cargo con contador; inicio (hoy por defecto); alerta SEREMI (DS61); errores de RUT de otro paciente y de edad; conflicto con *Reload* conservando lo ingresado; toast "Enrolled in surveillance" (depende de T004, T010, T011)
- [ ] T013 [US1] Crear `src/features/occupational/ExposureSection.tsx` (DS59–DS61, DS65, `ChartNotEnrolled`, `ChartEnrolled`, `ChartEnrolledExtreme`, `ExposureSectionStates`): no inscrito con *Enroll* (o motivo y *Edit patient*), vigente en lista de 4 columnas, historial en tabla (*Current* / *Ended* / *Open period* con "Correct the older one at the source"), alerta SEREMI, "Altitude unknown" cuando falta la altitud, estados de `SectionCard`, solo lectura si está archivado; insertarla en `src/features/patients/OverviewTab.tsx` antes de `ClinicalSummary` (depende de T009, T012)

**Checkpoint**: quickstart §1–§3 pasan contra el servidor.

---

## Phase 4: User Story 2 - Ver en la lista quién está inscrito y dónde (Priority: P2)

**Goal**: columna *Surveillance* con faena y altitud, cargando por su cuenta.

**Independent Test**: quickstart §4.

- [ ] T014 [US2] En `src/features/patients/PatientsTable.tsx`, reemplazar `NotEnrolledBadge` por una celda que usa `useSurveillance(patient.id)` (misma clave que el encabezado): skeleton por celda, `SurveillanceBadge` o "Not enrolled"; si alguna consulta falla, una alerta `unfit` sobre la tabla con *Retry* y "Unavailable" en las celdas (DS63) en `src/features/patients/PatientsPage.tsx`; las filas no esperan a la columna (SC-005) (depende de T007, T009)

**Checkpoint**: quickstart §4 pasa; `e2e:patients` 11/11.

---

## Phase 5: User Story 3 - Cambiar de faena y terminar la exposición (Priority: P3)

**Goal**: historial con periodos contiguos y vuelta a *Not enrolled*.

**Independent Test**: quickstart §5.

- [ ] T015 [P] [US3] Agregar a `src/fhir/assignmentTransactions.ts` `closeAssignment(observation, date)` (conserva todo salvo `effectivePeriod.end`), `buildChangeTransaction(...)` (`PUT` vigente con `ifMatch` + `POST` nueva con `start` = fecha) y `buildEndTransaction(...)` (`PUT` vigente con `ifMatch`), con tests (periodos contiguos, cambio el mismo día del inicio → periodo de duración cero válido, sin ETag → error, otros elementos intactos)
- [ ] T016 [US3] Agregar `useChangeWorksite(patientId)` y `useEndExposure(patientId)` a `src/features/occupational/api.ts` con la actualización de cachés de R6 (conteos −1/+1) y conflicto en 409 (depende de T011, T015)
- [ ] T017 [US3] Crear `src/features/occupational/ChangeWorksiteDialog.tsx` y `EndExposureDialog.tsx` según `ChangeWorksiteDialog*.dc.html` y `EndExposureDialog.dc.html` (resumen de la vigente, validación de fecha, `danger-outline` en término, toasts "Worksite changed" / "Exposure ended") y conectarlos a las acciones de `ExposureSection` (depende de T013, T016)

**Checkpoint**: quickstart §5 pasa (SC-004).

---

## Phase 6: User Story 4 - Consultar las faenas y sus inscritos (Priority: P4)

**Goal**: *Worksites*, su detalle y la tarjeta de la Home.

**Independent Test**: quickstart §6–§7.

- [ ] T018 [P] [US4] Crear `src/features/occupational/WorksitesPage.tsx` (DS64, `Worksites*.dc.html`): tabla de solo lectura con faena, altitud, mandante y conteo de inscritos por fila con su propio estado ("Enrolled counts load separately."), badge extremo con "Verify SEREMI authorization", vacío "No worksites loaded yet." y conectarla a `/worksites` (depende de T007)
- [ ] T019 [P] [US4] Crear `src/features/occupational/WorksiteDetailPage.tsx` (`WorksiteDetail*.dc.html`): breadcrumb, datos con coordenadas en texto, conteo y tabla de inscritos (nombre leído por id, RUT, empleador, turno, desde) con enlace a la ficha y vacío; conectarla a `/worksites/:id` (depende de T007)
- [ ] T020 [US4] Agregar la tarjeta *Worksites* (ícono `mountain`, número de faenas e inscritos con estado propio) a `src/features/home/HomePage.tsx` (DS57) (depende de T007)

**Checkpoint**: quickstart §6–§7 pasan (SC-006).

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T021 [P] Hacer que `framinghamSuggestion` en `src/domain/evaluationForm.ts` nombre el paso de cada dato faltante ("total cholesterol and HDL (Laboratory step), blood pressure (Vital signs step)", R8) y ajustar el texto en `src/features/evaluations/wizard/steps.tsx`; tests en `src/domain/evaluationForm.test.ts`
- [ ] T022 [P] Revisar textos contra los artboards de la Fase 5, teclado y nombres accesibles de diálogos, radios y tablas (FR-020) en `src/features/occupational/` y `src/features/patients/`
- [ ] T023 [P] Actualizar documentación: `docs/INFORMATION-ARCHITECTURE.md` §5.6 (sin pestaña Surveillance; sección en *Overview*; *End exposure*), `docs/PLAN.md` Fase 5 (casillas de aceptación), `docs/design/screens/README.md` (observaciones de la Fase 5 resueltas), `docs/HANDOFF.md` (estado de la 006 y comportamientos del spike 006)
- [ ] T024 Correr `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes` y `npm run build`, revisando el código de salida de cada uno por separado; todo en verde
- [ ] T025 Validar el quickstart contra el servidor real en localhost (§1–§10) con un paciente de prueba ficticio y `npm run e2e:patients` (11/11); registrar los resultados por criterio de éxito (SC-001 a SC-007) en `specs/006-occupational-enrollment/checklists/verification.md`
- [ ] T026 Push y PR con la descripción completa; avisar explícitamente cuando el PR esté completo para el merge (`docs/HANDOFF.md` §4)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001 ∥ T002 ∥ T003.
- **Foundational (Phase 2)**: T004 ∥ T005; T006 tras T002; T007 tras T005. Bloquea las historias.
- **US1 (Phase 3)**: tras la Fase 2.
- **US2 (Phase 4)**: tras T007 y T009.
- **US3 (Phase 5)**: tras US1 (sección y mutación de inscripción).
- **US4 (Phase 6)**: tras la Fase 2 (independiente de US1–US3; los conteos se ven con inscritos).
- **Polish (Phase 7)**: al final (T021 puede ir en cualquier momento).

### Within Each User Story

- Dominio y builders con tests → mutaciones/queries → componentes → conexión en pantallas.

### Parallel Opportunities

- T001 ∥ T002 ∥ T003; T004 ∥ T005.
- US1: T008 ∥ T009 ∥ T010.
- US4 (T018 ∥ T019) en paralelo con US1–US3 tras la Fase 2.
- T015 ∥ T012.

---

## Parallel Example: lógica pura (esquema híbrido)

```bash
# Subagentes Sonnet en worktrees, con firmas exactas y el commit base indicado:
Task: "T004 src/domain/occupational.ts + tests (data-model §4–§5, research R2)"
Task: "T005 src/fhir/occupationalSearch.ts + tests (contracts/fhir-interactions.md §Lecturas)"
# Opus en paralelo: T006 seed y T008 transacción de inscripción; revisión de ambos.
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Fases 1 y 2 (seed cargado).
2. US1 → inscribir y ver el estado en la ficha.

### Incremental Delivery

1. Setup + Foundational → seed y navegación.
2. US1 → inscripción (MVP).
3. US2 → columna de la lista (criterio del plan).
4. US3 → cambio y término.
5. US4 → *Worksites* y Home (puede ir en paralelo con US2–US3).
6. Polish → PR de la Fase 5.

---

## Notes

- [P] = archivos distintos, sin dependencias pendientes.
- Commits en inglés con prefijo y atribución; un commit por tarea o grupo lógico.
- Revisar el código de salida de cada comando por separado (no encadenar con `| tail` ni asumir que
  `&&` cubre el chequeo); dos commits de plan entraron con errores de tipos por esto.
- Validar contra el servidor real antes de pedir el merge.
