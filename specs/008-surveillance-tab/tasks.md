---

description: "Task list for 008-surveillance-tab"
---

# Tasks: Pestaña Surveillance: semáforo, exámenes y decisión de aptitud

**Input**: Design documents from `/specs/008-surveillance-tab/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: obligatorios para la lógica pura y los builders FHIR (constitución IV), table-driven con
bordes y `today` fijo. La UI se valida con [quickstart.md](./quickstart.md) en el navegador contra
el servidor real.

**Organization**: tareas agrupadas por historia de usuario (US1–US5 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US5
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 Agregar a `src/fhir/profiles.ts` `FITNESS_DECISION_SYSTEM` (`fit`, `fit-with-restrictions`, `temporarily-unfit`, `permanently-unfit` con etiquetas en inglés), `FITNESS_RESTRICTION_SYSTEM` (`no-extreme-altitude` "No work above 5,500 m", `no-night-shifts` "No night shifts", `follow-up-3-months` "Requires follow-up in 3 months", `other` "Other"), `LIGHT_AT_DECISION_EXT` y los códigos `fitness` y `fitness-decision` en `ALTITUDE_SURVEILLANCE_CODES` ([research.md](./research.md) R1); documentarlos en `docs/fhir-profiles.md` (sección "Decisión de aptitud") y actualizar `docs/fhir-modeling-decisions.md` (resultado de aptitud con códigos en inglés y base canónica del proyecto)
- [X] T002 [P] Agregar la pestaña *Surveillance* a `src/features/patients/ChartTabs.tsx` (*Overview · Surveillance · Evaluations*, DS66) y la ruta `surveillance` en `src/app/routes.tsx` con un componente provisional en `src/features/surveillance/SurveillanceTab.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [X] T003 [P] Extender `src/fhir/fitnessSearch.ts` con `ecgParams` y `psqiParams` (lecturas 19–20 de [contracts/fhir-interactions.md](./contracts/fhir-interactions.md)) y sus tests en `src/fhir/fitnessSearch.test.ts`
- [X] T004 [P] Agregar `concept` (el `CodeableConcept` del medicamento) a `MedicationItem` en `src/domain/medications.ts` (`fromRequest`, `fromStatement`) con tests, y en `src/fhir/fitnessSnapshot.ts` una entrada alternativa que acepte ítems de medicamentos (research R2) y el `encounter` de cada valor medido y estudio (de `Observation.encounter` / `DiagnosticReport.encounter`), que `src/domain/fitness/rules.ts` pasa a `ReasonValue.encounter` para *Open evaluation* (FR-003) con tests en `src/fhir/fitnessSnapshot.test.ts`
- [X] T005 Crear `src/features/surveillance/api.ts` con `surveillanceKeys` y `useFitness(patientId, { enabled })`: `useQueries` que reutiliza `chartKeys.vitalsLatest` (datos crudos), `chartKeys.conditions`, `chartKeys.medications`, `evaluationKeys.list` y `occupationalKeys.current`, y agrega las lecturas nuevas de un resultado (`['chart', pid, 'latest', key]`: hemoglobina, creatinina, HbA1c, TG, Framingham, test de esfuerzo, Rx de tórax, ECG, PSQI); devuelve `{ status: 'loading' | 'error' | 'ready', result?, snapshot?, extra (ECG, PSQI), retry, computedAt }` y calcula `evaluateFitness(toSnapshot(...), localToday())` solo con todo listo (FR-004, research R2) (depende de T003, T004)

**Checkpoint**: datos del semáforo disponibles en el navegador.

---

## Phase 3: User Story 1 - Ver el semáforo con sus razones (Priority: P1) 🎯 MVP

**Goal**: pestaña *Surveillance* con semáforo, razones, notas, mensaje y disclaimer (FR-001 a FR-007).

**Independent Test**: [quickstart.md](./quickstart.md) §2 con Rodrigo Muñoz (rojo por hemoglobina).

