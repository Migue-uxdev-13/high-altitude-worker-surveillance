---

description: "Task list for 003-patient-chart"
---

# Tasks: Ficha clínica del paciente

**Input**: Design documents from `/specs/003-patient-chart/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: se incluyen para toda la lógica pura y los builders de búsqueda (constitución IV y spec
FR-030). La UI se valida con quickstart.md contra el servidor real. Los tests se escriben antes o
junto con la función que prueban, en el mismo `*.test.ts`, usando los fixtures de
`src/fhir/__fixtures__/`.

**Organization**: tareas agrupadas por historia de usuario (US1–US5 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US5
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 Agregar a `src/fhir/codes.ts` (grupo `condition`) las 4 excepciones de [data-model.md](./data-model.md) §Catálogo: códigos nuevos (`prediabetes`, `chronic-pain`, `chronic-neck-pain`, `chronic-low-back-pain`) y correr `npm run validate-codes`. Si 1121000119107 (extensión US) no valida con la edición internacional, validarlo con la edición US en `scripts/validate-codes.ts` o registrar la excepción en `docs/terminology/` (research R5)
- [X] T002 [P] Crear `src/fhir/offsetSearch.ts` con `searchByOffset(client, type, filter, { sort, offsets | max, hedgeAfterMs, signal })`: `_summary=count` con `filter`, luego una búsqueda `{filter}&_sort={sort}&_count=1&_offset={k}` por posición en paralelo; devuelve `{ resources, total }`, omite posiciones vacías y respeta `max` (research R6b). Dos modos excluyentes: `max` (secciones: posiciones 0…min(total, max)−1) u `offsets` explícitos (historial: las 10 posiciones de la página pedida, acotadas a `total`). Tests en `src/fhir/offsetSearch.test.ts` con un cliente falso: offsets correctos, tope `max`, total 0 sin búsquedas de filas, filas vacías omitidas, propagación de `hedgeAfterMs` y `signal`
- [X] T003 Refactorizar `fetchList` en `src/features/patients/api.ts` para usar `searchByOffset` con `pageOffsets` de `src/fhir/patientSearch.ts`, sin cambiar el comportamiento ni las claves de caché (depende de T002); `npm test` sigue en verde

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [X] T004 [P] Crear `src/components/SectionCard.tsx` según [contracts/ui-components.md](./contracts/ui-components.md) §SectionCard y `docs/design/components/SectionCard.md`: props `title`, `state`, `refreshing`, `skeleton`, `emptyText`, `errorTitle`, `onRetry`, `actions`, `children`; aviso "Still loading — FHIR searches can take up to 40 s." tras 5 s en `loading`; error con "Other sections are not affected." y **Retry**; `aria-busy` y `section` con `aria-labelledby`. Incluir un helper `sectionState(query, isEmpty)` que derive `state`/`refreshing` de un resultado de TanStack Query
- [X] T005 [P] Crear `src/fhir/chartSearch.ts` con los filtros de [contracts/fhir-interactions.md](./contracts/fhir-interactions.md): `latestVitalParams(patientId, codes)` (`code` con sistema LOINC, `status=final,amended,corrected`, `_sort=-date`, `_count=1`), `vitalHistoryFilter(patientId, codes)`, `activeConditionsFilter(patientId)`, `activeMedicationFilter(patientId)` y la lista de las 10 búsquedas de último valor (SpO₂, panel PA, sistólica, diastólica, FC, FR, T°, peso, talla, IMC) usando `codesFor` (research R1, R2). Tests en `src/fhir/chartSearch.test.ts`
- [X] T006 Crear `src/features/chart/api.ts` con `chartKeys` (contrato §Claves de caché) y un `ClinicalSummary` en `src/features/chart/ClinicalSummary.tsx` con la composición DS29 ([contracts/ui-components.md](./contracts/ui-components.md) §Composición): Vital signs a todo el ancho y dos columnas `SimpleGrid cols={{ base: 1, md: 2 }}`, por ahora con tres `SectionCard` vacías (depende de T004)
- [X] T007 Reemplazar el texto "Clinical summary arrives in the next release." en `src/features/patients/PatientPage.tsx` por `<ClinicalSummary patientId={id} />`, también para pacientes archivados (bajo la alerta existente), y en `useDeletePatient` (`src/features/patients/api.ts`) quitar `chartKeys.all(id)` de la caché (depende de T006)

**Checkpoint**: la página del paciente muestra las tres tarjetas; tests en verde.

---

## Phase 3: User Story 1 - Ver los signos vitales más recientes (Priority: P1) 🎯 MVP

**Goal**: 8 indicadores con último valor, unidad legible y fecha; PA combinada; IMC calculado; marca de antigüedad.

**Independent Test**: abrir un paciente Synthea con mediciones → 8 tiles en orden; PA `sist/diast mmHg`; SpO₂ "Not recorded".

- [X] T008 [P] [US1] Implementar `src/domain/vitals.ts` con tests table-driven en `src/domain/vitals.test.ts` (fixture `synthea-vitals.json` + casos sintéticos):
  - `VITAL_KEYS` en el orden de [data-model.md](./data-model.md) §VitalKey y catálogo;
  - `vitalReadingFrom(observation, key)` → [data-model.md](./data-model.md) `VitalReading.value`, `VitalReading.systolic`, `VitalReading.diastolic`, `VitalReading.unit`, `VitalReading.date`, `VitalReading.sourceId` (ignora estados distintos de final/amended/corrected);
  - `latestBloodPressure(panel, systolic, diastolic)` (research R2; incluye PA parcial "Systolic 128");
  - `bmiSummary(bmi, weight, height)` (research R3; mismo día calendario, `kg` y `cm`/`m`, un decimal) → `VitalSummary.calculated`;
  - `isOlderThanMonths(date, 12, today)` (estrictamente más de 12 meses) → `VitalSummary.stale`;
  - `displayUnit(ucum)` (`Cel` → `°C`, `mm[Hg]` → `mmHg`, `[degF]` → `°F`) → `VitalSummary.unit`;
  - `formatVitalValue(reading)` → `VitalSummary.display`;
  - `summarizeVitals(latest, today)` → `VitalSummary[]` de las 8 claves, con [data-model.md](./data-model.md) `VitalSummary.reading` en `null` cuando falta
- [X] T009 [US1] Agregar `useVitalsLatest(patientId)` en `src/features/chart/api.ts`: las 10 búsquedas de `chartSearch.ts` en paralelo con `FAST_READ_HEDGE_MS`, una sola consulta `chartKeys.vitalsLatest(id)`, devuelve `summarizeVitals(...)` (depende de T005, T008)
- [X] T010 [P] [US1] Crear `src/features/chart/VitalTile.tsx` según [contracts/ui-components.md](./contracts/ui-components.md) §VitalTile y `docs/design/components/VitalTile.md`: valor `fz={26}` con `tabular-nums`, unidad, fecha (`formatDateTime`), "Not recorded" sin fecha, marca `review` "Over 12 months old", " · calculated from weight and height" en el IMC, `UnstyledButton` con nombre accesible y `onOpen`
- [X] T011 [US1] Crear `src/features/chart/VitalSignsSection.tsx`: `SectionCard` "Vital signs" con `SimpleGrid cols={{ base: 2, sm: 4 }}` de 8 `VitalTile`, skeleton de 8 tiles, nota "Latest value of each measure. Select a tile to see its history." y conectarla en `ClinicalSummary` (depende de T009, T010)

**Checkpoint**: US1 funcional en localhost con un paciente Synthea.

---

## Phase 4: User Story 2 - Ver el historial de un signo vital (Priority: P2)

**Goal**: historial por medida, de la más reciente a la más antigua, en un modal accesible.

**Independent Test**: seleccionar el tile *Weight* → modal con filas fecha/valor; Escape devuelve el foco al tile.

- [X] T012 [P] [US2] Agregar a `src/domain/vitals.ts` `historyReadings(observations, key)`: `VitalReading[]` ordenadas por `VitalReading.date` descendente ([data-model.md](./data-model.md)), PA desde el panel; tests en `src/domain/vitals.test.ts`
- [X] T013 [US2] Agregar `useVitalHistory(patientId, key)` en `src/features/chart/api.ts`: `useInfiniteQuery` con `searchByOffset` en páginas de 10 (`offsets` = 10 posiciones siguientes, `_sort=-date`), habilitado solo con el modal abierto, `getNextPageParam` mientras queden filas (research R4; depende de T002, T005, T012)
- [X] T014 [US2] Crear `src/features/chart/VitalHistoryModal.tsx` según [contracts/ui-components.md](./contracts/ui-components.md) §VitalHistoryModal: título "`{label}` history", `Select` de medida, tabla Date · Value, estados de carga/vacío ("No `{label}` measurements recorded.")/error con **Retry**, "Show older measurements" (depende de T013)
- [X] T015 [US2] Conectar en `src/features/chart/VitalSignsSection.tsx`: clic o Enter en un tile abre el modal con esa medida; acción *View history* (`subtle`) en el encabezado abre el modal en SpO₂; el foco vuelve al elemento que lo abrió (FR-019)

**Checkpoint**: US1 + US2 funcionales.

---

## Phase 5: User Story 3 - Condiciones activas, separadas de los hallazgos (Priority: P3)

**Goal**: enfermedades arriba con "Since …"; hallazgos en un bloque colapsado.

**Independent Test**: paciente con hipertensión y hallazgos sociales → hipertensión en la lista; "Findings (n) · not diseases" cerrado.

- [X] T016 [P] [US3] Implementar `src/domain/conditions.ts` con tests en `src/domain/conditions.test.ts` (fixture `synthea-conditions.json` + casos sintéticos): `CONDITION_PROMOTED` (códigos de T001), `classifyCondition` según research R5 → [data-model.md](./data-model.md) `ConditionItem.kind`; nombre sin etiqueta semántica → `ConditionItem.name`; `ConditionItem.onset`; filtro de `verificationStatus`; `groupConditions(conditions)` → `ConditionGroups` (orden por `onset` descendente, sin fecha al final). Casos: Prediabetes y Chronic pain promovidos; obesidad y empleo como hallazgo; `(situation)` como hallazgo; sin etiqueta como enfermedad; refuted y entered-in-error excluidos
- [X] T017 [US3] Agregar `useConditions(patientId)` en `src/features/chart/api.ts`: `searchByOffset` sobre `activeConditionsFilter` con `_sort=_id`, `max: 50`, `FAST_READ_HEDGE_MS`; devuelve `{ groups, total, shown }` (depende de T002, T005, T016)
- [X] T018 [US3] Crear `src/features/chart/ConditionsSection.tsx` según [contracts/ui-components.md](./contracts/ui-components.md) §ConditionsSection: lista de enfermedades, "No active diseases recorded." cuando solo hay hallazgos, `Collapse` cerrado "Findings (`n`) · not diseases", vacío "No active conditions recorded.", error "Could not load conditions", "Showing 50 of N" si se alcanza el tope; conectarla en `ClinicalSummary` (depende de T017)

**Checkpoint**: US3 funcional.

---

## Phase 6: User Story 4 - Medicamentos activos (Priority: P4)

**Goal**: prescripciones y declaraciones activas en una lista con origen.

**Independent Test**: paciente Synthea con prescripciones → filas con dosis o "No dosage recorded" y "Prescription (MedicationRequest)".

- [X] T019 [P] [US4] Implementar `src/domain/medications.ts` con tests en `src/domain/medications.test.ts` (fixture `synthea-medication-requests.json` + MedicationStatement sintéticos): `activeMedications(requests, statements)` según research R7 → [data-model.md](./data-model.md) `MedicationItem.id` (clave `${source}/${id}`), `MedicationItem.name`, `MedicationItem.dose` (sin "(qualifier value)"), `MedicationItem.date`, `MedicationItem.source`; orden por fecha descendente, sin fecha al final; sin deduplicar; descarta estados distintos de `active`
- [X] T020 [US4] Agregar `useMedications(patientId)` en `src/features/chart/api.ts`: dos `searchByOffset` en paralelo (MedicationRequest y MedicationStatement, `_sort=_id`, `max: 50`) dentro de una consulta `chartKeys.medications(id)`; si una falla, falla la consulta (FR-029) (depende de T002, T005, T019)
- [X] T021 [US4] Crear `src/features/chart/MedicationsSection.tsx` según [contracts/ui-components.md](./contracts/ui-components.md) §MedicationsSection (vacío "No active medications recorded.", error "Could not load medications") y conectarla en `ClinicalSummary` (depende de T020)

**Checkpoint**: las tres secciones funcionan.

---

## Phase 7: User Story 5 - Secciones que cargan y fallan por separado (Priority: P5)

**Goal**: cada sección con estados propios, reintento aislado y caché.

**Independent Test**: bloquear `*/api/fhir/Condition*` en DevTools → solo *Active conditions* muestra error con **Retry**; las demás cargan.

- [ ] T022 [US5] Revisar en `src/features/chart/VitalSignsSection.tsx`, `ConditionsSection.tsx` y `MedicationsSection.tsx` que cada sección use `sectionState` (T004): `refreshing` con datos previos visibles, *Retry* = `refetch()` de su propia consulta, aviso de lentitud a los 5 s; ajustar lo que falte
- [ ] T023 [US5] Verificar en localhost (quickstart §5 y §6) el bloqueo de una sección, el throttling "Slow 3G", la reapertura desde caché (< 1 s), el paciente archivado y el paciente sin datos clínicos; corregir lo que falle en `src/features/chart/`

**Checkpoint**: todas las historias funcionales.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T024 [P] Revisar textos contra `docs/design/screens/source/PatientChart*.dc.html` (inglés, sin asumir género), teclado y nombres accesibles (FR-031, FR-032) y la vista a 375 px (tiles en 2 columnas, secciones en 1, modal a ancho completo) en `src/features/chart/`
- [ ] T025 [P] Actualizar documentación: `docs/HANDOFF.md` (estado de la 003 y Hito A), `docs/PLAN.md` Fase 2 (casillas de aceptación), `docs/design/screens/README.md` si cambia alguna decisión DS, y `CLAUDE.md` si cambian los comandos
- [ ] T026 Correr `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes` y `npm run build`; todo en verde
- [ ] T027 Validar el quickstart completo contra el servidor real en localhost y en el preview de Vercel (§3–§6), y registrar los resultados por criterio de éxito (SC-001 a SC-008) en `specs/003-patient-chart/checklists/requirements.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001 y T002 en paralelo; T003 después de T002.
- **Foundational (Phase 2)**: T004 y T005 en paralelo; T006 → T007. Bloquea todas las historias.
- **US1 (Phase 3)** → **US2 (Phase 4)**: US2 reutiliza `vitals.ts` y `VitalSignsSection`.
- **US3 (Phase 5)** y **US4 (Phase 6)**: independientes entre sí y de US1/US2 tras la Fase 2.
- **US5 (Phase 7)**: después de US1, US3 y US4 (revisa las tres secciones).
- **Polish (Phase 8)**: al final.

