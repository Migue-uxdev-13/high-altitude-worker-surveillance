---

description: "Task list for 005-clinical-data-entry"
---

# Tasks: Registro de datos clínicos

**Input**: Design documents from `/specs/005-clinical-data-entry/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: se incluyen para toda la lógica pura y los builders FHIR (constitución IV, spec FR-033).
La UI se valida con quickstart.md contra el servidor real. Los tests se escriben antes o junto con
la función que prueban, en el mismo `*.test.ts`, table-driven y con los bordes de cada rango.

**Organization**: tareas agrupadas por historia de usuario (US1–US4 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US4
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 Agregar a `src/fhir/codes.ts` los 15 códigos de [research.md](./research.md) R7 (5 condiciones, 5 medicamentos RxNorm + ATC, 3 estudios LOINC, 2 resultados SNOMED), con los grupos nuevos `study` y `result` en `CODE_GROUPS`, y los equivalentes de duplicado de las condiciones de la lista (hipertensión, diabetes, apnea; R7 §Duplicados) sin cambiar cómo busca la ficha. Exportar la lista ordenada de las 12 condiciones de la UI (clave del catálogo + etiqueta, p. ej. `polycythemia` → "Polycythemia") y la lista de medicamentos agrupada por clase (Antihypertensives, Lipid-lowering, Antidiabetics, Acetazolamide, Other = fármacos de Synthea del catálogo). Ajustar `scripts/validate-codes.ts` si filtra por grupo y correr `npm run validate-codes` (0 `invalid`). Tests en `src/fhir/codes.test.ts`
- [X] T002 [P] Agregar a `src/fhir/profiles.ts` los CodeSystems `evaluation-type`, `altitude-scores` y `entered-in-error-reason`, el identificador `{BASE}/identifier/evaluation` y el código `entered-in-error` de `audit-action` ([research.md](./research.md) R8), con mapas código → etiqueta en inglés (tipos de evaluación como en spec FR-002; motivos *Wrong patient*, *Wrong value*, *Duplicate*, *Other*). Documentarlos en `docs/fhir-profiles.md` con su tabla de códigos y la nota de que reemplazan los nombres en español de `docs/fhir-modeling-decisions.md`, y las convenciones no estrictas de la spec (constitución II): `Observation.derivedFrom` presente = IMC calculado (R9), Lake Louise como total con componentes por síntoma (R10), Framingham local (D26) y la eliminación de `clinicalStatus` al anular una `Condition` (con-5, R5)
- [X] T003 [P] Agregar a `fhirClient.transaction` (`src/fhir/client.ts`) la opción `prefer?: 'representation'`, que envía `Prefer: return=representation`, con test en `src/fhir/client.test.ts`; verificar en `server/fhirProxy.ts` que el proxy reenvía `Prefer` (y agregarlo a la lista de headers permitidos si no), con test en `server/fhirProxy.test.ts` (research R2)
- [X] T004 [P] Mover `Notifications` a `position="bottom-right"` en `src/app/App.tsx` (DS56, research R14)

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [X] T005 [P] Extraer de `bmiSummary` una función pura `computeBmi(weightKg, heightCm)` (peso / talla², un decimal; `undefined` si falta un dato o no es positivo) en `src/domain/vitals.ts`, usarla en `bmiSummary` sin cambiar su comportamiento y agregar casos a `src/domain/vitals.test.ts` (research R9)
- [X] T006 [P] Crear `src/fhir/evaluationSearch.ts` con los parámetros de [contracts/fhir-interactions.md](./contracts/fhir-interactions.md) §Lecturas: `evaluationListFilter(patientId)` (sistema de `evaluation-type`, `status:not=entered-in-error`, orden `-date`, tope 50), `evaluationGroupFilter(encId, group)` para `vital-signs` · `laboratory` · `survey` · `studies` (estados `final,amended,corrected`) y `evaluationByIdentifier(uuid)` (R3). Tests en `src/fhir/evaluationSearch.test.ts`
- [X] T007 Convertir la página del paciente en un layout con pestañas: `ChartTabs` (*Overview* · *Evaluations*, enlaces con `aria-current`, DS42) en `src/features/patients/ChartTabs.tsx`; `PatientPage.tsx` renderiza el encabezado y un `<Outlet />`; *Overview* es la ruta índice con `ClinicalSummary`. Agregar en `src/app/routes.tsx` las rutas de [contracts/ui-routes.md](./contracts/ui-routes.md) §Rutas (`evaluations`, `evaluations/new` → `new/type`, `evaluations/new/:step`, `evaluations/:encId`) con componentes provisionales. Sin cambios visibles en *Overview* (FR-034)
- [X] T008 Crear `src/features/evaluations/api.ts` con `evaluationKeys` (`list(patientId)`, `detail(encId)`, `group(encId, group)`) según el contrato y, en `useDeletePatient` (`src/features/patients/api.ts`), quitar también `evaluationKeys.list(id)` de la caché (depende de T007)

**Checkpoint**: la ficha muestra las pestañas *Overview* · *Evaluations*; tests y `e2e:patients` en verde.

---

## Phase 3: User Story 1 - Registrar una evaluación completa en un solo guardado (Priority: P1) 🎯 MVP

**Goal**: asistente de 6 pasos con validación en dos niveles, revisión y guardado todo o nada.

**Independent Test**: evaluación periódica con PA, FC, SpO₂, peso, talla (IMC 26.1), Hb, Lake Louise y ECG → *Save evaluation* → "Evaluation saved" y *Overview* con esos valores (quickstart §1–§4).

- [X] T009 [P] [US1] Crear `src/domain/evaluationRanges.ts` con la tabla de rangos plausibles de spec FR-008, los límites absolutos de [data-model.md](./data-model.md) §1 (validación por campo) y `checkValue(field, raw)` → `{ level: 'ok' | 'unusual' | 'invalid', value?, message? }` con los textos de DS46 ("Unusual value (plausible range min–max unit).", "Not a valid value. Must be …"), aceptando coma decimal (R12). Tests table-driven en `src/domain/evaluationRanges.test.ts`: por campo mínimo, máximo, justo fuera, ≤ 0, porcentaje > 100, escala no entera, `17,2` = `17.2`, texto no numérico
- [X] T010 [US1] Crear `src/domain/evaluationForm.ts` con el schema zod de [data-model.md](./data-model.md) `EvaluationFormValues.type`, `EvaluationFormValues.dateTime`, `EvaluationFormValues.professional`, `EvaluationFormValues.systolic`, `EvaluationFormValues.diastolic`, `EvaluationFormValues.heartRate`, `EvaluationFormValues.temperature`, `EvaluationFormValues.respiratoryRate`, `EvaluationFormValues.spo2`, `EvaluationFormValues.weight`, `EvaluationFormValues.height`, `EvaluationFormValues.bmi`, `EvaluationFormValues.bmiOverridden`, `EvaluationFormValues.sampleDate`, `EvaluationFormValues.hemoglobin`, `EvaluationFormValues.hematocrit`, `EvaluationFormValues.glucose`, `EvaluationFormValues.creatinine`, `EvaluationFormValues.hba1c`, `EvaluationFormValues.totalCholesterol`, `EvaluationFormValues.hdl`, `EvaluationFormValues.ldl`, `EvaluationFormValues.triglycerides`, `EvaluationFormValues.lls`, `EvaluationFormValues.psqi`, `EvaluationFormValues.framingham`, `EvaluationFormValues.ecg`, `EvaluationFormValues.chestXray`, `EvaluationFormValues.stressTest` y `EvaluationFormValues.confirmed` (usa `checkValue`), más: `defaultEvaluationValues(now, lastProfessional)` (genera `EvaluationFormValues.uuid`), `lakeLouiseTotal(lls)` (D25), `hasAnyData(values)`, `stepStatus(values, errors)` → estado y texto por paso para el `Stepper` (DS44: "7 values", "No data", "1 issue") y `blockedReason(values, errors)`. Tests en `src/domain/evaluationForm.test.ts` (PA incompleta o invertida, Lake Louise parcial, estudio parcial, evaluación vacía, valor inusual sin confirmar, fecha futura) (depende de T009)
- [X] T011 [P] [US1] Crear `src/fhir/evaluationTransaction.ts`: `buildEvaluationTransaction({ values, patientId, now })` → Bundle `transaction` según [data-model.md](./data-model.md) §2 (`Encounter.identifier`, `Encounter.type`, `Encounter.participant`, `Encounter.period`), §3 (`Observation.code`, `Observation.category`, `Observation.valueQuantity`, `Observation.component` para la PA y Lake Louise, `Observation.derivedFrom` solo si el IMC es calculado, `Observation.effectiveDateTime` = `sampleDate` en laboratorio, `Observation.method` en Lake Louise, SpO₂ con dos codings, `framingham-cl`) y §4 (`DiagnosticReport.category` `EC`/`RAD`, `DiagnosticReport.conclusionCode` según resultado, omitido en *Not specified*), todo con `meta.tag` y referencias `urn:uuid`; y `readEvaluationResponse(bundle)` → `{ encounter, groups: { 'vital-signs', laboratory, survey, studies } }` con ETag por recurso. Tests en `src/fhir/evaluationTransaction.test.ts` (evaluación completa = 26 entradas, campos vacíos omitidos, IMC sobrescrito sin `derivedFrom`, *Not specified* sin `conclusionCode`, unidades UCUM del catálogo)
- [ ] T012 [P] [US1] Crear los campos en `src/features/evaluations/fields/`: `NumberField` (sufijo de unidad, estados normal · error · unusual con *Confirm unusual value* · confirmed, tamaños `md`/`lg`, `aria-describedby`), `BloodPressureField`, `CalculatedField` (IMC "calculated" / "entered manually", *Override*, *Recalculate*, DS48), `ScoreSegment` (0–3 con descripción del nivel, DS49) y `ResultSegment` (DS50), según `docs/design/screens/source/{NumberField,BPField,CalcField,ScoreSegment,ResultSegment}.dc.html` y `haws-p4.css`
- [ ] T013 [P] [US1] Crear en `src/features/evaluations/wizard/` el `Stepper` (6 pasos como enlaces, 5 estados, "Step N of 6" bajo 768 px; DS44), el `WizardFooter` (*Cancel* · *Back* · *Next* / *Save evaluation*, "Saving…" con la nota de 40 s, bloqueado con motivo; DS45; mientras guarda el botón queda deshabilitado, así que un doble clic envía un solo guardado) y `DiscardEvaluationDialog` (*Keep editing* / *Discard evaluation*, cuenta los pasos con datos)
- [ ] T014 [US1] Crear `src/features/evaluations/wizard/EvaluationWizardPage.tsx`: breadcrumb `Patients / <nombre> / New evaluation`, línea de ayuda, un solo `useForm` con el schema de T010 y `defaultEvaluationValues`, `Outlet` para los pasos, `useBlocker` → `DiscardEvaluationDialog` cuando hay datos sin guardar, profesional prellenado desde `localStorage` `haws:last-professional:v1` (R11) y redirección a la ficha con aviso si el paciente está archivado o no existe (depende de T010, T013)
- [ ] T015 [US1] Crear los pasos `TypeStep`, `VitalsStep`, `LabStep`, `ScoresStep` y `StudiesStep` en `src/features/evaluations/wizard/steps/`, con los textos y agrupaciones de los artboards `EvaluationWizard{Type,TypeErrors,Vitals,VitalsError,Lab,LabValidation,Scores,Studies}.dc.html` (alerta `unfit` con el conteo de campos, IMC recalculado al cambiar peso o talla salvo sobrescrito, total de Lake Louise de solo lectura, aviso ámbar de conclusión en estudio *Abnormal*) (depende de T012, T014)
- [ ] T016 [US1] Agregar `useSaveEvaluation(patientId)` a `src/features/evaluations/api.ts`: envía `buildEvaluationTransaction` con `prefer: 'representation'`; ante error de red, timeout o 5xx busca `evaluationByIdentifier(uuid)` antes de reintentar (R3); al terminar siembra `evaluationKeys.detail`, los 4 `evaluationKeys.group` y `evaluationKeys.list`, y actualiza `chartKeys.vitalsLatest` por concepto si el nuevo es más reciente, marcando el historial obsoleto sin volver a buscar (R13); guarda el profesional en `localStorage`. Ignora un segundo envío mientras hay uno en curso (caso borde "doble clic"). Un 404/410 por paciente inexistente se informa como "This patient no longer exists" con enlace a la lista de pacientes, sin reintento (caso borde "paciente eliminado") (depende de T008, T011)
- [ ] T017 [US1] Crear `ReviewStep` en `src/features/evaluations/wizard/steps/`: una tarjeta por paso con *Edit*, filas etiqueta/valor con unidad legible (DS36), "Not recorded" agrupado, "Nothing recorded", "confirmed unusual value", y los estados A–D de `EvaluationWizardReviewStates.dc.html` (paso con errores, solo tipo y fecha, guardando con pasos no editables, error "Nothing was saved" con *Retry*). Al guardar: toast "Evaluation saved" y navegación al detalle sin pasar por el bloqueo (depende de T015, T016)
- [ ] T018 [US1] Agregar *New evaluation* (`filled`) junto a *Edit* en `src/features/patients/PatientHeader.tsx` (o donde se arman las acciones en `PatientPage.tsx`), solo para pacientes activos (FR-001, DS42)

**Checkpoint**: quickstart §1–§4 y §11 (teclado) pasan; la evaluación queda en el servidor.

---

## Phase 4: User Story 2 - Ver las evaluaciones del paciente y el detalle de una (Priority: P2)

**Goal**: pestaña *Evaluations* y detalle con 4 grupos independientes.

**Independent Test**: pestaña *Evaluations* → la evaluación con tipo, fecha y profesional → *Open* → grupos con sus datos (quickstart §5).

- [ ] T019 [P] [US2] Crear `src/domain/evaluations.ts` con los derivados de [data-model.md](./data-model.md) §8: `evaluationSummary(encounter)` (tipo con etiqueta, fecha, profesional, ETag), `evaluationItems(group, resources)` (etiqueta, valor formateado con unidad legible, fecha, `calculated` según `derivedFrom`, Lake Louise con el detalle por síntoma, estudio con resultado y conclusión, `AnnulTarget`) y `measurementOrigin(observation, encounter?)` ("<tipo> · <profesional>" o "Imported record", R6). Tests en `src/domain/evaluations.test.ts` con los recursos que produce T011
- [ ] T020 [US2] Agregar a `src/features/evaluations/api.ts` `useEvaluations(patientId)`, `useEvaluation(encId)` y `useEvaluationGroup(encId, group)` con `searchByOffset`, duplicación a los 2 s y los filtros de T006 (depende de T006, T008)
- [ ] T021 [US2] Crear `src/features/evaluations/EvaluationsTab.tsx` (tabla fecha · tipo · profesional · *Open*, conteo "N evaluations · newest first", vacío "No evaluations recorded." con *New evaluation* si el paciente está activo; estados de `SectionCard`) según `EvaluationsTab*.dc.html` y conectarlo a la ruta `evaluations` (depende de T019, T020)
- [ ] T022 [US2] Crear `src/features/evaluations/EvaluationDetailPage.tsx`: breadcrumb `Patients / <nombre> / Evaluations / <tipo>`, encabezado (tipo, fecha, profesional, paciente, id del Encounter en mono) y 4 `SectionCard` (*Vital signs*, *Laboratory*, *Scores*, *Studies*) con carga, lenta, vacía y error con *Retry* independientes, según `EvaluationDetail*.dc.html`; conectarlo a la ruta `evaluations/:encId` (depende de T019, T020)
- [ ] T023 [US2] Mostrar el origen de cada medición en `src/features/chart/VitalHistoryModal.tsx`: query por id de Encounter compartida y cacheada solo para Observations con la etiqueta del proyecto; "Imported record" sin lectura para las demás (R6, DS55) (depende de T019)

**Checkpoint**: quickstart §5 pasa; tras guardar (US1) el detalle se ve sin búsqueda.

---

## Phase 5: User Story 3 - Agregar una condición o un medicamento (Priority: P3)

**Goal**: *Add condition* y *Add medication* desde listas cerradas, visibles al instante.

**Independent Test**: *Sleep apnea* activa/confirmada → aparece en *Active conditions*; *Losartan* → aparece como "Reported (MedicationStatement)" (quickstart §6).

- [X] T024 [P] [US3] Crear `src/fhir/clinicalItems.ts` con `buildCondition({ key, clinicalStatus, verificationStatus, onset, note, patientId, now })` según [data-model.md](./data-model.md) `Condition.clinicalStatus`, `Condition.verificationStatus`, `Condition.code`, `Condition.onsetDateTime`, `Condition.note`; `buildMedicationStatement({ key, dose, start, patientId, now })` según `MedicationStatement.medicationCodeableConcept`, `MedicationStatement.effectivePeriod`, `MedicationStatement.dosage`; ambos con `meta.tag` del proyecto (FR-032); `findActiveDuplicate(key, conditions)` (equivalentes de T001) y `conditionOptions(gender)` (oculta *Pregnancy* para `male`, FR-019). Tests en `src/fhir/clinicalItems.test.ts`
- [ ] T025 [P] [US3] En `src/domain/conditions.ts`, mostrar `code.text` cuando existe y seguir clasificando por la etiqueta semántica del display SNOMED (R7); exponer `addedInThisApp` según `meta.tag` del proyecto (R14). Tests en `src/domain/conditions.test.ts`
- [ ] T026 [US3] Agregar `useAddCondition(patientId)` y `useAddMedication(patientId)` a `src/features/chart/api.ts`: `POST` y la respuesta se inserta en `chartKeys.conditions` / `chartKeys.medications` sin volver a buscar (R13) (depende de T024)
- [ ] T027 [US3] Crear `src/features/chart/AddConditionDialog.tsx` (lista cerrada sin *Pregnancy* para pacientes masculinos, radios de estado clínico y de verificación, inicio opcional no futuro, nota con contador; aviso "Already recorded as active" y botón *Add condition anyway*) según `AddCondition*.dc.html`, y en `ConditionsSection.tsx` el botón *Add condition* (pacientes activos), la etiqueta "added in this app" y el toast "Condition added" (depende de T025, T026)
- [ ] T028 [US3] Crear `src/features/chart/AddMedicationDialog.tsx` (Mantine `Select` con grupos y búsqueda, dosis con contador de 200, inicio por defecto hoy, nota "Saved as Reported (MedicationStatement).") según `AddMedicationDialog.dc.html` y `MedicationSelect.dc.html`, y en `MedicationsSection.tsx` el botón *Add medication* (pacientes activos) y el toast "Medication added" (depende de T026)

**Checkpoint**: quickstart §6 pasa.

---

## Phase 6: User Story 4 - Anular un dato registrado por error (Priority: P4)

**Goal**: *Mark as entered in error* por dato y por evaluación completa, con auditoría y manejo de conflicto.

**Independent Test**: anular la Hb en el detalle → desaparece y existe su `AuditEvent` sin nombre ni valor; anular la evaluación completa → desaparece de la lista (quickstart §7–§9).

- [ ] T029 [P] [US4] Extender `buildAuditEvent` en `src/fhir/auditEvent.ts` con la acción `entered-in-error` según [data-model.md](./data-model.md) `AuditEvent.subtype`, `AuditEvent.entity`: entidad del dato o del Encounter, `reason` con el código de `entered-in-error-reason`, `records` en la variante de evaluación y la referencia al paciente. Tests en `src/fhir/auditEvent.test.ts` (sin nombre, valores ni texto libre)
- [ ] T030 [P] [US4] Crear `src/fhir/enteredInError.ts`: `markEnteredInError(resource)` para Observation, DiagnosticReport, MedicationStatement (`status`) y Condition (`verificationStatus` y se quita `clinicalStatus`, con-5), sin tocar otros elementos; `versionEtag(resource)` → `W/"{versionId}"`; `buildAnnulTransaction({ resource, reason, patientId, now })` y `buildAnnulEvaluationTransaction({ encounter, items, reason, patientId, now })` (Encounter + datos vigentes, todos con `ifMatch`, un solo `AuditEvent`) (R5). Tests en `src/fhir/enteredInError.test.ts` (preserva extensiones e identificadores de Synthea, omite los ya anulados, rechaza `MedicationRequest`)
- [ ] T031 [US4] Agregar `useMarkEnteredInError()` y `useMarkEvaluationEnteredInError()` a `src/features/evaluations/api.ts`: transacción con `prefer: 'representation'`; al terminar quitan el recurso de su query (grupo del detalle, historial, `conditions`, `medications`) o la evaluación de la lista. Si el anulado era el último valor de un concepto en `vitalsLatest`, toman el valor anterior del historial en caché de ese concepto; solo si el historial no está en caché vuelven a pedir ese concepto (`_count=1`), excepción registrada en `plan.md` §Complexity Tracking (R13). Ante un 409 releen el recurso: si ya está anulado, lo quitan de la vista con el aviso "This record was already marked as entered in error"; si no, muestran el estado de conflicto (depende de T029, T030)
- [ ] T032 [P] [US4] Crear `src/components/RecordActionsMenu.tsx` (botón `dots` con *Mark as entered in error*, nombre accesible "More actions for …", DS53) y `src/components/MarkEnteredInErrorDialog.tsx` con tres variantes: dato (descripción del dato y su contexto, motivo en radios en columna, alerta `neutral`), evaluación ("You are about to mark this evaluation as entered in error", alerta `unfit` con el conteo por grupo, R14) y conflicto ("Someone else changed this record", *Reload*), según `MarkEnteredInError*.dc.html` y `MarkEvaluationEnteredInErrorDialog.dc.html`
- [ ] T033 [US4] Conectar el menú y el diálogo, solo en pacientes activos: cada dato del detalle (`EvaluationDetailPage.tsx`), cada medición del historial (`VitalHistoryModal.tsx`), cada condición (`ConditionsSection.tsx`) y cada declaración de uso (`MedicationsSection.tsx`, con la nota de las prescripciones de DS53); toast "Marked as entered in error" (depende de T031, T032)
- [ ] T034 [US4] Agregar *Mark evaluation as entered in error* (`danger-outline`) al encabezado de `EvaluationDetailPage.tsx`, deshabilitado con "Loading records…" hasta que cargan los 4 grupos y con "Retry the failed group first" si alguno falla; al confirmar vuelve a la pestaña *Evaluations* (FR-026b, R14) (depende de T033)

**Checkpoint**: quickstart §7–§10 pasan.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T035 [P] Revisar textos contra los artboards de la Fase 4 (inglés, sin asumir género), teclado (Tab, flechas en los segmentados, Escape en diálogos), nombres accesibles y la vista a 375 px del asistente, la pestaña y el detalle (FR-035, R14) en `src/features/evaluations/`, `src/features/chart/` y `src/components/`
- [ ] T036 [P] Actualizar documentación: `docs/INFORMATION-ARCHITECTURE.md` §5.7 (pasos como rutas, sin preview de semáforo, guardado → detalle), `docs/design/screens/README.md` (observaciones de la Fase 4 resueltas: tachado descartado, menú por dato, texto del diálogo de evaluación, historial modal), `docs/PLAN.md` Fase 4 (casillas de aceptación), `docs/HANDOFF.md` (estado de la 005 y comportamientos medidos del spike 005)
- [ ] T037 Correr `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes` y `npm run build`, revisando el código de salida de cada uno; todo en verde
- [ ] T038 Validar el quickstart completo contra el servidor real en localhost (§1–§12, con un paciente de prueba que se elimina al final) y `npm run e2e:patients` (11/11); registrar los resultados por criterio de éxito (SC-001 a SC-009) en `specs/005-clinical-data-entry/checklists/verification.md`
- [ ] T039 Push y PR con la descripción completa; pedir al responsable que revise el preview de Vercel; avisar explícitamente cuando el PR esté completo para el merge (acuerdo de trabajo, `docs/HANDOFF.md` §4)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001–T004 en paralelo.
- **Foundational (Phase 2)**: T005 ∥ T006; T007 → T008. Bloquea todas las historias.
- **US1 (Phase 3)**: tras la Fase 2 y T001–T003.
- **US2 (Phase 4)**: tras la Fase 2; usa los recursos de T011 en sus tests, y el detalle es el destino del guardado de US1.
- **US3 (Phase 5)**: tras la Fase 2 y T001; independiente de US1 y US2.
- **US4 (Phase 6)**: tras US2 (detalle e historial) y US3 (secciones con acciones).
- **Polish (Phase 7)**: al final.

### User Story Dependencies

- **US1 (P1)**: tras la Fase 2.
- **US2 (P2)**: tras la Fase 2 (T019 usa la salida de T011).
- **US3 (P3)**: tras la Fase 2 y T001.
- **US4 (P4)**: tras US2 y US3.

### Within Each User Story

- Dominio y builders con tests → hooks de datos → componentes → conexión en rutas y secciones.

### Parallel Opportunities

- T001 ∥ T002 ∥ T003 ∥ T004; T005 ∥ T006.
- US1: T009 ∥ T011 ∥ T012 ∥ T013; luego T010 → T014 → T015.
- Entre historias: T019 (US2) ∥ T024, T025 (US3) ∥ T029, T030 (US4) tras la Fase 2.
- T032 ∥ T031.

---

## Parallel Example: lógica pura (esquema híbrido)

```bash
# Subagentes Sonnet en worktrees, con firmas exactas de data-model.md y el commit base indicado:
Task: "T009 src/domain/evaluationRanges.ts + tests (spec FR-008, research R12)"
Task: "T024 src/fhir/clinicalItems.ts + tests (data-model §5–§6, research R7)"
Task: "T030 src/fhir/enteredInError.ts + tests (research R5, data-model §7)"
# Opus en paralelo: T011 src/fhir/evaluationTransaction.ts (núcleo de US1) y revisión de los tres.
```

---

## Implementation Strategy

### MVP First (User Story 1 + detalle mínimo)

1. Fases 1 y 2.
2. US1 (asistente y guardado). El guardado navega al detalle: con solo US1, el detalle es la ruta
   provisional de T007 y la evaluación se comprueba en *Overview*. US2 completa el destino.

### Incremental Delivery

1. Setup + Foundational → pestañas en la ficha.
2. US1 → registrar evaluaciones (MVP).
3. US2 → lista y detalle.
4. US3 → condiciones y medicamentos (puede ir en paralelo con US2).
5. US4 → anulación con auditoría.
6. Polish → PR de la Fase 4.

---

## Notes

- [P] = archivos distintos, sin dependencias pendientes.
- Commits en inglés con prefijo y atribución; un commit por tarea o grupo lógico.
- Validar contra el servidor real antes de pedir el merge (acuerdo de trabajo, `docs/HANDOFF.md` §4).
- Revisar el código de salida de los comandos (no ocultarlo con `| tail`).