- [X] T006 [P] [US1] Crear `src/features/surveillance/labels.ts`: etiqueta e ícono por color ("No contraindications found", "Requires medical review", "Contraindication found"), clasificación ("Transitory", "Absolute", "Requires specialist assessment"), fuente ("Recorded in this app" / "Sample data") y "Needed for" por dato faltante (research R9)
- [X] T007 [US1] Crear `src/features/surveillance/FitnessPanel.tsx`: semáforo completo (DS68: ícono 24 px, etiqueta, "Computed <fecha, hora> from the latest data · not stored · <n> reasons", "Evaluated on recorded conditions", razones en `details` con la primera abierta y la lista *Value / Date / Source / Classification*, *Open evaluation* cuando el `ref` pertenece a una evaluación de la app, texto verde de DS68, notas SEREMI como alerta `review` debajo, pie con el disclaimer), estados calculando y error neutros con *Retry* (DS69), y `CompactFitnessLight` (DS70) (depende de T005, T006)
- [X] T008 [US1] Implementar `src/features/surveillance/SurveillanceTab.tsx`: disposición DS67 (semáforo a la izquierda, espacio de la decisión a la derecha; debajo *Current exposure* compacta con *Change worksite* `subtle` para activos, reutilizando `ChangeWorksiteDialog`, y el espacio de *Exams*), estado no inscrito (DS74: "Surveillance applies to enrolled patients." + `EnrollAction` o su motivo, sin calcular el semáforo, FR-006) y archivado de solo lectura; cada sección con su propio estado (SC-005) (depende de T007)
- [X] T009 [US1] Punto de color en la pestaña *Surveillance* de `src/features/patients/ChartTabs.tsx` (DS66, etiqueta oculta "Fitness light: <color>"), solo para inscritos, con `useFitness` (depende de T005)

**Checkpoint**: el semáforo se ve en la ficha.

---

## Phase 4: User Story 2 - Registrar la decisión de aptitud (Priority: P1)

**Goal**: registrar, mostrar y anular la decisión (FR-008 a FR-012).

**Independent Test**: [quickstart.md](./quickstart.md) §3.

- [X] T010 [P] [US2] Crear `src/domain/fitnessDecision.ts` con tests en `src/domain/fitnessDecision.test.ts`: tipos `DecisionOutcome`, `Restriction`, [data-model.md](./data-model.md) `DecisionFormValues.outcome`, `DecisionFormValues.restrictions`, `DecisionFormValues.date`, `DecisionFormValues.notes`, `DecisionFormValues.recordedBy`; `validateDecision(values, today)` (R5: fecha no futura, ≥ 1 restricción, notas con *Other* y no aptitudes, ≤ 500, *Recorded by* ≤ 100); `decisionValidUntil(outcome, validity)` (R3); `differsFromLight(outcome, color)` (R4); `decisionView(report, { today, lastExamDate })` con `DecisionView.validity`, `DecisionView.systemNotes` y tono (DS71)
- [X] T011 [P] [US2] Crear `src/fhir/fitnessDecision.ts` con tests en `src/fhir/fitnessDecision.test.ts`: `buildDecision({ patientId, values, validUntil, lightColor, encounterId })` según [data-model.md](./data-model.md) `DiagnosticReport.conclusionCode`, `DiagnosticReport.effectivePeriod`, `DiagnosticReport.conclusion`, `DiagnosticReport.performer`, `DiagnosticReport.encounter`, `DiagnosticReport.extension` (etiqueta `app`), `decisionsParams(pid)` (lectura 21) y `readDecision(report)` → resultado, restricciones, notas, vigencia, color al decidir; ignora registros sin la etiqueta del proyecto (Edge Cases) (depende de T001)
- [X] T012 [US2] En `src/features/surveillance/api.ts`: `useDecisions(pid)`, `useRecordDecision(pid)` (POST con `return=representation`, antepone a la caché, R6) y `useAnnulDecision(pid)` reutilizando `buildAnnulTransaction` de la spec 005 (412 → mensaje de conflicto); toast "Fitness decision recorded" (depende de T011)
- [X] T013 [US2] Crear `src/features/surveillance/DecisionCard.tsx` (DS71: overline "Physician decision" + menú *Mark as entered in error* con el diálogo de anulación de la spec 005, marcador y etiqueta, vigencia, "Decided on", restricciones como badges, notas, notas del sistema, "Recorded by", *Previous decisions (n)* colapsable, estado sin decisión con *Record fitness decision*, archivado sin menú ni botón) y ubicarlo en `SurveillanceTab.tsx` (depende de T010, T012)
- [X] T014 [US2] Crear `src/features/surveillance/RecordDecisionDialog.tsx` (DS73: subtítulo paciente · faena · altitud, `CompactFitnessLight` de referencia, radios en columna, casillas al elegir *Fit with restrictions*, *Date* (hoy, no futura), *Recorded by* prellenado con `haws:last-professional:v1` y guardado al confirmar, *Notes* con contador, alertas "No valid occupational exam" y "This decision differs from the fitness light", línea "Valid until <fecha> (occupational exam)"); *Record fitness decision* como acción principal del encabezado dentro de *Surveillance* (*New evaluation* pasa a `default`, DS66) (depende de T010, T012, T013)

