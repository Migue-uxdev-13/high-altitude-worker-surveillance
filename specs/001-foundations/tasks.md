---

description: "Task list for 001-foundations"
---

# Tasks: Fundaciones (acceso seguro al servidor FHIR, calidad y despliegue)

**Input**: Design documents from `/specs/001-foundations/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: se incluyen. La spec los exige (FR-011, SC-007) y la constitución (principio IV)
requiere tests para el núcleo del proxy y el cliente FHIR. Se escriben antes de implementar.

**Organization**: tareas agrupadas por historia de usuario (US1–US4 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: historia de usuario (US1, US2, US3, US4)
- Rutas relativas a la raíz del repositorio (proyecto único, ver plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: inicializar el proyecto con el stack de la constitución.

- [X] T001 Inicializar el proyecto Vite (React + TypeScript) en la raíz sin sobrescribir `docs/`, `specs/`, `.specify/`, `.claude/` ni `.gitignore`; definir en `package.json` `"engines": { "node": ">=24" }`, `"type": "module"` y los scripts `dev`, `build`, `preview`, `typecheck` (`tsc -b`), `lint`, `format`, `test` (`vitest run`), `validate-codes`, `spike:delete` y `spike:latency` según [contracts/cli-scripts.md](./contracts/cli-scripts.md)
- [X] T002 Instalar dependencias: `@mantine/core`, `@mantine/hooks`, `react-router`, `@tanstack/react-query`; y de desarrollo `@types/fhir`, `vitest`, `tsx`, `eslint`, `typescript-eslint`, `prettier`, `@types/node`, en `package.json`
- [X] T003 [P] Configurar TypeScript `strict` con alias `@/` → `src/` en `tsconfig.json`, `tsconfig.app.json` y `tsconfig.node.json` (este último incluye `server/`, `api/`, `scripts/` y `vite.config.ts`)
- [X] T004 [P] Configurar ESLint (flat config + typescript-eslint + reglas de hooks de React) en `eslint.config.js` y Prettier en `.prettierrc`
- [X] T005 [P] Configurar Vitest (entorno `node` por defecto; alias `@/`) en `vitest.config.ts`
- [X] T006 [P] Crear `.env.example` con `FHIR_BASE_URL=`, `FHIR_TOKEN=` y `FHIR_TIMEOUT_MS=55000` comentados, sin valores reales ([data-model.md](./data-model.md) `ProxyEnv.FHIR_BASE_URL`, `ProxyEnv.FHIR_TOKEN`, `ProxyEnv.FHIR_TIMEOUT_MS`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: base que todas las historias necesitan.

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [X] T007 Crear el shell de la app: `src/main.tsx` y `src/app/App.tsx` con `MantineProvider` (tema base), `QueryClientProvider` (`staleTime` 5 min, `retry` 1) y router; definir rutas en `src/app/routes.tsx` con `/` → página de verificación (placeholder hasta US1)
- [X] T008 [P] Crear las constantes de etiqueta del proyecto (`PROJECT_TAG_SYSTEM`, códigos `app`, `seed` y `spike-001`, según research.md R10) en `src/fhir/tags.ts`

**Checkpoint**: `npm run dev`, `npm run typecheck`, `npm run lint` y `npm test` funcionan sobre el esqueleto vacío.

---

## Phase 3: User Story 1 - Acceso seguro al servidor FHIR (Priority: P1) 🎯 MVP

**Goal**: la app lee y escribe en el servidor FHIR a través de un proxy que agrega el token; el navegador nunca ve el token ni la URL base.

**Independent Test**: `npm run dev` → la página de verificación muestra el total de pacientes y el tiempo; en DevTools ninguna petición lleva `Authorization` y `link.next` empieza con `/api/fhir` (quickstart.md §1).

### Tests for User Story 1 ⚠️

> Escribir primero y verificar que fallan.

- [ ] T009 [P] [US1] Tests del núcleo del proxy con `fetch` falso en `server/fhirProxy.test.ts`. Cubrir:
  - los métodos permitidos y el `405` ([data-model.md](./data-model.md) `ProxyRequest.method`);
  - el rechazo de rutas con `://`, `..` o `/` inicial ([data-model.md](./data-model.md) `ProxyRequest.path`);
  - el filtrado de cabeceras de entrada y salida ([data-model.md](./data-model.md) `ProxyRequest.headers`, `ProxyResponse.headers`);
  - que el cuerpo se reenvía solo en POST, PUT y PATCH ([data-model.md](./data-model.md) `ProxyRequest.body`);
  - la reescritura de URLs absolutas en el cuerpo JSON, en `Location`, en la variante `http://` y del origen del host sin tenant, como `implementation.url` del CapabilityStatement ([data-model.md](./data-model.md) `ProxyResponse.body`);
  - que la query se reenvía intacta y sin el parámetro interno `path` ([data-model.md](./data-model.md) `ProxyRequest.search`);
  - las respuestas sin cuerpo;
  - los 6 errores propios del proxy de [contracts/fhir-proxy.md](./contracts/fhir-proxy.md) ([data-model.md](./data-model.md) `ProxyResponse.status`, `ProxyEnv.FHIR_TOKEN`, `ProxyEnv.FHIR_TIMEOUT_MS`);
  - que ningún mensaje contiene el token ni la URL base.
