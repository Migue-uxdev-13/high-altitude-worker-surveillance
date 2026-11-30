# Research: 001-foundations

Decisiones técnicas de la Fase 0. Cada una: **Decisión**, **Razón**, **Alternativas**.

## R1. Forma del proxy en Vercel

- **Decisión:** una sola función `api/fhir.ts` (runtime Node) que exporta handlers web estándar
  (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) y delega en `server/fhirProxy.ts`. `vercel.json`
  reescribe `/api/fhir/:path*` → `/api/fhir?path=:path*` y todo lo que no sea `/api/*` →
  `/index.html` (fallback de la SPA).
- **Razón:** el rewrite explícito es determinista y no depende del soporte de rutas *catch-all*
  fuera de Next.js. Los handlers con `Request`/`Response` estándar permiten probar el núcleo sin
  Vercel.
- **Alternativas:** `api/fhir/[...path].ts` (depende de convenciones de enrutado menos
  documentadas para Vite); Edge runtime (límites de duración más cortos, inadecuado para
  búsquedas de 40 s); backend propio (viola el principio VIII).

## R2. Desarrollo local sin cuenta de Vercel

- **Decisión:** plugin de Vite (`server/viteFhirProxyPlugin.ts`) que, en `configureServer`,
  monta un middleware en `/api/fhir`, convierte la petición de Node a `Request`, llama al mismo
  `handleFhirProxy` y lee `FHIR_BASE_URL` y `FHIR_TOKEN` con `loadEnv` (sin prefijo, solo en el
  servidor de desarrollo).
- **Razón:** el mismo código corre en local y en Vercel; cumple SC-006 (correr en local en
  < 15 min sin crear cuentas). `vercel dev` queda como opción, no como requisito.
- **Alternativas:** `vercel dev` (exige login y vincular el proyecto); `server.proxy` de Vite
  (no reescribe los enlaces de paginación igual que producción, y divergiría del proxy real).

## R3. Tiempo límite de la función

- **Decisión:** `maxDuration: 60` en `vercel.json` para `api/fhir.ts`, ajustado tras la medición
  del spike (FR-008: máximo observado + margen). El proxy aborta la petición al servidor con un
  `AbortController` unos segundos antes del límite y responde `504` con `OperationOutcome`
  `code=timeout`, para que el cliente reciba un error tipado y no un corte genérico.
- **Razón:** la medición previa dio búsquedas de hasta 40 s. El límite máximo depende del plan de
  la cuenta de Vercel; se verifica al vincular el proyecto.
- **Alternativas:** dejar el valor por defecto (riesgo de cortes no controlados).

## R4. Reescritura de URLs absolutas

- **Decisión:** si la respuesta es JSON (`application/fhir+json` o `application/json`), el proxy
  reemplaza como texto toda ocurrencia de `FHIR_BASE_URL` (con y sin barra final, y su variante
  `http://`, que HAPI declara en `implementation.url`) por `/api/fhir`. Las cabeceras `Location`
  y `Content-Location` reciben el mismo tratamiento. Después se elimina toda ocurrencia restante
  del origen del host (`http(s)://{host}`), porque HAPI declara en el CapabilityStatement
  `implementation.url = http://{host}/fhir` (sin el tenant), y esa URL no coincide con la base.
  Las respuestas sin cuerpo se reenvían tal cual.
- **Razón:** cubre `Bundle.link`, `entry.fullUrl` y las cabeceras con una regla simple y
  testeable.
- **Alternativas:** recorrer el JSON y reescribir campos concretos (más código, mismo resultado).

## R5. Cliente FHIR y errores

- **Decisión:** funciones sobre `fetch` inyectable (`createFhirClient({ baseUrl, fetch })`),
  tipadas con `@types/fhir` (R4). `toFhirError` mapea:
  - `404` y `410` → `not-found`
  - `409` y `412` → `conflict`
  - `400` y `422` → `invalid` (mensaje desde `OperationOutcome.issue[].diagnostics` o
    `details.text`)
  - `504`, o `OperationOutcome` con `code=timeout` → `timeout`
  - `502` con `code=security` → `configuration`
  - `503` o error de red → `unavailable`
  - cualquier otro → `unknown`
