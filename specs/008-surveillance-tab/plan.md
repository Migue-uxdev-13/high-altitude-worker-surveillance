# Implementation Plan: Pestaña Surveillance: semáforo, exámenes y decisión de aptitud

**Branch**: `008-surveillance-tab` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-surveillance-tab/spec.md` y diseños DS66–DS74
(`docs/design/screens/`).

## Summary

Pestaña *Surveillance* (`/patients/:id/surveillance`) que muestra el semáforo de la spec 007 con sus
razones expandibles, la exposición vigente, la decisión de aptitud del médico (nuevo
`DiagnosticReport` con códigos locales, vigencia ligada al examen ocupacional y restricciones de
una lista cerrada) y la tabla de 6 exámenes. Un hook `useFitness` reutiliza las cachés de la ficha
y agrega lecturas de un resultado; alimenta también el punto de color de la pestaña y el semáforo
compacto de *Overview*. Un seed idempotente crea 3 trabajadores de prueba con los nombres de los
diseños. El spike confirmó crear, buscar y anular la decisión en 0,2–0,3 s (research R1).

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24 (scripts)

**Primary Dependencies**: Mantine 9, React Router 8, TanStack Query, dayjs; sin dependencias nuevas

**Storage**: servidor FHIR (HAPI del challenge) vía el proxy `/api/fhir`; solo la decisión se guarda

**Testing**: Vitest (dominio, builders, mappers); validación de UI con quickstart.md en el navegador

**Target Platform**: navegador (Vercel) + scripts Node

**Project Type**: SPA web con proxy

**Performance Goals**: secciones sin semáforo visibles en < 2 s; semáforo ~13–18 s la primera vez,
inmediato con la ficha ya cargada; guardar la decisión < 1 s (spike 0,17 s)

**Constraints**: semáforo nunca con datos parciales ni guardado; búsquedas acotadas; textos en
inglés sin género; ancho 375 px usable

**Scale/Scope**: 1 pestaña, 1 diálogo, 2 componentes compartidos (semáforo completo y compacto),
1 seed con 3 trabajadores

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Challenge First | El semáforo explicable y la decisión médica son el núcleo del challenge |
| II. FHIR R4 | `DiagnosticReport` estándar con `conclusionCode`, `effectivePeriod`, `performer`; CodeSystems locales (`fitness-decision`, `fitness-restriction`, código `fitness-decision` en `altitude-surveillance`) y extensión `fitness-light-at-decision` documentados en `docs/fhir-profiles.md` (R1) |
| III. Secretos | Todo por el proxy; el seed usa el cliente de scripts |
| IV. Reglas puras | `validateDecision`, `decisionView` (vigencia, diferencia, "before the last evaluation") y `examRows` en `src/domain/` con tests; builder de la decisión en `src/fhir/` con tests |
| V. Apoyo a la decisión | Semáforo calculado al mostrar y nunca guardado; la decisión es explícita del clínico y se muestra sin reemplazarlo; disclaimer siempre visible; sin color con datos parciales o en error |
| VI. Privacidad | Datos ficticios; la anulación de la decisión genera `AuditEvent` (spec 005); recursos con etiqueta |
| VII. Rendimiento | Cachés de la ficha reutilizadas, lecturas de un resultado en paralelo, cada sección con su estado; la lista de pacientes no calcula el semáforo; la caché se actualiza con la respuesta del POST |
| VIII. Simplicidad | Sin dependencias; un solo hook para pestaña, punto y compacto |

**Resultado:** sin violaciones. Re-evaluado tras el diseño: sin cambios.

## Project Structure

### Documentation (this feature)

```text
specs/008-surveillance-tab/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/
│   ├── fhir-interactions.md   # lecturas nuevas, decisión (crear, buscar, anular), seed
│   └── ui-routes.md           # pestaña, estados, diálogo, compacto
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/domain/
├── fitnessDecision.ts (+ test)   # tipos, validateDecision, decisionView, differsFromLight
└── examRows.ts (+ test)          # filas de la tabla de exámenes

src/fhir/
├── profiles.ts                   # + FITNESS_DECISION_SYSTEM, FITNESS_RESTRICTION_SYSTEM, LIGHT_AT_DECISION_EXT, código fitness-decision
├── fitnessDecision.ts (+ test)   # buildDecision, decisionsParams, readDecision
├── fitnessSearch.ts              # + ecg, psqi
├── seedSurveillance.ts (+ test)  # datos de los 3 trabajadores y sus bundles
└── fitnessSnapshot.ts            # acepta ítems de medicamentos con concepto

src/features/surveillance/
├── api.ts                        # useFitness, useDecisions, useRecordDecision, useAnnulDecision
├── SurveillanceTab.tsx           # disposición DS67 y estados (no inscrito, archivado)
├── FitnessPanel.tsx              # semáforo completo (DS68, DS69) y compacto (DS70)
├── DecisionCard.tsx              # DS71
├── RecordDecisionDialog.tsx      # DS73
├── ExamsTable.tsx                # DS72
└── labels.ts                     # textos de UI (colores, "Needed for", restricciones)

src/features/patients/ChartTabs.tsx, OverviewTab.tsx, src/app/routes.tsx   # pestaña, punto, compacto
src/features/chart/api.ts, src/domain/medications.ts                       # concepto del medicamento

scripts/seed-surveillance.mts, scripts/spikes/decision-spike.mts
```

**Structure Decision**: feature nueva `src/features/surveillance/` con su api; lógica pura en
`src/domain/`; builders y parámetros en `src/fhir/`, como en las specs 005 y 006.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
