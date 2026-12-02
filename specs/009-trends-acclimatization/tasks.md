---

description: "Task list for 009-trends-acclimatization"
---

# Tasks: Tendencias y pestaña Acclimatization

**Input**: Design documents from `/specs/009-trends-acclimatization/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: obligatorios para la lógica pura y los parámetros FHIR (constitución IV, SC-003),
table-driven con bordes y fechas fijas. La UI se valida con [quickstart.md](./quickstart.md) en el
navegador contra el servidor real.

**Organization**: tareas agrupadas por historia de usuario (US1–US3 de spec.md). US1 y US3 son P1;
US2 es P2 y reutiliza todo lo de US1.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US3
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 Instalar `recharts@^3.11` (`npm install recharts`), comprobar que `npm run build` lo deja fuera del chunk principal cuando se importa con `React.lazy` (research R1), y agregar a `src/theme.ts` los tokens `--haws-chart-series-1`, `--haws-chart-series-2` y `--haws-chart-cutoff` en claro y oscuro con los valores de `docs/design/screens/source/haws-theme.css`
- [X] T002 [P] Mover los cortes del motor a `src/domain/fitness/thresholds.ts` (`HB_HIGH`, `HB_LOW`, `BMI_MAX`, `BMI_STRESS_MIN`, `SYSTOLIC_MAX`, `DIASTOLIC_MAX`, exportados) e importarlos en `src/domain/fitness/rules.ts` sin cambiar comportamiento; los tests de `src/domain/fitness/rules.test.ts` y `evaluate.test.ts` deben seguir pasando (research R4)

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [X] T003 [P] Crear `src/fhir/trendSearch.ts` con `TREND_TOPICS` (`hemoglobin`, `blood-pressure`, `bmi`, `spo2`), `TREND_SERIES_MAX = 20`, `trendCountParams(pid, topic)` (`observationFilter` + `_summary=count`) y `controlReadParams(encounterId, kind: 'spo2' | 'blood-pressure' | 'lake-louise')` (`encounter`, `code`, `status`, `_count=1`), con tests en `src/fhir/trendSearch.test.ts` ([contracts/fhir-interactions.md](./contracts/fhir-interactions.md))
- [X] T004 Agregar la invalidación de `['trends', pid]` y `['acclimatization', pid]` al guardar una evaluación (`useSaveEvaluation`) y al anular un registro (`useMarkEnteredInError`, `useMarkEvaluationEnteredInError`) en `src/features/evaluations/api.ts` ([contracts/fhir-interactions.md](./contracts/fhir-interactions.md) §Invalidación)

**Checkpoint**: parámetros y caché listos.

---

## Phase 3: User Story 1 - Tendencia de hemoglobina con los cortes (Priority: P1) 🎯 MVP

**Goal**: sección *Trends* cerrada en *Surveillance* con la fila de Hb y su gráfico con cortes por
sexo (FR-001, FR-002, FR-004, FR-005, FR-006).

**Independent Test**: [quickstart.md](./quickstart.md) escenarios 1–4 con Rodrigo (17,2 → 18,0 →
18,9 cruzando 18,5) y Camila (17,5 / 11).

- [X] T005 [P] [US1] Crear `src/domain/trends.ts` con tests en `src/domain/trends.test.ts`: `cutoffsFor(topic, sex)` (data-model §2), `markOf(point, cutoffs)`, `trendPoints(observations, topic, sex, evaluations)` (data-model §3: Hb con `measuredFrom` y conversión g/L → g/dL, PA con componentes del panel, omitidos sin unidad reconocible contados en `skipped`, `source` por etiqueta del proyecto, `evaluationType` por `encounter`, orden ascendente) y `trendSummary(points, count, cutoffs)` (data-model §4: texto "Last … on … · n measurements · crossed the … cut-off", "One measurement: no trend yet", `capped` con `count > 20`, `openable`). Casos: Hb hombre 18,5 sin marca y 18,6 "Above 18.5"; 11,9 "Below 12"; mujer 17,6 "Above 17.5"; sexo `unknown` sin cortes y con nota; g/L → g/dL; 1 punto; 21 mediciones → `capped`; anulada no llega (filtro) y sin fecha se omite
- [X] T006 [P] [US1] Crear `src/features/trends/labels.ts` con los textos de research R9 y data-model §1 (temas, unidades, "No … recorded", notas, estados de carga y error, *Recorded in this app* / *Sample data*)
- [X] T007 [US1] Crear `src/features/trends/api.ts`: `trendKeys`, `useTrendCount(pid, topic)` (`trendCountParams`, siempre activo en la pestaña) y `useTrendSeries(pid, topic, enabled)` (`searchByOffset` con `max: TREND_SERIES_MAX`, `sort: '-date'`, `enabled` solo con la fila abierta); el último valor viene de `['chart', pid, 'latest', 'hemoglobin']` y `chartKeys.vitalsLatest` sin consultas nuevas (research R2, R3) (depende de T003)
- [X] T008 [US1] Crear `src/features/trends/TrendChart.tsx` (export default, cargado con `React.lazy`): `LineChart` de Recharts sin animación ni leyenda, `ReferenceLine` punteadas con `--haws-chart-cutoff` y etiqueta a la derecha, puntos con rombo y marca cuando están fuera de rango, `Tooltip` propio (fecha, valor con unidad, tipo de evaluación, fuente) con `accessibilityLayer`, PA con dos `Line` y el nombre al final (`LabelList`) (DS76, FR-004) (depende de T005)
- [X] T009 [P] [US1] Crear `src/features/trends/TrendDataTable.tsx`: tabla *Date · Value · Note · Source* tras *Show data table* (DS76)
- [X] T010 [US1] Crear `src/features/trends/TrendsSection.tsx`: tarjeta *Trends* con la nota, encabezado de columnas y una fila-botón por tema (`aria-expanded`, `aria-controls`, ícono y texto de la marca, "—" mientras falta un dato), fila deshabilitada sin mediciones, panel con resumen en texto, `Suspense` + `TrendChart`, *Show data table*, estados de la serie (cargando con "Still loading…" a los 10 s, error con *Retry* que solo reintenta esa serie, un punto, sexo no evaluable con *Edit patient*) y apilado en ≤ 48 em (DS75–DS77); por ahora solo *Hemoglobin* (depende de T006–T009)
- [X] T011 [US1] Montar `<TrendsSection>` al final de `src/features/surveillance/SurveillanceTab.tsx` solo para inscritos, sin afectar al semáforo (FR-006) (depende de T010)

**Checkpoint**: Rodrigo muestra la tendencia de Hb cruzando 18,5 sin pedir series con la sección cerrada.

---

## Phase 4: User Story 3 - Pestaña Acclimatization (Priority: P1)

**Goal**: pestaña con la tabla compacta por subida, alerta de descenso, indicador en la pestaña y
*New acclimatization control* (FR-007 a FR-012, FR-014).

**Independent Test**: [quickstart.md](./quickstart.md) escenarios 8–12 con Valentina (Lake Louise 7
a las 24 h).

- [X] T012 [P] [US3] Crear `src/domain/acclimatization.ts` con tests en `src/domain/acclimatization.test.ts` (data-model §5–§7, research R6–R8): `controlFrom(encounter, { spo2, bp, lls })`, `descendAlert(control)` (bordes: total 6 → sin alerta, 7 → "Total 7 above 6"; síntoma 2 → sin alerta, 3 → "3 points in headache"; incompleto → solo síntomas en 3; sin Lake Louise → sin alerta), `groupAscents(controls, assignments)` (llegada abre subida; 24 h / 48 h se suman si la subida no tiene ese tipo y están dentro de `ASCENT_WINDOW_DAYS = 7` desde su primer control: 7 días → misma subida, 7 días y 1 minuto → subida nueva; 24 h sin llegada → subida "No arrival control"; tipo repetido → subida nueva; orden más reciente primero; faena por asignación que contiene la fecha o "Worksite not recorded"), `ascentAlert` (solo el control más reciente que cumple la regla), `tabIndicator(ascents)` (alerta solo en subidas anteriores → falso) y `suggestedControlType(ascents)`
- [X] T013 [P] [US3] Crear `src/features/acclimatization/labels.ts` (textos de DS78–DS80 y research R9) y `src/features/acclimatization/acclimatization.css` (tabla compacta, columnas por control, celda de alerta `unfit`, marcas `error-text`, tarjetas en ≤ 48 em)
- [X] T014 [US3] Crear `src/features/acclimatization/api.ts`: `acclimatizationKeys`, `useAscents(pid)` (deriva de `evaluationsQuery` y `useAssignmentHistory` con `groupAscents`, sin lecturas nuevas) y `useControlValues(pid, encounterIds, enabled)` (`useQueries`, una query por control con las 3 lecturas de `controlReadParams` en paralelo, key `['acclimatization', pid, 'control', encId]`) (depende de T003, T012)
- [X] T015 [US3] Crear `src/features/acclimatization/AscentTable.tsx`: tarjeta "<faena> · <altitud> · from <fecha>", tabla *Arrival · 24 h · 48 h* con filas *Alert*, SpO₂, PA, 4 síntomas, *Lake Louise total* ("n / 12" o "Incomplete"), *Functional score* ("Not added to the total"), *Recorded by*; columna ausente "Not recorded" con la nota; alerta DS79 en el control elegido; en ≤ 48 em una tarjeta por control en orden *Arrival → 24 h → 48 h* (DS78–DS80) (depende de T012, T013)
- [X] T016 [US3] Crear `src/features/acclimatization/AcclimatizationTab.tsx`: nota fija, subida actual abierta con *New acclimatization control* (solo activos), *Previous ascents* como `details` que pide sus valores al abrirse, estados cargando / error con *Retry* / vacío / no inscrito (`EnrollAction` o el motivo) / archivado (DS80); agregar la ruta `acclimatization` en `src/app/routes.tsx` (depende de T014, T015)
- [X] T017 [US3] *New acclimatization control*: navegar a `/patients/:id/evaluations/new/type?type=<suggestedControlType>` y, en `src/features/evaluations/wizard/EvaluationWizardPage.tsx`, usar `?type` como tipo inicial si es un `EvaluationType` válido (se ignora si no), sin marcar el formulario como modificado (research R8, FR-011) (depende de T016)
- [X] T018 [US3] Pestaña *Acclimatization* en `src/features/patients/ChartTabs.tsx` (orden *Overview · Surveillance · Acclimatization · Evaluations*) con el ícono `IconOctagonX` rojo y texto oculto ", latest control: Descend or treat" cuando `tabIndicator` es verdadero; solo calcula para inscritos y reutiliza `useAscents` + `useControlValues` del último control (FR-014, research R7) (depende de T014, T016)

**Checkpoint**: Valentina muestra la alerta a las 24 h y el indicador; su semáforo no cambia.

---

## Phase 5: User Story 2 - Tendencias de PA, IMC y SpO₂ (Priority: P2)

**Goal**: completar las cuatro filas de *Trends* (FR-001, FR-003).

**Independent Test**: [quickstart.md](./quickstart.md) escenarios 5–7 en un paciente de Synthea.

- [X] T019 [US2] Habilitar en `src/features/trends/TrendsSection.tsx` las filas *Blood pressure* (dos series, cortes 139 / 89, marca "Above 139/89"), *BMI* (cortes 30 y 35) y *SpO₂* (sin cortes), con sus casos en `src/domain/trends.test.ts` si falta alguno (PA 139/89 sin marca y 140/89 con marca; IMC 35 "Above 30", 35,1 "Above 35"; SpO₂ sin marca) (depende de T010)

**Checkpoint**: cuatro tendencias, cada una con su estado propio.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T020 [P] Revisión de textos y accesibilidad: textos de la app sobre los de Claude Design (research R9), inglés sin género, filas con `aria-expanded`, resumen leíble sin abrir el gráfico (SC-005), tooltip con teclado, indicador con ícono y texto oculto, 375 px
- [X] T021 [P] Documentación: `docs/INFORMATION-ARCHITECTURE.md` (pestaña *Acclimatization* y *Trends* implementadas), `docs/design/screens/README.md` (Fase 7b implementada), `docs/PLAN.md` (Fase 7 completa: tendencia de Hb y alerta de Lake Louise), `docs/HANDOFF.md` (siguiente paso: Fase 8; tiempos del spike 009)
- [X] T022 Comprobaciones con códigos de salida por separado: `npm run typecheck`, `npm run lint`, `npm test`, `npm run validate-codes`, `npm run build` + `node scripts/check-secrets.mjs dist`, `npm run e2e:patients`
- [X] T023 Validar [quickstart.md](./quickstart.md) en el navegador contra el servidor y registrar `specs/009-trends-acclimatization/checklists/verification.md` por criterio de éxito (SC-001 a SC-005)
- [X] T024 Push y PR a `main`; esperar la CI y avisar al responsable que el PR está completo para el merge

---

## Dependencies & Execution Order

- **Setup (T001–T002)** → **Foundational (T003–T004)** → historias.
- **US1 (T005–T011)** primero (MVP). **US3 (T012–T018)**: T012 y T013 en paralelo con US1; el resto
  no depende de US1. **US2 (T019)** tras T010.
- **Polish (T020–T024)** al final.

### Parallel Opportunities

- T001 ∥ T002 ∥ T003; T005 ∥ T006 ∥ T009 ∥ T012 ∥ T013.

### Parallel Example: User Story 1

```text
T005 src/domain/trends.ts (+ test)
T006 src/features/trends/labels.ts
T009 src/features/trends/TrendDataTable.tsx
```

### Parallel Example: User Story 3

```text
T012 src/domain/acclimatization.ts (+ test)
T013 src/features/acclimatization/labels.ts + acclimatization.css
```

## Implementation Strategy

1. **MVP:** Setup + Foundational + US1 (tendencia de Hb de Rodrigo).
2. US3 (aclimatación de Valentina con alerta e indicador).
3. US2 (PA, IMC, SpO₂).
4. Polish y PR. Commits por fase; códigos de salida revisados por separado.