- **Razón:** las specs 002 y 003 necesitan distinguir conflicto (recargar), inválido (mostrar
  mensaje) y timeout (reintentar). Inyectar `fetch` permite tests sin red.
- **Alternativas:** librerías cliente FHIR (`fhir-kit-client`, `fhirclient`): agregan peso y
  supuestos (SMART) que no se necesitan.

## R6. Catálogo de códigos y validación

- **Decisión:** `src/fhir/codes.ts` exporta conceptos `{ key, system, code, display, equivalents[], unit? }`.
  `scripts/validate-codes.ts` (ejecutado con `tsx`) llama a
  `https://tx.fhir.org/r4/CodeSystem/$lookup?system=…&code=…` de forma secuencial, con 200 ms
  entre llamadas y 1 reintento:
  - `200` → válido, con el `display` oficial (advierte si difiere del local);
  - `404` o `OperationOutcome` de "código no encontrado" → inválido;
  - red, `429` o `5xx` → no verificable.
  Termina con código 1 solo si hay inválidos.
- **Razón:** verificado el 2026-11-30: `tx.fhir.org` responde `200` para LOINC (2708-6), SNOMED
  (38341003), RxNorm (314076) y ATC (C09AA03), y `404` para un LOINC inexistente (9999-9).
- **Alternativas:** `$validate-code` (más verboso para el mismo fin); validación manual (no
  repetible).

## R7. Detección de secretos en el build

- **Decisión:** `scripts/check-secrets.mjs` recorre `dist/` y falla si encuentra el valor de
  `FHIR_TOKEN`, el de `FHIR_BASE_URL` o el patrón `fhir.medblocks.com`. En Vercel corre dentro de
  `buildCommand` (`npm run build && node scripts/check-secrets.mjs`), donde las variables
  existen. En la CI corre solo el chequeo por patrón, porque no hay secretos.
- **Razón:** cumple FR-016 y SC-002 en el entorno donde el riesgo es real.
- **Alternativas:** escáneres de secretos genéricos (no conocen el valor exacto del token).

## R8. CI y despliegue

- **Decisión:** GitHub Actions en `pull_request` y `push` a `main`, con Node 24 y `npm ci`, y
  luego `typecheck` (`tsc -b`), `lint`, `test` (Vitest), `build` y `check-secrets` por patrón.
  El despliegue lo hace la **integración Git de Vercel**: preview por PR y producción desde
  `main`, con las variables `FHIR_BASE_URL` y `FHIR_TOKEN` en Production y Preview.
- **Razón:** es lo estándar y no requiere tokens de Vercel en GitHub.
- **Alternativas:** desplegar desde Actions con la CLI de Vercel (más configuración y secretos).
- **Dependencia del usuario:** importar el repositorio en Vercel y cargar las variables (requiere
  su cuenta).

## R9. Spikes

- **Decisión:** scripts `tsx` que hablan directo con el servidor (Node, con `.env.local`, sin
  navegador).
  - `delete-spike.ts`: crea un Patient y una Observation con `meta.tag`
    `https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance|spike-001`; prueba en
    orden (a) `DELETE Patient`, (b) `DELETE Patient?_cascade=delete`, (c) transaction con
    `DELETE` explícitos desde `Patient/$everything`, (d) `$expunge` y (e) `GET _history`.
    Siempre limpia por tag en un bloque `finally`.
  - `latency.ts`: mide 5 consultas (Patient por id, `Patient?name`, `Observation?patient&code`,
    `Observation?patient&category=vital-signs`, `Condition?patient`) × 3 repeticiones, y
    reporta mediana y máximo en una tabla Markdown.
  - Los resultados se pegan en `docs/spikes/001-delete-and-latency.md` con su conclusión.
- **Razón:** evidencia reproducible (FR-021, FR-022); sin efectos residuales.

## R10. Etiqueta del proyecto (`meta.tag`)

- **Decisión:** `system = https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance`,
  con los códigos `app` (creado por la app), `seed` (datos de prueba) y `spike-001`.
- **Razón:** permite filtrar y limpiar por `_tag` (principio VI); el servidor soporta `_tag` en
  todos los recursos relevantes.