**Checkpoint**: flujo completo de decisión.

---

## Phase 5: User Story 3 - Tabla de exámenes con vigencia (Priority: P2)

**Goal**: tabla de 6 filas (FR-013, FR-014).

**Independent Test**: [quickstart.md](./quickstart.md) §4.

- [X] T015 [P] [US3] Crear `src/domain/examRows.ts` con tests en `src/domain/examRows.test.ts`: `examRows(snapshot, extra, validity, today)` según [data-model.md](./data-model.md) §2 (`exam`, `sub`, `date`, `value`, `validUntil`, `status`) y R7: los 6 tipos, "Not recorded", Rx > 5 años, test de esfuerzo *Required* en faena extrema sin uno normal ≤ 1 año, PSQI "n / 21"
- [X] T016 [US3] Crear `src/features/surveillance/ExamsTable.tsx` (DS72: columnas, subtítulos, badges de estado, "—" con `aria-label` "Not applicable", nota del encabezado) y ubicarla en `SurveillanceTab.tsx` (depende de T015, T008)

---

## Phase 6: User Story 4 - Semáforo compacto en Overview (Priority: P3)

- [X] T017 [US4] Mostrar `CompactFitnessLight` en `src/features/patients/OverviewTab.tsx` solo para inscritos, antes de *Occupational exposure*, con *View surveillance* (FR-015, DS70) (depende de T007)

---

## Phase 7: User Story 5 - Trabajadores de prueba (Priority: P3)

- [X] T018 [P] [US5] Crear `src/fhir/seedSurveillance.ts` con tests en `src/fhir/seedSurveillance.test.ts`: los 3 trabajadores de R8 (nombres de los diseños, RUT ficticios válidos, faena, fechas relativas a un día base), sus evaluaciones como `EvaluationFormValues` con `uuid` fijo y la asignación, construidos con `buildEvaluationTransaction` y `buildAssignment` y con la etiqueta cambiada a `seed`; tests: RUT válidos, etiquetas, Hb 17,2 → 18,0 → 18,9 de Rodrigo, Lake Louise total 7 a las 24 h de Valentina, y que `evaluateFitness` del resumen esperado da verde / rojo / verde con nota SEREMI
- [X] T019 [US5] Crear `scripts/seed-surveillance.mts` (idempotente: `ifNoneExist` por RUT, asignación si no hay vigente, evaluación si no existe su `identifier`; imprime solo nombres y "created / already existed") y el script `seed:surveillance` en `package.json` y `CLAUDE.md`; correrlo dos veces revisando el código de salida (SC-006) (depende de T018)

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T020 [P] Revisión de textos y accesibilidad: inglés sin género, etiquetas de los `details`, foco del diálogo, punto de color con texto oculto, ancho 375 px
- [ ] T021 [P] Documentación: `docs/INFORMATION-ARCHITECTURE.md` (§5.8 implementado), `docs/design/screens/README.md` (Fase 7 implementada), `docs/PLAN.md` (Fase 7: aceptación del semáforo de policitemia), `docs/HANDOFF.md`
- [ ] T022 Comprobaciones con códigos de salida por separado: `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes`, `npm run build` + `node scripts/check-secrets.mjs dist`, `npm run e2e:patients`
- [ ] T023 Validar [quickstart.md](./quickstart.md) §1–§4 en el navegador contra el servidor y registrar `specs/008-surveillance-tab/checklists/verification.md` por criterio de éxito (SC-001 a SC-006)
- [ ] T024 Push y PR a `main`; esperar la CI y avisar al responsable que el PR está completo para el merge

---

## Dependencies & Execution Order

- **Setup (T001–T002)** → **Foundational (T003–T005)** → historias.
- **US1 (T006–T009)** primero (MVP). **US2 (T010–T014)**: T010 y T011 en paralelo con US1; T013–T014
  necesitan la pestaña (T008). **US3 (T015–T016)**: T015 en paralelo; T016 tras T008.
- **US4 (T017)** tras T007. **US5 (T018–T019)** independiente de la UI; conviene antes de T023.
- **Polish (T020–T024)** al final.

### Parallel Opportunities

- T001 ∥ T002; T003 ∥ T004; T006 ∥ T010 ∥ T011 ∥ T015 ∥ T018.

## Implementation Strategy

1. **MVP:** Setup + Foundational + US1 (semáforo visible en la ficha).
2. US2 (decisión), US3 (exámenes), US4 (compacto).
3. US5 (seed) y validación en el navegador con los 3 trabajadores.
4. Polish y PR. Commits por fase; códigos de salida revisados por separado.