- [ ] T010 [P] [US1] Tests de `toFhirError` en `src/fhir/errors.test.ts`: cada status del mapeo de research.md R5 produce el `kind` correcto ([data-model.md](./data-model.md) `FhirError.kind`), con el mensaje extraído de `OperationOutcome.issue[].diagnostics` o `details.text` ([data-model.md](./data-model.md) `FhirError.message`), y el error de red da `unavailable`.
- [ ] T011 [P] [US1] Tests del cliente con `fetch` falso en `src/fhir/client.test.ts`. Cubrir:
  - `read` (devuelve el ETag);
  - `search` (separa `resources` e `included`; expone `total` y `nextUrl`);
  - `nextPage` (`null` sin `next`);
  - `create` con `If-None-Exist` (`created` true para 201 y false para 200);
  - `update` con `If-Match`;
  - `transaction` (POST a la raíz);
  - `remove`;
  - las cabeceras `Accept` y `Content-Type`;
  - que un `AbortError` se propaga sin convertirse en `FhirError`.
  Todo según [contracts/fhir-client.md](./contracts/fhir-client.md).

### Implementation for User Story 1

- [ ] T012 [US1] Implementar `handleFhirProxy(request: Request, env: ProxyEnv, fetchImpl = fetch): Promise<Response>` en `server/fhirProxy.ts`, según [contracts/fhir-proxy.md](./contracts/fhir-proxy.md) y research.md R3/R4. Incluye:
  - validación de método y ruta ([data-model.md](./data-model.md) `ProxyRequest.method`, `ProxyRequest.path`);
  - lista blanca de cabeceras ([data-model.md](./data-model.md) `ProxyRequest.headers`, `ProxyResponse.headers`);
  - `AbortController` con `FHIR_TIMEOUT_MS` ([data-model.md](./data-model.md) `ProxyEnv.FHIR_TIMEOUT_MS`);
  - reenvío de la query sin cambios, salvo el parámetro interno `path` ([data-model.md](./data-model.md) `ProxyRequest.search`);
  - los errores propios del proxy con su status y `OperationOutcome` (405, 400, 502, 504, 503), incluido el mapeo de 401/403 a 502 `security` ([data-model.md](./data-model.md) `ProxyResponse.status`, `ProxyEnv.FHIR_BASE_URL`, `ProxyEnv.FHIR_TOKEN`);
  - reescritura de la URL base y del origen del host ([data-model.md](./data-model.md) `ProxyResponse.body`).
  Hace pasar T009.
- [ ] T013 [US1] Crear la función de Vercel `api/fhir.ts`: exporta `GET`, `POST`, `PUT`, `PATCH` y `DELETE`, toma `path` del query param que agrega el rewrite y lo elimina antes de reenviar, lee `process.env` y delega en `handleFhirProxy` (depende de T012)
- [ ] T014 [US1] Crear `vercel.json` con estos rewrites, `"functions": { "api/fhir.ts": { "maxDuration": 60 } }` y `framework: vite` (research.md R1, R3). `/api/fhir` sin ruta llega directo a la función, sin rewrite:
  - `/api/fhir/:path*` → `/api/fhir?path=:path*`;
  - `/((?!api/).*)` → `/index.html`.
