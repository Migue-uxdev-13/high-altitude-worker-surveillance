# Implementation Plan: Fundaciones (acceso seguro al servidor FHIR, calidad y despliegue)

**Branch**: `001-foundations` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-foundations/spec.md`

## Summary

Crear el esqueleto de la SPA (React + TypeScript + Vite) y la infraestructura que todas las
specs siguientes necesitan:

- un **proxy FHIR** cuyo núcleo es una función pura `Request → Response`, publicada como función
  serverless de Vercel (`api/fhir.ts`) y montada en el servidor de desarrollo de Vite con un
  plugin, para que en local no se necesite cuenta de Vercel;
- un **cliente FHIR** tipado (`src/fhir/client.ts`) con errores derivados de `OperationOutcome`;
- una **página de verificación** con el total de pacientes;
- **CI** en GitHub Actions y **despliegue** por la integración Git de Vercel;
- un **catálogo único de códigos** y su validador contra `tx.fhir.org` (soporta LOINC, SNOMED,
  RxNorm y ATC, verificado el 2026-11-30);
- **scripts de spike** (eliminación y latencia) que dejan su evidencia en `docs/spikes/`.

## Technical Context

**Language/Version**: TypeScript 5.x (`strict`), Node.js 24 LTS (local: v24.22.1; Vercel: 24.x)

**Primary Dependencies**: React 19, Vite, Mantine (última estable), React Router, TanStack
Query, `@types/fhir`. Desarrollo: Vitest, ESLint (flat config + typescript-eslint), Prettier,
`tsx` (scripts). react-hook-form, zod y Recharts se instalan en las specs que los usan
(principio VIII).

**Storage**: N/A (los datos viven en el servidor FHIR del challenge)

**Testing**: Vitest. El proxy y el cliente reciben `fetch` inyectado, así que los tests usan
dobles en memoria, sin servidor real ni librerías de mocking de red.

**Target Platform**: navegadores modernos (SPA estática) + función serverless Node en Vercel

**Project Type**: aplicación web (SPA + una función serverless en el mismo repositorio)

**Performance Goals**: la página de verificación muestra el resultado en cuanto responde el
servidor; el proxy agrega menos de 100 ms sobre el tiempo del servidor (medido con
`npm run spike:latency -- --via-proxy`).

**Constraints**:
- El token nunca sale del servidor (principio III); el build de Vercel falla si aparece en
  `dist/`.
- Las búsquedas del servidor tardan de 10 a 40 s (medición previa): `maxDuration` de la función
  se fija con la nueva medición (FR-008), inicialmente 60 s.
- Métodos permitidos: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.

**Scale/Scope**: 1 función serverless, 1 página técnica, ~5 scripts, decenas de usuarios como
máximo (demo del challenge).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación en esta spec | Estado |
|---|---|---|
| I. Challenge First | Spec del Hito A, Fase 0; no incluye nada del Hito B | ✅ |
| II. FHIR R4 Conformance | Catálogo único de códigos con equivalentes; validación contra `tx.fhir.org`; el cliente usa `If-Match` y `If-None-Exist` | ✅ |
| III. Secrets Never Reach the Client | Token solo en el proxy; sin variables `VITE_` secretas; chequeo de secretos en el build; reescritura de URLs absolutas | ✅ |
| IV. Pure, Tested Functions | Núcleo del proxy y mapeo de errores como funciones puras con tests; cliente con `fetch` inyectado | ✅ |
| V. Decision Support | No aplica (sin reglas clínicas) | N/A |
| VI. Privacy & Auditability | El spike usa solo recursos de prueba con `meta.tag` y los elimina | ✅ |
| VII. Performance-Resilient UX | Error de *timeout* distinguible; la página muestra el tiempo y ofrece reintento | ✅ |
| VIII. Simplicity & Speed | Sin backend propio ni base de datos; dependencias de formularios y gráficos diferidas; un plugin de Vite de ~40 líneas en lugar de exigir `vercel dev` | ✅ |

**Post-diseño (re-check):** el diseño de la Fase 1 no introduce violaciones. Sin entradas en
Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-foundations/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones técnicas
├── data-model.md        # Fase 1: entidades (petición, error tipado, catálogo, validación, experimento)
├── quickstart.md        # Fase 1: guía de validación de punta a punta
├── contracts/
│   ├── fhir-proxy.md        # Contrato HTTP del proxy /api/fhir/*
│   ├── fhir-client.md       # API pública del cliente FHIR y sus errores
│   └── cli-scripts.md       # validate-codes, check-secrets, spikes
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
api/
└── fhir.ts                    # Entrada Vercel: adapta Request → handleFhirProxy
server/
├── fhirProxy.ts               # Núcleo puro del proxy (Request, env, fetch) → Response
├── fhirProxy.test.ts
└── viteFhirProxyPlugin.ts     # Monta el mismo núcleo en el dev server de Vite (/api/fhir)
src/
├── main.tsx
├── app/
│   ├── App.tsx                # MantineProvider + QueryClientProvider + Router
│   └── routes.tsx
├── fhir/
│   ├── client.ts              # read, search, nextPage, create, update, transaction, remove
│   ├── client.test.ts
│   ├── errors.ts              # FhirError + toFhirError(Response)
│   ├── errors.test.ts
│   ├── codes.ts               # Catálogo único de códigos (conceptos + equivalentes)
│   └── codes.test.ts          # Integridad del catálogo (sin duplicados, sistemas conocidos)
└── features/
    └── verification/
        └── VerificationPage.tsx
scripts/
├── validate-codes.ts          # Valida src/fhir/codes.ts contra tx.fhir.org
├── check-secrets.mjs          # Falla si el token o la URL base aparecen en dist/
└── spikes/
    ├── delete-spike.ts        # Experimentos de eliminación con limpieza por tag
    └── latency.ts             # 5 consultas × 3 repeticiones → mediana y máximo
docs/spikes/
└── 001-delete-and-latency.md  # Evidencia y decisiones resultantes
.github/workflows/ci.yml       # typecheck · lint · test · build · check-secrets (patrón)
vercel.json                    # rewrites (/api/fhir/* y SPA), maxDuration, buildCommand
vite.config.ts · tsconfig*.json · eslint.config.js · .prettierrc · package.json
.env.example · README.md
```

**Structure Decision**: proyecto único (SPA + carpeta `api/` de Vercel). El núcleo del proxy
vive en `server/` para que lo compartan la función de Vercel, el plugin de desarrollo y los
tests. `src/fhir/` concentra todo lo FHIR del cliente, como define `docs/PLAN.md` §3.2.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
