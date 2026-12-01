# Implementation Plan: Ficha clínica del paciente

**Branch**: `003-patient-chart` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-patient-chart/spec.md`

## Summary

Reemplazar el texto provisional de la página del paciente por el resumen clínico de solo lectura
del Hito A, con tres secciones (*Vital signs*, *Active conditions* y *Active medications*). Cada
sección tiene su propia consulta y sus propios estados.

El spike 003 (research R1) cambió el enfoque de los signos vitales:
- una búsqueda que devuelve 0 o 1 recurso responde en 0,1–0,4 s, y con 2 o más tarda unos 10 s;
- por eso el último valor de cada concepto se obtiene con **10 búsquedas `_count=1` en paralelo**
  (0,4 s en total) en lugar de una búsqueda combinada (15–27 s, incompleta);
- el historial se pide solo al abrirlo, en páginas de 10.

Condiciones, medicamentos e historial usan la búsqueda por posición de la lista de pacientes
(PLAN D23): conteo + una búsqueda `_count=1&_offset=k` por fila en paralelo (< 0,5 s medido),
extraída a un helper reutilizable `src/fhir/offsetSearch.ts`. Todas las lecturas se duplican a los
2 s. Las reglas
quedan en funciones puras con tests sobre fixtures reales de Synthea:
- último valor, PA, IMC calculado, antigüedad y unidades;
- clasificación enfermedad/hallazgo con 4 excepciones SNOMED;
- unión de medicamentos.

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24

**Primary Dependencies**: las existentes (Mantine 9, React Router, TanStack Query, `@types/fhir`,
dayjs). Sin dependencias nuevas

**Storage**: servidor FHIR del challenge vía proxy (solo lectura)

**Testing**: Vitest (lógica pura y builders de búsqueda, con fixtures de Synthea); UI con
`quickstart.md` contra el servidor real

**Target Platform**: SPA en navegadores modernos; Vercel

**Project Type**: aplicación web (misma estructura que las specs 001 y 002)

**Performance Goals**: encabezado < 2 s; cada sección < 1 s en el caso normal (las pausas al azar
las cubre la duplicación); reapertura desde caché < 1 s

**Constraints**: ~1 s por resultado en búsquedas normales y ~7 % de pausas de 10–24 s (PLAN D23);
tope de 50 filas por sección; timeout del proxy 55 s; sin `$lastn`

**Scale/Scope**: 1 pantalla ampliada, 1 modal, 3 secciones, 3 módulos de dominio + 1 de búsqueda,
4 códigos nuevos en el catálogo

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación | Estado |
|---|---|---|
| I. Challenge First | Hito A, Fase 2; completa el Hito A. Sin semáforo ni reglas del Hito B | ✅ |
| II. FHIR R4 Conformance | Lectura de Observation (perfil Vital Signs), Condition, MedicationRequest y MedicationStatement estándar; búsqueda por conjuntos de equivalentes (`codesFor`); 4 códigos SNOMED nuevos en el catálogo + `validate-codes` | ✅ |
| III. Secrets | Sin cambios en el proxy; fixtures sin URL base ni token (verificado) | ✅ |
| IV. Pure, tested functions | `vitals.ts`, `conditions.ts`, `medications.ts` en `src/domain/` y `chartSearch.ts` en `src/fhir/`, con tests table-driven y bordes; el IMC lleva la fuente (`sourceId`) | ✅ |
| V. Decision support | No hay semáforo. La marca "Over 12 months old" es informativa, no una regla clínica | N/A |
| VI. Privacy & Auditability | Solo lectura; sin escrituras ni auditoría nueva; fixtures sintéticos de Synthea | ✅ |
| VII. Performance-resilient UX | Secciones en paralelo con estado propio, aviso de lentitud, *Retry* por sección, caché TanStack, consultas por paciente y código | ✅ |
| VIII. Simplicity | Sin dependencias; una consulta por sección; historial como lista; no se resuelven `Medication` referenciados | ✅ |

**Post-diseño (re-check):** sin violaciones. Sin entradas en Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/003-patient-chart/
├── plan.md · research.md · data-model.md · quickstart.md
├── contracts/
│   ├── fhir-interactions.md   # Búsquedas por sección y claves de caché
│   └── ui-components.md       # Composición, SectionCard, VitalTile, modal, secciones
├── checklists/requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── components/
│   └── SectionCard.tsx            # NUEVO: tarjeta de sección con estados (SectionCard.md)
├── domain/
│   ├── vitals.ts (+ .test.ts)      # NUEVO: lecturas, último valor, PA, IMC, antigüedad, unidades
│   ├── conditions.ts (+ .test.ts)  # NUEVO: classifyCondition, groupConditions, nombre sin etiqueta
│   └── medications.ts (+ .test.ts) # NUEVO: activeMedications
├── fhir/
│   ├── codes.ts                    # + 4 condiciones SNOMED (excepciones)
│   ├── chartSearch.ts (+ .test.ts) # NUEVO: parámetros de búsqueda de la ficha
│   ├── offsetSearch.ts (+ .test.ts) # NUEVO: conteo + búsquedas _count=1&_offset=k (R6b)
│   └── __fixtures__/
│       ├── synthea-vitals.json · synthea-conditions.json · synthea-medication-requests.json  # NUEVOS
├── features/
│   ├── chart/                      # NUEVO
│   │   ├── api.ts                  # chartKeys + useVitalsLatest, useVitalHistory, useConditions, useMedications
│   │   ├── ClinicalSummary.tsx     # composición DS29
│   │   ├── VitalSignsSection.tsx · VitalTile.tsx · VitalHistoryModal.tsx
│   │   ├── ConditionsSection.tsx
│   │   └── MedicationsSection.tsx
│   └── patients/
│       ├── PatientPage.tsx         # reemplaza el texto provisional por <ClinicalSummary />
│       └── api.ts                  # fetchList usa offsetSearch; useDeletePatient quita chartKeys.all(id)
scripts/spikes/
├── chart-latency.mts               # NUEVO (npm run spike:chart)
├── chart-data-survey.mts           # NUEVO (npm run spike:chart-survey)
└── lib.ts                          # + opción headers (Cache-Control)
```

**Structure Decision**: se sigue `docs/PLAN.md` §3.2:
- las reglas van en `src/domain/` y operan sobre recursos FHIR tipados, sin I/O;
- los parámetros de búsqueda van en `src/fhir/`;
- la UI va en un módulo nuevo, `src/features/chart/`, porque crecerá con las pestañas del Hito B;
- `SectionCard` va en `src/components/` porque lo reutilizarán las pestañas *Surveillance* y
  *Acclimatization*.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