- [ ] T015 [US1] Implementar el plugin de desarrollo en `server/viteFhirProxyPlugin.ts` y registrarlo en `vite.config.ts` (research.md R2). Monta `/api/fhir` en `configureServer`, convierte la petición de Node a `Request` (con cuerpo), lee `FHIR_BASE_URL`, `FHIR_TOKEN` y `FHIR_TIMEOUT_MS` con `loadEnv(mode, cwd, '')` **solo en el servidor**, y escribe la `Response` de `handleFhirProxy` (depende de T012)
- [ ] T016 [P] [US1] Implementar `FhirError` y `toFhirError(response | networkError)` en `src/fhir/errors.ts` ([data-model.md](./data-model.md) `FhirError.kind`, `FhirError.status`, `FhirError.message`, `FhirError.outcome`). Hace pasar T010.
- [ ] T017 [US1] Implementar `createFhirClient` en `src/fhir/client.ts` según [contracts/fhir-client.md](./contracts/fhir-client.md), usando `toFhirError`. Exportar una instancia por defecto con `baseUrl: '/api/fhir'`. Hace pasar T011 (depende de T016).
- [ ] T018 [US1] Crear `src/features/verification/VerificationPage.tsx` con TanStack Query. Llama `search('Patient', { _summary: 'count' })`, muestra `Patients on server: N` y el tiempo transcurrido en segundos, un estado de carga con contador y, ante error, el `kind` y el mensaje del `FhirError` con botón *Retry*. UI en inglés (depende de T017)
- [ ] T019 [US1] Conectar `VerificationPage` a la ruta `/` en `src/app/routes.tsx` (depende de T018)
- [ ] T020 [US1] Validar en local según quickstart.md §1: total ≥ 10, sin `Authorization` en el navegador, `link.next` reescrito (con `GET /api/fhir/Patient?_count=2`) y error *configuration* con `FHIR_TOKEN` vacío

**Checkpoint**: US1 funcional y demostrable en local.

---

## Phase 4: User Story 2 - Calidad automática y despliegue continuo (Priority: P2)

**Goal**: cada PR ejecuta tipos, lint, tests y build, y genera un preview; `main` se publica en producción; el build falla si se filtra un secreto.

**Independent Test**: PR con un error de tipos → el check falla; corregido → el check pasa y el preview muestra el total de pacientes (quickstart.md §3).

