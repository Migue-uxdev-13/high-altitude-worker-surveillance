# Vigilancia de salud para trabajadores mineros en gran altitud

Aplicación web FHIR R4 para la vigilancia de la salud de trabajadores mineros expuestos a gran
altitud, desarrollada para el Medblocks FHIR App Challenge. Es una herramienta de **apoyo a la
decisión clínica, no de diagnóstico**: el semáforo de riesgo orienta al profesional, que decide.

**Stack:** React 19 + TypeScript + Vite · Mantine · TanStack Query · React Router · Vitest ·
despliegue en Vercel.

> **Aviso:** este proyecto usa **únicamente datos ficticios o sintéticos** (Synthea y datos
> semilla propios). Nunca cargar datos reales de pacientes.

## Requisitos

- Node 24 y npm.
- Acceso a un servidor FHIR R4 del challenge (URL base y token).

## Ejecución local

```bash
npm ci
cp .env.example .env.local   # en PowerShell: Copy-Item .env.example .env.local
# editar .env.local y completar FHIR_BASE_URL (p. ej. https://<servidor>/fhir/<tenant>) y FHIR_TOKEN
npm run dev
```

Abrir <http://localhost:5173>: la página de verificación muestra el total de pacientes del
servidor. Las búsquedas por paciente (Observation, Condition) pueden tardar de 10 a 25 s.

## Scripts

| Script | Descripción |
|---|---|
| `npm run dev` | SPA + proxy `/api/fhir` (lee `.env.local`) |
| `npm run build` | Typecheck y build de producción en `dist/` |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | ESLint |
| `npm test` | Pruebas con Vitest |
| `npm run validate-codes` | Valida el catálogo `src/fhir/codes.ts` contra tx.fhir.org |
| `npm run spike:delete` | Experimentos de eliminación (limpia por tag) |
| `npm run spike:latency` | Tiempos de búsqueda; con `-- --via-proxy http://localhost:5173/api/fhir` mide también el costo del proxy |

Detalle de entradas, salidas y códigos de salida en
[specs/001-foundations/contracts/cli-scripts.md](specs/001-foundations/contracts/cli-scripts.md).

## Arquitectura del proxy

```
Navegador ──► /api/fhir/* ──► Función Vercel (api/fhir.ts)      ──┐
                              Plugin Vite en dev                 ├─► server/fhirProxy.ts ──► Servidor FHIR
                              (server/viteFhirProxyPlugin.ts)  ──┘   (+ Bearer token)
```

La función de Vercel y el plugin de desarrollo comparten `server/fhirProxy.ts`, que agrega el
token `Authorization: Bearer`, aplica el tiempo límite (`FHIR_TIMEOUT_MS`) y reescribe las URLs
absolutas de las respuestas (`Bundle.link`, `fullUrl`) para que apunten al proxy. **El token
nunca llega al navegador**: `FHIR_TOKEN` no lleva prefijo `VITE_`.

Hallazgos técnicos (eliminación, latencia, costo del proxy) en
[docs/spikes/001-delete-and-latency.md](docs/spikes/001-delete-and-latency.md).

## Despliegue

Integración Git de Vercel: cada push genera un despliegue (Preview en ramas y PR, Production
en `main`). Definir las variables `FHIR_BASE_URL` y `FHIR_TOKEN` en los entornos **Production**
y **Preview**. El build ejecuta `scripts/check-secrets.mjs` sobre `dist/` y **falla si el token
o la URL del servidor aparecen en el bundle público**.

## Flujo de trabajo

- Se usa [Spec Kit](https://github.com/github/spec-kit): `specify` → `clarify` → `plan` →
  `tasks` → `analyze` → `implement`.
- Una rama por spec (`NNN-nombre`), integrada mediante PR a `main`.
- `main` está protegida: la CI (`ci`: typecheck, lint, test, build y check-secrets) es
  obligatoria y no hay push directo.

## Documentación

- [docs/PLAN.md](docs/PLAN.md): decisiones, fases e hitos.
- [docs/INFORMATION-ARCHITECTURE.md](docs/INFORMATION-ARCHITECTURE.md): pantallas, rutas y flujos.
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md): tokens y componentes.
- [.specify/memory/constitution.md](.specify/memory/constitution.md): principios y quality gates.
- [specs/001-foundations/](specs/001-foundations/): spec, plan, tareas y quickstart de la base técnica.