### User Story Dependencies

- **US1 (P1)**: tras la Fase 2.
- **US2 (P2)**: tras US1 (T008, T011).
- **US3 (P3)**: tras la Fase 2 y T001.
- **US4 (P4)**: tras la Fase 2.
- **US5 (P5)**: tras US1, US3 y US4.

### Within Each User Story

- Dominio con tests → hook de datos → componentes → conexión en `ClinicalSummary`.

### Parallel Opportunities

- T001 ∥ T002; T004 ∥ T005.
- Tras la Fase 2, las funciones puras de cada historia son independientes: T008 ∥ T016 ∥ T019 (y T012 cuando T008 exista).
- T010 (VitalTile) ∥ T009.

---

## Parallel Example: lógica pura (esquema híbrido)

```bash
# Subagentes Sonnet en worktrees, con firmas exactas de data-model.md y commit base indicado:
Task: "T016 src/domain/conditions.ts + tests (research R5, data-model ConditionItem)"
Task: "T019 src/domain/medications.ts + tests (research R7, data-model MedicationItem)"
# Opus en paralelo: T008 src/domain/vitals.ts (núcleo de US1) y revisión de ambos.
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Fases 1 y 2.
2. US1 (signos vitales) → validar en localhost con un paciente Synthea.

### Incremental Delivery

1. Setup + Foundational → tarjetas vacías en la ficha.
2. US1 → signos vitales (MVP).
3. US2 → historial.
4. US3 y US4 → condiciones y medicamentos (en paralelo).
5. US5 → resiliencia verificada.
6. Polish → PR con el Hito A completo.

---

## Notes

- [P] = archivos distintos, sin dependencias pendientes.
- Commits en inglés con prefijo y atribución; un commit por tarea o grupo lógico.
- Validar contra el servidor real antes de pedir el merge (acuerdo de trabajo, `docs/HANDOFF.md` §4).