- [ ] T021 [P] [US2] Implementar `scripts/check-secrets.mjs` según [contracts/cli-scripts.md](./contracts/cli-scripts.md) y research.md R7. Busca en `dist/` el valor de `FHIR_TOKEN`, el de `FHIR_BASE_URL` y el patrón `fhir.medblocks.com`, nunca imprime el secreto y termina en 1 si hay coincidencias ([data-model.md](./data-model.md) `ProxyEnv.FHIR_TOKEN`, `ProxyEnv.FHIR_BASE_URL`)
- [ ] T022 [US2] Agregar a `vercel.json` `"buildCommand": "npm run build && node scripts/check-secrets.mjs"` y `"installCommand": "npm ci"` (depende de T014 y T021)
- [ ] T023 [P] [US2] Crear el workflow de GitHub Actions en `.github/workflows/ci.yml`, con un único job de id y nombre `ci` (nombre estable para la protección de rama). Se dispara en `pull_request` y en `push` a `main`; usa Node 24 con caché de npm y ejecuta `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `node scripts/check-secrets.mjs` (solo el patrón, porque la CI no tiene secretos)
- [ ] T024 [US2] **(Responsable del proyecto, con su cuenta)** Importar el repositorio en Vercel (framework Vite), cargar `FHIR_BASE_URL` y `FHIR_TOKEN` en *Production* y *Preview*, y confirmar el `maxDuration` permitido por el plan de la cuenta. Registrar el resultado en `docs/spikes/001-delete-and-latency.md` §Despliegue
- [ ] T025 [US2] Abrir el PR `001-foundations` → `main` y validar según quickstart.md §3: check en verde, enlace de preview funcionando con el total de pacientes y prueba negativa (commit con error de tipos que falla y luego se revierte) (depende de T023 y T024)
- [ ] T026 [US2] Proteger `main` con `gh api -X PUT repos/Migue-uxdev-13/high-altitude-worker-surveillance/branches/main/protection`:
  - check de estado obligatorio `ci`, en modo *strict* (la rama debe estar al día);
  - pull request obligatorio, con 0 aprobaciones (hay un solo responsable);
  - `enforce_admins: true`, sin push directo ni *force push*.

  Verificar que con el check en rojo el botón *Merge* queda bloqueado (constitución §Flujo; spec US2, escenario 4). El check `ci` debe haberse ejecutado al menos una vez antes de poder exigirlo (depende de T023 y T025)

**Checkpoint**: US1 y US2 funcionan en local y en preview, y `main` solo acepta PRs con la CI en verde.

---

## Phase 5: User Story 3 - Validación de códigos clínicos (Priority: P3)

**Goal**: un comando valida todos los códigos del catálogo contra `tx.fhir.org` y reporta válido, inválido o no verificable.

**Independent Test**: `npm run validate-codes` lista todos los códigos y termina en 0; con un LOINC `9999-9` temporal lo marca inválido y termina en 1 (quickstart.md §4).

- [ ] T027 [P] [US3] Tests de integridad del catálogo en `src/fhir/codes.test.ts`:
  - `key` único ([data-model.md](./data-model.md) `CodeConcept.key`);
  - `system` dentro de los 4 permitidos ([data-model.md](./data-model.md) `CodeConcept.system`);
  - `group` válido ([data-model.md](./data-model.md) `CodeConcept.group`);
  - `equivalents` incluye el código principal ([data-model.md](./data-model.md) `CodeConcept.equivalents`, `CodeConcept.code`);
  - unidad UCUM presente en `vital-sign` y `laboratory` ([data-model.md](./data-model.md) `CodeConcept.unit`).
- [ ] T028 [US3] Crear el catálogo en `src/fhir/codes.ts` con el catálogo inicial de [data-model.md](./data-model.md) §CodeConcept: signos vitales, laboratorio con sus equivalentes, condiciones SNOMED de `docs/fhir-modeling-decisions.md` §A (como mínimo HTA 38341003, diabetes tipo 2 44054006, apnea del sueño 73430006, embarazo 77386006, insuficiencia cardíaca 84114007, epilepsia 84757009, anemia 271737000 y obesidad 414916001) y los medicamentos de Synthea con RxNorm + ATC. Cada concepto cumple:
  - `key` único ([data-model.md](./data-model.md) `CodeConcept.key`);
  - `group` ([data-model.md](./data-model.md) `CodeConcept.group`);
  - `system` permitido ([data-model.md](./data-model.md) `CodeConcept.system`);
  - código principal ([data-model.md](./data-model.md) `CodeConcept.code`);
  - `equivalents` que incluye el principal ([data-model.md](./data-model.md) `CodeConcept.equivalents`);
  - unidad UCUM en signos vitales y laboratorio ([data-model.md](./data-model.md) `CodeConcept.unit`).

  En los medicamentos, `equivalents` contiene el RxNorm y el ATC del mismo fármaco. Exportar helpers `conceptByKey` y `codesFor(key)` (lista `system|code` para búsquedas). Hace pasar T027
- [ ] T029 [US3] Implementar `scripts/validate-codes.ts` según [contracts/cli-scripts.md](./contracts/cli-scripts.md) y research.md R6:
  - `$lookup` secuencial con 200 ms entre llamadas y 1 reintento;
  - tabla Markdown o `--json`, y filtro `--only <group>`;
  - estados válido, inválido y no verificable ([data-model.md](./data-model.md) `ValidationResult.status`, `ValidationResult.officialDisplay`, `ValidationResult.detail`);
  - código de salida 1 solo si hay inválidos.
  (Depende de T028)
- [ ] T030 [US3] Ejecutar `npm run validate-codes`, corregir en `src/fhir/codes.ts` los códigos inválidos o con display distinto, y guardar el reporte final en `docs/terminology/001-validation-report.md` (depende de T029)

**Checkpoint**: catálogo validado; las specs siguientes lo consumen.

---

## Phase 6: User Story 4 - Decisiones técnicas basadas en evidencia (Priority: P4)

**Goal**: documentar el comportamiento de eliminación del servidor y sus tiempos reales de búsqueda.

**Independent Test**: `docs/spikes/001-delete-and-latency.md` responde las preguntas (a)–(e) con evidencia, incluye la tabla de tiempos y no quedan recursos con el tag `spike-001` (quickstart.md §5).

- [X] T031 [P] [US4] Implementar `scripts/spikes/delete-spike.ts` según [contracts/cli-scripts.md](./contracts/cli-scripts.md) y research.md R9:
  - lee `.env.local`;
  - crea un Patient y una Observation con el tag `spike-001` de `src/fhir/tags.ts`;
  - ejecuta los experimentos (a)–(e) en orden;
  - imprime un registro por pregunta sin token ni URL base ([data-model.md](./data-model.md) `SpikeRecord.question`, `SpikeRecord.request`, `SpikeRecord.observed`, `SpikeRecord.conclusion`);
  - limpia por tag en `finally` y termina en 1 si quedan restos.
- [X] T032 [P] [US4] Implementar `scripts/spikes/latency.ts` según [contracts/cli-scripts.md](./contracts/cli-scripts.md) y research.md R9: 5 consultas × `--runs` (3 por defecto), tabla con mediana y máximo, solo lectura. Con `--via-proxy <url>` (por ejemplo `http://localhost:5173/api/fhir`) repite la consulta `Patient/{id}` a través del proxy y reporta la diferencia, para verificar el objetivo "el proxy agrega < 100 ms" de plan.md
- [ ] T033 [US4] Ejecutar `npm run spike:delete` y `npm run spike:latency`, y escribir `docs/spikes/001-delete-and-latency.md` con la evidencia, la conclusión de cada pregunta y la verificación de limpieza (`Patient?_tag=…|spike-001` → total 0) (depende de T031 y T032)
- [ ] T034 [US4] Ajustar `maxDuration` en `vercel.json` y el valor por defecto de `FHIR_TIMEOUT_MS` en `server/fhirProxy.ts` y `.env.example` al máximo medido + margen, dentro del límite confirmado en T024 (FR-008) (depende de T033)
- [ ] T035 [US4] Actualizar `docs/PLAN.md` (D12, D21, fase 1 y riesgos) con las conclusiones del spike: mecanismo de borrado elegido, disponibilidad de `$expunge` y tiempos vigentes (depende de T033)

