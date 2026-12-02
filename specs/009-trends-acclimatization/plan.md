# Implementation Plan: Tendencias y pestaña Acclimatization

**Branch**: `009-trends-acclimatization` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-trends-acclimatization/spec.md` y diseños DS75–DS80
(`docs/design/screens/`). Decisiones de la evaluación: mandan los textos de la app; *Trends*
colapsada con carga diferida de cada serie; tabla compacta por subida; orden llegada → 24 h → 48 h
también en mobile; *New acclimatization control* solo en la subida en curso.

## Summary

Segunda parte de la Fase 7. En *Surveillance*, una sección *Trends* que parte cerrada con cuatro
filas de resumen (Hb, PA, IMC, SpO₂) armadas con las cachés del semáforo más una cuenta por tema;
al abrir una fila se piden sus 20 mediciones más recientes y se dibuja un gráfico de línea de poca
tinta con los cortes del motor (Recharts, cargado en diferido). Nueva pestaña *Acclimatization*
con una tabla compacta por subida (llegada · 24 h · 48 h), la alerta "Descend or treat" como regla
pura, el indicador rojo en la pestaña y *New acclimatization control* que abre el asistente con el
tipo sugerido. Spike: cuentas 0,12–0,35 s, series < 1 s, 9 lecturas por encuentro 0,39 s
(research R2, R3, R5).

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24 (scripts)

**Primary Dependencies**: Mantine 9, React Router 8, TanStack Query, dayjs; **nueva: Recharts 3**
(en el stack de la constitución, research R1)

**Storage**: servidor FHIR (HAPI del challenge) vía el proxy `/api/fhir`; solo lectura (la
aclimatación se registra con el asistente de la spec 005)

**Testing**: Vitest (dominio y mappers, tablas de casos); validación de UI con quickstart.md en el
navegador

**Target Platform**: navegador (Vercel) + scripts Node

**Project Type**: SPA web con proxy

**Performance Goals**: con *Trends* cerrada, 0 series pedidas y 4 cuentas (< 0,5 s); cada serie
< 10 s (spike < 1 s); pestaña *Acclimatization* < 2 s con la lista de evaluaciones en caché

**Constraints**: tendencias y aclimatación nunca cambian ni guardan el semáforo; búsquedas
acotadas (20 por serie, 3 de un resultado por control); textos en inglés sin género; 375 px usable;
Recharts no se descarga hasta abrir una fila

**Scale/Scope**: 1 sección, 1 pestaña, 1 componente de gráfico, 3 funciones puras de aclimatación,
1 de puntos de tendencia; sin escrituras nuevas

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Challenge First | Tendencia de Hb y alerta de Lake Louise son parte de la aceptación del PLAN (Fase 7) |
| II. FHIR R4 | Solo lecturas de `Observation` y `Encounter` estándar con los códigos del catálogo; sin códigos nuevos |
| III. Secretos | Todo por el proxy; el spike usa el cliente de scripts sin imprimir el token |
| IV. Reglas puras | `trendPoints`, `trendSummary`, `groupAscents`, `descendAlert`, `ascentAlert`, `tabIndicator` y `suggestedControlType` en `src/domain/` con tests de bordes; cortes compartidos con el motor |
| V. Apoyo a la decisión | Ni las tendencias ni la alerta tocan el semáforo (FR-006, FR-012); notas visibles que lo dicen |
| VI. Privacidad | Datos ficticios; sin escrituras |
| VII. Rendimiento | Series diferidas por fila; aclimatación diferida por subida; reutiliza cachés de la ficha y del semáforo; Recharts con `React.lazy` |
| VIII. Simplicidad | Una dependencia del stack (R1); sin capas nuevas: hooks en la api de la feature, como en 008 |

**Resultado:** sin violaciones. Re-evaluado tras el diseño: sin cambios.

## Project Structure

### Documentation (this feature)

```text
specs/009-trends-acclimatization/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/
│   ├── fhir-interactions.md   # cuentas, series, lecturas por control
│   └── ui-routes.md           # sección Trends, pestaña, indicador, asistente con ?type
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/domain/
├── fitness/thresholds.ts         # cortes exportados (Hb por sexo, PA, IMC), usados por rules.ts y trends
├── trends.ts (+ test)            # trendPoints, trendSummary, cutoffsFor, markOf
└── acclimatization.ts (+ test)   # controlFrom, groupAscents, descendAlert, ascentAlert, tabIndicator, suggestedControlType

src/fhir/
└── trendSearch.ts (+ test)       # trendCountParams, trendSeriesFilter, controlReadParams

src/features/trends/
├── api.ts                        # useTrendCount, useTrendSeries
├── TrendsSection.tsx             # DS75: tarjeta, filas, estados por fila
├── TrendChart.tsx                # DS76 (lazy): Recharts, cortes, rombo, tooltip
├── TrendDataTable.tsx            # "Show data table"
└── labels.ts

src/features/acclimatization/
├── api.ts                        # useAscents, useControlValues
├── AcclimatizationTab.tsx        # DS78–DS80: estados, subidas, Previous ascents
├── AscentTable.tsx               # tabla compacta (escritorio) y tarjetas (mobile)
├── acclimatization.css
└── labels.ts

src/features/surveillance/SurveillanceTab.tsx   # + <TrendsSection> al final
src/features/patients/ChartTabs.tsx             # + pestaña Acclimatization e indicador
src/features/evaluations/wizard/EvaluationWizardPage.tsx  # tipo inicial desde ?type
src/app/routes.tsx                              # + acclimatization
src/theme.ts                                    # tokens chart-series-1/2 y chart-cutoff

scripts/spikes/trends-spike.mts (npm run spike:trends)
```

**Structure Decision**: dos features nuevas (`trends`, `acclimatization`) con su api; lógica pura
en `src/domain/`; parámetros en `src/fhir/`, como en las specs 005–008. *Trends* vive como sección
de *Surveillance* pero en su propia carpeta para que el gráfico (lazy) quede aislado.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
