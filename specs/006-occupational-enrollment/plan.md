# Implementation Plan: Datos ocupacionales e inscripción en vigilancia

**Branch**: `006-occupational-enrollment` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-occupational-enrollment/spec.md`

## Summary

Fase 5 del Hito B. Permite al clínico inscribir a un trabajador adulto en vigilancia, cambiarlo de
faena, terminar su exposición y ver dónde está inscrito: en el encabezado, en *Overview*, en la
lista de pacientes, en *Worksites* y en la Home. Empresas y faenas vienen de un seed ficticio e
idempotente.

La asignación es una Observation estilo ODH (LOINC 11341-5) con la faena en `focus`. El spike 006
(research R1–R5) confirmó cuatro cosas:
- **vigente** = periodo sin fin, que se busca con `date=gt{hoy}`;
- contar los inscritos de una faena con `focus` tarda 0,18 s;
- las transacciones de inscripción y de cambio de faena (con `If-Match`) tardan 0,2 s;
- `_include` tarda 10,6 s, así que los pacientes y las empresas se leen por id.

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24

**Primary Dependencies**: las existentes (Mantine 9, React Router 8, TanStack Query, dayjs,
`@types/fhir`). Sin dependencias nuevas

**Storage**: servidor FHIR del challenge vía proxy (Organization, Location, Observation, Patient);
seed por script con `tsx`

**Testing**: Vitest para lógica pura (asignación vigente, cierre de periodos, edad a una fecha,
extrema, validación del formulario) y builders (seed, transacciones de inscripción, cambio y
término); UI con `quickstart.md`; spike `enrollment-spike.mts` reutilizable

**Target Platform**: SPA en navegadores modernos; Vercel

**Project Type**: aplicación web (estructura de las specs 001–005)

**Performance Goals**: filas de la lista sin cambio de tiempo (SC-005); vigente de un paciente
< 0,5 s; inscripción ≈ 0,3 s; *Worksites* < 1 s en el caso normal

**Constraints**: ~1 s por resultado en búsquedas y pausas al azar (D23); `_include` lento; `If-Match`
en toda edición (constitución II)

**Scale/Scope**: 2 rutas nuevas, 3 diálogos, 1 sección, 1 badge, 1 columna, 1 tarjeta; 2 LOINC
nuevos; 4 CodeSystems locales; 1 extensión local; 1 script de seed

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación | Estado |
|---|---|---|
| I. Challenge First | Hito B, Fase 5; el Hito A y la Fase 4 no se degradan (FR-019, `e2e:patients`) | ✅ |
| II. FHIR R4 Conformance | Organization, Location (`position.altitude`), Observation estilo ODH sin declarar conformidad (§B); `focus` estándar; LOINC 11341-5 y 74159-5 al catálogo y `validate-codes`; CodeSystems y extensión local con URL canónica en `docs/fhir-profiles.md`; edición con `If-Match` | ✅ |
| III. Secrets | Sin cambios en el proxy; el seed y el spike usan `lib.ts` (no imprimen token ni URL) | ✅ |
| IV. Pure, tested functions | Vigente, cierre, edad a una fecha, extrema y validación en `src/domain/`; builders en `src/fhir/`, con tests | ✅ |
| V. Decision support | Sin semáforo; la marca extrema y el aviso SEREMI son informativos y no bloquean | N/A |
| VI. Privacy & Auditability | Solo datos ficticios (seed con nombres y RUT inventados); `meta.tag` `seed`/`app`; sin auditoría (no es archivar/restaurar/anular/eliminar) | ✅ |
| VII. Performance-resilient UX | Columna, sección, conteos y tarjeta con estado propio; consultas de 0–1 resultado en paralelo; cachés actualizadas con la respuesta (conteos ajustados, R6) | ✅ |
| VIII. Simplicity | Sin dependencias; un recurso por asignación; faenas de solo lectura | ✅ |

**Post-diseño (re-check):** sin violaciones. Sin entradas en Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/006-occupational-enrollment/
├── plan.md · research.md · data-model.md · quickstart.md
├── contracts/
│   ├── fhir-interactions.md   # Escrituras, lecturas, claves de caché y su actualización
│   └── ui-routes.md           # Rutas, componentes nuevos y cambios en pantallas existentes
├── checklists/requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
scripts/
├── seed-worksites.mts               # NUEVO: npm run seed:worksites (R4)
└── spikes/enrollment-spike.mts      # NUEVO: npm run spike:enrollment
src/
├── domain/
│   ├── occupational.ts (+ .test.ts)  # NUEVO: vigente, historial, extrema, elegibilidad, validación
│   └── evaluationForm.ts             # mensaje de Framingham con el paso de cada dato (R8)
├── fhir/
│   ├── codes.ts                      # + 11341-5, 74159-5
│   ├── profiles.ts                   # + CodeSystems, extensión e identificadores (R7)
│   ├── occupationalSearch.ts (+ .test.ts)   # NUEVO: parámetros de R5
│   ├── assignmentTransactions.ts (+ .test.ts) # NUEVO: inscribir, cambiar, terminar
│   └── seedWorksites.ts (+ .test.ts)          # NUEVO: datos y transacción del seed
├── features/
│   ├── occupational/                 # NUEVO
│   │   ├── api.ts                    # keys, queries, mutaciones, ajustes de caché
│   │   ├── ExposureSection.tsx · SurveillanceBadge.tsx · WorksiteSelect.tsx
│   │   ├── EnrollDialog.tsx · ChangeWorksiteDialog.tsx · EndExposureDialog.tsx
│   │   └── WorksitesPage.tsx · WorksiteDetailPage.tsx
│   ├── patients/                     # PatientHeader (badge, Enroll), PatientsTable (columna), OverviewTab (sección)
│   ├── home/HomePage.tsx             # tarjeta Worksites
│   └── chart/ … (sin cambios)
├── app/routes.tsx · AppShell.tsx     # /worksites, /worksites/:id; navegación DS57
docs/
├── fhir-profiles.md · fhir-modeling-decisions.md (§B actualizado) · INFORMATION-ARCHITECTURE.md · HANDOFF.md
```

**Structure Decision**: módulo propio `src/features/occupational/` (lo reutilizará la Fase 6 para el
semáforo); reglas en `src/domain/occupational.ts`; builders y parámetros en `src/fhir/`; el seed como
script con su builder testeable en `src/fhir/seedWorksites.ts`.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