**Checkpoint**: decisiones de las specs 002 y 003 respaldadas por evidencia.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T036 [P] Escribir `README.md` (en español): propósito, stack, requisitos, ejecución local con `.env.local`, scripts (`dev`, `test`, `validate-codes`, spikes), arquitectura del proxy, enlaces a `docs/PLAN.md`, `docs/INFORMATION-ARCHITECTURE.md` y la constitución, y disclaimer de datos ficticios (SC-006)
- [ ] T037 Ejecutar quickstart.md completo (§1–§5) y marcar los criterios SC-001 a SC-007 en `specs/001-foundations/checklists/requirements.md` §Notes
- [ ] T038 Integrar el PR `001-foundations` en `main` con la CI en verde, y verificar que la URL de producción muestra el total de pacientes (SC-001)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)** → **Foundational (Fase 2)** → historias.
- **US1 (P1)**: depende solo de la Fase 2.
- **US2 (P2)**: T021 y T023 pueden empezar tras la Fase 2; T022 depende de T014 (US1); T025 necesita US1 para que el preview muestre algo; T026 (protección de `main`) va después de que el check `ci` corra una vez (T025). Desde T026, todo cambio a `main` entra solo por PR.
- **US3 (P3)**: independiente de US1, US2 y US4 (solo red hacia `tx.fhir.org`).
- **US4 (P4)**: T031 y T032 son independientes de la UI (usan `.env.local` directo); T034 depende de T024 (US2).
- **Polish**: al final.

### Within Each User Story

- Tests (T009–T011, T027) antes de su implementación.
- `server/fhirProxy.ts` (T012) antes de `api/fhir.ts` (T013) y del plugin (T015).
- `errors.ts` (T016) → `client.ts` (T017) → página (T018) → ruta (T019).

### Parallel Opportunities

- Fase 1: T003, T004, T005 y T006 en paralelo tras T001 y T002.
- US1: T009, T010 y T011 en paralelo; T016 en paralelo con T012.
- Entre historias: US3 (T027–T030) y los scripts de US4 (T031, T032) pueden avanzar en paralelo con US1.

---

## Parallel Example: User Story 1

```bash
# Tests primero, en paralelo:
Task: "Tests del núcleo del proxy en server/fhirProxy.test.ts"
Task: "Tests de toFhirError en src/fhir/errors.test.ts"
Task: "Tests del cliente en src/fhir/client.test.ts"

# Luego, en paralelo:
Task: "Implementar handleFhirProxy en server/fhirProxy.ts"
Task: "Implementar FhirError y toFhirError en src/fhir/errors.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Fase 1 + Fase 2.
2. US1 (T009–T020) → **validar en local** (quickstart §1).
3. Con eso, las specs 002 y 003 ya pueden empezar su diseño sobre un cliente real.

### Incremental Delivery

1. US1 → acceso seguro en local.
2. US2 → CI + preview + producción (requiere T024 del responsable).
3. US3 → catálogo validado (insumo de 003 y del Hito B).
4. US4 → evidencia para eliminación (002) y rendimiento (002/003).

---

## Notes

- Commit por tarea o grupo lógico; mensajes en inglés con la atribución definida.
- T024 es la única tarea que requiere acción manual del responsable (cuenta de Vercel).
- Ningún script ni log DEBE imprimir el token ni la URL base (principio III).
