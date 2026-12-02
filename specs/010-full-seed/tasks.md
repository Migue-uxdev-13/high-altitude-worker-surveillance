---

description: "Task list for 010-full-seed"
---

# Tasks: Seed completo de datos de prueba

**Input**: Design documents from `/specs/010-full-seed/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: obligatorios para los datos del seed, la regla del motor y los planes puros (constitución
IV, SC-003). La carga real se valida con [quickstart.md](./quickstart.md) contra el servidor.
**Nunca** ejecutar `npm run seed -- --reset --yes` (FR-014).

**Organization**: tareas agrupadas por historia de usuario (US1–US4 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US4

---

## Phase 1: Foundational (Blocking Prerequisites)

- [X] T001 Framingham necesario a toda edad (FR-015, research R6): en `src/domain/fitness/rules.ts` quitar `FRAMINGHAM_AGES` de `neededData` (el Framingham pasa a dato necesario para todo adulto) y ajustar los tests de `src/domain/fitness/rules.test.ts` y `src/domain/fitness/evaluate.test.ts` que esperaban no pedirlo bajo 35 o sobre 74; actualizar la fila `missing-data` de `docs/terminology/fitness-rules.md`
- [X] T002 Ampliar los tipos de `src/fhir/seedSurveillance.ts`: `expected` admite `'yellow'` y nuevo `expectedRule` (data-model.md §1 `SeedWorker.expected`, `SeedWorker.expectedRule`), con `expectedRule` en los 3 trabajadores de la 008 (`undefined`, `hb-high`, `undefined`)

**Checkpoint**: motor y tipos listos; los tests existentes pasan.

---

## Phase 2: User Story 2 - Cada caso del brief da el resultado esperado (Priority: P1) 🎯 MVP

**Goal**: los 7 trabajadores definidos y comprobados por el motor (FR-005 a FR-007, FR-012, FR-016).

**Independent Test**: `npx vitest run src/fhir/seedSurveillance` con color y regla de cada uno.

- [X] T003 [P] [US2] Agregar la faena `cima-blanca` "Cima Blanca" 5.600 m (data-model.md §3 `SeedWorksite`) a `SEED_WORKSITES` en `src/fhir/seedWorksites.ts`, con su caso en `src/fhir/seedWorksites.test.ts` (identificador, altitud, mandante, condicional)
- [X] T004 [US2] Agregar a `SEED_WORKERS` en `src/fhir/seedSurveillance.ts` los 4 trabajadores de data-model.md §2 (Matías, Fernanda, Jorge, Ignacio) con sus evaluaciones `…0009`–`…0016`, y las evaluaciones de vigilancia con Framingham 1 % y *Never smoked* de Camila (`…0017`, 39 días) y Valentina (`…0018`, 59 días) (depende de T002, T003)
- [X] T005 [US2] Tests en `src/fhir/seedSurveillance.test.ts`: 7 trabajadores con RUT válidos y únicos; `uuid` únicos; PA 134/84 → 138/88 → 145/92 y IMC 33,5 → 34,8 → 36 con solo el último sobre el corte; Jorge con examen a 790 días; Ignacio sin test de esfuerzo en faena de 5.600 m; todos con Framingham; y, para cada trabajador, `evaluateFitness` del resumen armado desde sus bundles da `expected` y `expectedRule` entre las razones del color (Valentina: además `descendAlert` a las 24 h) (depende de T001, T004)

**Checkpoint**: los 7 casos comprobados sin tocar el servidor.

---

## Phase 3: User Story 1 - Cargar todos los casos con un comando (Priority: P1)

**Goal**: `npm run seed` idempotente que carga faenas, trabajadores y el Framingham de los demás
pacientes (FR-001 a FR-004, FR-008, FR-009, FR-011, FR-017).

**Independent Test**: [quickstart.md](./quickstart.md) pasos 1–3 y 4b.

- [X] T006 [P] [US1] Crear `src/fhir/seedFramingham.ts` con `seedFraminghamFor(patient, today)` (data-model.md §4 `SeedFramingham`: menor de 18 o sin fecha → `undefined`; 1 / 4 / 5 % por edad; código `framingham-cl`, `method` "Sample value added by the seed", `identifier` `seed-framingham`, etiqueta `seed`) y su constante de sistema de identificador en `src/fhir/profiles.ts`, con tests en `src/fhir/seedFramingham.test.ts` (17 años → nada, 18 → 1 %, 35 → 4 %, 75 → 5 %, etiqueta e identificador)
- [X] T007 [US1] Crear `scripts/seed.mts` según [contracts/seed-cli.md](./contracts/seed-cli.md): transacción de faenas (si falla, termina con 1 sin seguir), trabajadores uno a uno con la lógica de `scripts/seed-surveillance.mts` (paciente condicional, inscripción si no hay vigente, evaluación si no existe su identificador), luego Framingham de los pacientes activos sin uno (`framinghamParams` + `POST` con `If-None-Exist`), resumen y código de salida; nunca imprime token ni URL base (depende de T004, T006)
- [X] T008 [US1] En `package.json`, script `seed` (`tsx --tsconfig tsconfig.node.json --env-file=.env.local scripts/seed.mts`); eliminar `seed:worksites`, `seed:surveillance`, `scripts/seed-worksites.mts` y `scripts/seed-surveillance.mts`; actualizar `CLAUDE.md` (comandos) (depende de T007)

**Checkpoint**: comando listo para correr.

---

## Phase 4: User Story 4 - Poder dejar la demo limpia (Priority: P3)

**Goal**: `--reset` protegido y limitado a los trabajadores del seed (FR-013, FR-014).

**Independent Test**: tests del plan y `npm run seed -- --reset` sin `--yes` (quickstart paso 4).

- [X] T009 [P] [US4] Crear `src/fhir/seedReset.ts` con `planSeedReset(patient, dependents, foreignCount)` (data-model.md §5 `SeedResetPlan`: `absent` / `skip` sin etiqueta `seed`, con recursos ajenos o `tooMany` / `delete` con `DeletionPlan`) y tests en `src/fhir/seedReset.test.ts`
- [X] T010 [US4] En `scripts/seed.mts`, `--reset`: por trabajador, paciente por RUT, `findPatientDependents`, conteo por tipo con `_tag:not=<sistema>|seed&_summary=count`, `planSeedReset`; sin `--yes` imprime "would delete n records" / "skipped: …" / "not found" y termina; con `--yes` usa `buildDeleteTransaction` (motivo "Test data reset") y luego la carga normal (depende de T007, T009)

**Checkpoint**: reset verificable en seco.

---

## Phase 5: User Story 3 - Saber qué trabajador muestra cada caso (Priority: P2)

- [X] T011 [US3] Sección "Demo data" en `README.md` (inglés): tabla de los 7 trabajadores (nombre, faena, caso, resultado esperado) y `npm run seed` (FR-010)

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T012 Correr contra el servidor: conteo base de recursos `seed`; `npm run seed` (código 0); segunda corrida sin creaciones (conteo igual, SC-002); `npm run seed -- --reset` **sin** `--yes` (conteo igual, SC-006); `npm run fitness:report` con los colores esperados (SC-004)
- [X] T013 Verificar en el navegador quickstart.md pasos 6–11 (lista, tendencias de PA e IMC, examen *Expired*, faena extrema con nota SEREMI, README)
- [X] T014 [P] Documentación: `docs/PLAN.md` (Fase 8 y aceptación), `docs/HANDOFF.md` (estado, comandos, siguiente paso), `docs/fhir-profiles.md` (identificador `seed-framingham`)
- [X] T015 Comprobaciones con códigos de salida por separado: `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes`, `npm run build` + `node scripts/check-secrets.mjs dist`, `npm run e2e:patients`; registrar `specs/010-full-seed/checklists/verification.md` (SC-001 a SC-006)
- [ ] T016 Push y PR a `main`; esperar la CI y avisar al responsable que el PR está completo para el merge

---

## Dependencies & Execution Order

- **Foundational (T001–T002)** → US2 (T003–T005) → US1 (T006–T008) → US4 (T009–T010) → US3 (T011) →
  Polish. T003, T006 y T009 pueden adelantarse en paralelo.
- T012 escribe en el servidor (seed); nunca con `--reset --yes`.

### Parallel Opportunities

- T003 ∥ T006 ∥ T009; T011 ∥ T014.

## Implementation Strategy

1. **MVP:** T001–T005 (los 7 casos comprobados por el motor).
2. Comando único (T006–T008) y su corrida real (T012).
3. Reset en seco (T009–T010), README y documentación.
4. Comprobaciones, verificación y PR.
