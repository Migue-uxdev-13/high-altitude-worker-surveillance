---

description: "Task list for 007-fitness-engine"
---

# Tasks: Motor de reglas: semáforo de aptitud y vigencia

**Input**: Design documents from `/specs/007-fitness-engine/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: obligatorios para todo el motor y el mapper (constitución IV, spec SC-001 a SC-003).
Table-driven en el mismo `*.test.ts`, con un caso que cumple y uno en el borde que no cumple por
regla, y `today` fijo (`2026-12-01`). Sin pantallas: la validación con datos reales es el
reporte (US4).

**Organization**: tareas agrupadas por historia de usuario (US1–US4 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US4
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [ ] T001 Agregar verapamilo a `src/fhir/codes.ts` (RxNorm 897685 + ATC C08DA01, [research.md](./research.md) R2) y a su test en `src/fhir/codes.test.ts`; correr `npm run validate-codes` revisando el código de salida
- [ ] T002 [P] Crear `docs/terminology/fitness-rules.md`: tabla de reglas del [catálogo](./contracts/fitness-engine.md) con corte, borde, color, clasificación y fuente (brief §3.2 / Guía Técnica MINSAL 8.6, aclaraciones de la spec), datos necesarios, regla de antigüedad de 12 meses, vigencia y fórmula de Cockcroft-Gault (constitución IV: los cortes citan su fuente)

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [ ] T003 Crear `src/domain/fitness/types.ts` con los tipos de [data-model.md](./data-model.md): `Measured` (`value`, `unit`, `date`, `source`, `ref`), `FitnessSnapshot` (todos sus campos, incluido `ConditionFact.group` y `ConditionFact.confirmed`), `Reason` (`rule`, `color`, `text`, `values`, `classification`), `RuleId` (los identificadores del catálogo), `FitnessResult` (`color`, `reasons`, `notes`, `message`, `disclaimer`, `validity`) y `ExamValidity` (`exam`, `intervalYears`, `expiresOn`, `status`, `chestXray`); constantes `FITNESS_MESSAGE` y `FITNESS_DISCLAIMER` (R11)
- [ ] T004 [P] Crear `src/domain/fitness/catalog.ts` con tests en `src/domain/fitness/catalog.test.ts`: grupos de condiciones por clave de `codes.ts` y su clasificación (R3: `pregnancy`, `sleep-apnea`, `altitude-edema`, `polycythemia` transitorias; `heart-failure` absoluta; `arrhythmia`, `epilepsy` sin clasificar; `hypertension`, `diabetes` diagnósticos), `conditionGroup(code)` por cualquier `coding` SNOMED, y `medicationClass(concept)` por ATC directo o equivalente del catálogo (C02/C03/C07/C08/C09, C10, A10; RxNorm fuera del catálogo → `other`; sin código → `unknown`) (depende de T001, T003)

**Checkpoint**: tipos y catálogos listos; las historias pueden empezar.

---

## Phase 3: User Story 1 - Semáforo de aptitud con sus razones (Priority: P1) 🎯 MVP

**Goal**: `evaluateFitness(snapshot, today)` devuelve color y razones trazables según FR-001 a FR-010.

**Independent Test**: `npx vitest run src/domain/fitness src/domain/cockcroftGault.test.ts` con la tabla de casos y los casos del brief §8.

- [ ] T005 [P] [US1] Crear `src/domain/cockcroftGault.ts` con tests en `src/domain/cockcroftGault.test.ts`: fórmula de FR-014 (× 0,85 en mujeres, 1 decimal), `undefined` si falta edad, peso o creatinina o el sexo es `unknown`; casos de referencia calculados a mano y el borde 60 (59,9 vs 60,0)
- [ ] T006 [US1] Crear `src/domain/fitness/rules.ts` con una función por regla roja y amarilla del [catálogo](./contracts/fitness-engine.md) (salvo vigencia, T012), cada una `(snapshot, today) → Reason[]`, con textos en inglés de R11 y `values` con fecha, fuente y `ref`; incluye `missing-data` y `outdated-data` (FR-008: Framingham solo de 35 a 74 años; > 12 meses según R9), `sex-not-evaluable`, `condition-unconfirmed`, `medication-unknown`, y la exención por test de esfuerzo **normal** de ≤ 1 año (R5) (depende de T004, T005)
- [ ] T007 [US1] Tests table-driven en `src/domain/fitness/rules.test.ts`: por regla, un caso que la cumple y su borde (Hb 18,5/18,6 H y 17,5/17,6 M; 12,0/11,9 H y 11,0/10,9 M; IMC 35,0/35,1; Framingham 9/10 con y sin test normal, con test anormal y con hipolipemiante; HbA1c 6,9/7,0 con y sin diabetes; CG 60,0/59,9; TG 500/501 con y sin hipolipemiante; PA 139/89 vs 140/89 y 139/90 con HTA tratada, no tratada y sin HTA; IMC 30–35 × Framingham 6–9 en los cuatro bordes; condición confirmada vs no confirmada para cada grupo; extrema altitud sin test, con test de 13 meses, con test anormal y con test normal de 11 meses; dato de exactamente 12 meses vs 12 meses y 1 día; Framingham faltante a los 34, 35 y 75 años; sexo `unknown`) (depende de T006)
- [ ] T008 [US1] Crear `src/domain/fitness/evaluate.ts`: `evaluateFitness(snapshot, today)` junta las razones de `rules.ts` y de vigencia (T012, inyectada al final de esta fase si aún no existe: la tarea deja el punto de unión), ordena rojas → amarillas y por orden del catálogo, calcula el color (FR-001), agrega la nota SEREMI con exposición extrema (FR-009), `message` y `disclaimer` (FR-010); Lake Louise no entra (FR-007) (depende de T006)
- [ ] T009 [US1] Tests en `src/domain/fitness/evaluate.test.ts`: los 7 casos del brief §8 como tabla (SC-002, [quickstart.md](./quickstart.md) §2), varias reglas a la vez (color más grave y todas las razones, rojas primero), verde con todos los datos, determinismo con el mismo resumen y fecha (SC-003), y que un resumen con Lake Louise alto no cambia el color (depende de T008, T013)

**Checkpoint**: el semáforo funciona con resúmenes armados a mano.

---

## Phase 4: User Story 2 - Vigencia del examen ocupacional (Priority: P1)

**Goal**: `examValidity` calcula estado y vencimiento (FR-011 a FR-013) y sus razones amarillas entran al semáforo.

**Independent Test**: `npx vitest run src/domain/validity.test.ts`.

- [ ] T010 [P] [US2] Crear `src/domain/validity.ts`: `examValidity(snapshot, today)` según [data-model.md](./data-model.md) `ExamValidity` y R8 (tipos que cuentan, edad a la fecha del examen, intervalos 1/2/3 años, vencido si hoy > vencimiento, por vencer si faltan 0–30 días, Rx de tórax > 5 años o ninguna) y `validityReasons(validity)` → razones `exam-expired`, `exam-due-soon`, `exam-none`, `chest-xray-old`, `chest-xray-none` (depende de T003)
- [ ] T011 [US2] Tests table-driven en `src/domain/validity.test.ts`: los 6 escenarios de US2, bordes de edad (39/40 y 55/56 a la fecha del examen), día del vencimiento, 30 y 31 días antes, Rx de exactamente 5 años vs 5 años y 1 día, evaluaciones de vigilancia y aclimatación más nuevas que no renuevan, 29 de febrero (depende de T010)
- [ ] T012 [US2] Unir `validityReasons` a `evaluateFitness` en `src/domain/fitness/evaluate.ts` y exponer `validity` en el resultado (depende de T008, T010)
- [ ] T013 [US2] Agregar a `src/domain/fitness/evaluate.test.ts` el caso del brief "52 años, periódico de hace 2 años y 2 meses → amarillo `exam-expired`" y un examen por vencer (depende de T012)

**Checkpoint**: semáforo y vigencia completos en el dominio.

---

## Phase 5: User Story 3 - Resumen del paciente desde los datos registrados (Priority: P2)

**Goal**: `toSnapshot(resources, today)` arma el resumen desde las búsquedas de [contracts/fhir-reads.md](./contracts/fhir-reads.md).

**Independent Test**: `npx vitest run src/fhir/fitnessSnapshot.test.ts src/fhir/fitnessSearch.test.ts`.

- [ ] T014 [P] [US3] Crear `src/fhir/fitnessSearch.ts` con tests en `src/fhir/fitnessSearch.test.ts`: `FITNESS_LATEST_KEYS`, `framinghamParams(pid)`, `latestStudyParams(pid, key)` y `fitnessSearches(pid, today)` que lista las 19 lecturas de [contracts/fhir-reads.md](./contracts/fhir-reads.md) reutilizando `latestObservationParams`, `activeConditionsFilter`, `activeMedicationFilter`, `evaluationListFilter` y `currentAssignmentParams` (depende de T003)
- [ ] T015 [US3] Crear `src/fhir/fitnessSnapshot.ts`: `FitnessResources` (Patient + resultados de las lecturas) y `toSnapshot(resources, today)` según [data-model.md](./data-model.md) `Measured.value` (conversión y rangos de R6), `Measured.source` (etiqueta del proyecto), `Measured.ref`, `FitnessSnapshot.bloodPressure` (`latestBloodPressure`, R7), `FitnessSnapshot.bmi` (registrado o `computeBmi`, R6), `ConditionFact.confirmed` (R4), `FitnessSnapshot.medicationClasses` y `unknownMedications` (R2), `stressTest`/`chestXray` (R5), `lastExam` (R8) y `exposure` (asignación vigente y altitud de la Location; `isExtremeAltitude`); excluye anulados (depende de T004, T014)
- [ ] T016 [US3] Tests en `src/fhir/fitnessSnapshot.test.ts` con los fixtures de Synthea (`src/fhir/__fixtures__`) y recursos mínimos: los 4 escenarios de US3, Hb en g/L, creatinina en µmol/L, valor fuera de rango ignorado, condición `refuted` y `entered-in-error` excluidas, `provisional` como no confirmada, verapamilo → antihipertensivo, RxNorm desconocido → otro, medicamento solo texto → desconocido, test de esfuerzo sin `conclusionCode` → no especificado, sexo `other` → `unknown`, Encounter de aclimatación ignorado para `lastExam` (depende de T015)

**Checkpoint**: el motor funciona con recursos FHIR reales.

---

## Phase 6: User Story 4 - Reporte de solo lectura con datos reales (Priority: P3)

**Goal**: `npm run fitness:report` evalúa los pacientes activos del servidor sin escribir (FR-019, FR-020).

**Independent Test**: [quickstart.md](./quickstart.md) §4.

- [ ] T017 [US4] Crear `scripts/fitness-report.mts` según [contracts/fitness-report.md](./contracts/fitness-report.md): lista de pacientes activos (`active:not=false`), por paciente las lecturas de `fitnessSearches` con el cliente de `scripts/spikes/lib.ts` (solo `GET`, `Cache-Control: no-cache`, búsquedas paginadas como en la ficha), `toSnapshot` + `evaluateFitness` con `localToday()`, hasta 4 pacientes a la vez, "not evaluated" con el motivo, resumen por color y tiempo, códigos de medicamentos fuera del catálogo (R2), opción `--patient <id>`; script `fitness:report` en `package.json` y `CLAUDE.md` (depende de T009, T013, T016)
- [ ] T018 [US4] Ejecutar `npm run fitness:report` contra el servidor (revisando el código de salida): todos los pacientes activos evaluados en < 5 min (SC-005), recuento de recursos con la etiqueta del proyecto igual antes y después; revisar los resultados con criterio clínico y registrar hallazgos (depende de T017)

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T019 [P] Revisar los textos de todas las razones (SC-004): cada una dice qué dato, valor, unidad, fecha y fuente; inglés sin género; mensaje y disclaimer de la constitución
- [ ] T020 [P] Documentación: `docs/PLAN.md` (casillas de aceptación de la Fase 6), `docs/fhir-modeling-decisions.md` si cambió algo del modelado, `docs/HANDOFF.md` (estado de la 007 y medición del spike en comportamientos del servidor)
- [ ] T021 Comprobaciones con códigos de salida por separado: `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes`, `npm run build` + `node scripts/check-secrets.mjs dist`, `npm run e2e:patients`
- [ ] T022 Crear `specs/007-fitness-engine/checklists/verification.md` con el resultado por criterio de éxito (SC-001 a SC-005) y por escenario del quickstart
- [ ] T023 Push y PR a `main`; esperar la CI y avisar al responsable que el PR está completo para el merge

---

## Dependencies & Execution Order

- **Setup (T001–T002)** → **Foundational (T003–T004)** → historias.
- **US1 (T005–T009)** y **US2 (T010–T013)** comparten `evaluate.ts`: T010–T011 pueden avanzar en
  paralelo con T005–T007; T012 une ambas; T009 espera a T013 para el caso del examen vencido.
- **US3 (T014–T016)** depende solo de Foundational y puede avanzar en paralelo con US1/US2.
- **US4 (T017–T018)** necesita US1, US2 y US3.
- **Polish (T019–T023)** al final.

### Parallel Opportunities

- T001 ∥ T002; T005 ∥ T010 ∥ T014 tras Foundational.
- Dentro de US1, `cockcroftGault.ts` (T005) es independiente de las reglas hasta T006.

## Implementation Strategy

1. **MVP:** Setup + Foundational + US1 + US2 (el semáforo completo con vigencia, verificado con la
   tabla de casos y los casos del brief).
2. US3: el mapper desde FHIR.
3. US4: el reporte con datos reales, que valida todo lo anterior contra el servidor.
4. Polish y PR. Commits por fase; revisar códigos de salida por separado (no ocultarlos con
   tuberías).
