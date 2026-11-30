# Research: 002-patient-management

Decisiones técnicas de la Fase 0. Cada una: **Decisión**, **Razón**, **Alternativas**.
Evidencia nueva: mini-spike del 2026-11-30 (script temporal, con limpieza por el tag `spike-002`).

## Mini-spike 002 (evidencia)

| Prueba | Resultado |
|---|---|
| `GET Patient?_id={id}&_revinclude=*` | `200` en 8,7 s. Devuelve el Patient (`match`) y su Observation y Condition (`include`) |
| `GET Patient?active:not=false&_summary=count` | `200`. Incluye a los pacientes **sin** `active` (los de Synthea) |
| `GET Patient?name=tremblay&active:not=false` | `200`, total 2, en 8,4 s (el servidor volvió a estar lento) |
| `POST AuditEvent` | `201`. Permitido con el token del challenge |
| Transaction con `DELETE` explícitos (Observation, Condition, Patient) | `200`; cada entrada `204`; después `GET` → `410` en los tres |
| `GET AuditEvent/{id}` después del borrado del paciente | `200`: la auditoría persiste |
| Limpieza por tag | 0 recursos restantes |

## R1. Modelo de "archivado"

- **Decisión:** `Patient.active = false` más una extensión local en el Patient,
  `{SD}/patient-archive`, con dos subextensiones: `date` (`valueDateTime`) y `reason`
  (`valueString`, opcional). Restaurar pone `active = true` y **quita** la extensión.
- **Razón:** el estado archivado debe poder buscarse (`active`) y mostrar fecha, hora y motivo sin
  otra consulta (FR-019, FR-020). Una extensión simple y documentada cumple el principio II.
- **Alternativas:** leer la fecha y el motivo del último `AuditEvent` (una consulta extra y lenta
  por paciente); `Flag` (otro recurso que hay que mantener sincronizado).

## R2. Base canónica de las URLs locales

- **Decisión:** `{BASE}` = `https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir`.
  Las extensiones van en `{BASE}/StructureDefinition/<id>` y los CodeSystem en
  `{BASE}/CodeSystem/<id>`. Se documentan en `docs/fhir-profiles.md`. El tag del proyecto
  (`src/fhir/tags.ts`) no cambia.
- **Razón:** es un dominio que controla el responsable del proyecto (GitHub Pages del repositorio).
  Reemplaza el dominio de ejemplo de `docs/fhir-modeling-decisions.md`.
- **Alternativas:** `fhir.vigilancia-altitud.cl` (no existe).

## R3. Auditoría

- **Decisión:** un `AuditEvent` por acción, con:
  - `type` = DICOM `110110` *Patient Record*;
  - `subtype` del CodeSystem local `{BASE}/CodeSystem/audit-action` (`archive`, `restore`,
    `delete`);
  - `action` = `U` para archivar y restaurar, `D` para eliminar;
  - `recorded` = ahora;
  - `outcome` = `0`;
  - `agent` = `{ requestor: true, who.display: "HAWS app user" }` (no hay login);
  - `source.observer.display` = "HAWS web app";
  - `entity[0].what.reference` = `Patient/{id}`, sin `display`;
  - motivo en `entity[0].detail` = `{ type: "reason", valueString }`;
  - `meta.tag` = tag `app`.

  **Nunca** incluye el nombre ni datos clínicos.
- **Razón:** FR-027 y FR-028. El spike confirma que el recurso se puede crear y que persiste tras
  borrar al paciente. Una referencia colgante es aceptable porque el servidor no exige integridad.
- **Alternativas:** `Provenance` (está pensado para el origen de los datos, no para eventos de
  gestión).

## R4. Operaciones atómicas

- **Decisión:** archivar, restaurar y eliminar se envían como un **transaction Bundle** que incluye
  el `POST AuditEvent`:
  - **Archivar y restaurar:** `PUT Patient/{id}` con `request.ifMatch` = ETag, más
    `POST AuditEvent`.
  - **Eliminar:** un `DELETE` por cada recurso dependiente, después `DELETE Patient/{id}` y
    `POST AuditEvent`.
- **Razón:** todo o nada (FR-024). La auditoría no puede quedar sin la acción ni la acción sin la
  auditoría. El spike confirma que las transacciones con `DELETE` funcionan.
- **Alternativas:** varias peticiones sueltas (riesgo de estados intermedios).

## R5. Localizar los registros asociados para eliminar

- **Decisión:** `GET Patient?_id={id}&_revinclude=*&_count=1`. Se eliminan todos los recursos
  `include` **excepto `AuditEvent`** (la auditoría debe persistir; principio VI). Si la respuesta
  trae enlace `next` o 1.000 o más `include` (límite de inclusiones por página de HAPI), la
  eliminación se **aborta antes de borrar nada**, con el mensaje "Too many linked records to delete
  safely" (límite documentado).
- **Razón:** el spike muestra que una sola consulta lista los dependientes (`$everything` y
  `_cascade` no sirven). Un paciente de Synthea tiene del orden de cientos de recursos.
- **Alternativas:** búsquedas por tipo (64 tipos del compartimento Patient, cada una de 10 a 20 s).

## R6. Lista, búsqueda y paginación

- **Decisión:**
  - **Lista:** `Patient?_count=20&_sort=family,given&_total=accurate`, con `active:not=false`
    salvo que *Show archived* esté activo.
  - **Búsqueda:** se agrega `name:contains={término}` (FR-004: "contiene"; case-insensitive en
    HAPI). Si el servidor rechazara `:contains`, se usa `name`, que busca por prefijo en cada parte
    del nombre.
  - **Paginación:** con los enlaces `next` y `previous` del Bundle (el cliente FHIR se amplía con
    `prevUrl` y `prevPage`).
  - **Resumen** ("N active patients"): consulta aparte `Patient?active:not=false&_summary=count`,
    en caché e independiente del término y de *Show archived* (con búsqueda o archivados, el `total`
    de la lista ya no es el de activos).
  - **Escritura:** debounce de 400 ms y `AbortSignal` en cada consulta.
- **Razón:** es el comportamiento de DS23–DS25. `_total=accurate` alimenta "Showing 21–40 of N".

## R7. Edición sin perder datos ajenos

- **Decisión:** `GET Patient/{id}` (guarda el ETag) y una función pura
  `applyPatientForm(original, form)` que solo toca:
  - el **nombre principal** (`use = official`, o si no existe el primero), en `family` y `given`;
    conserva `prefix`, `suffix`, `period` y los demás nombres;
  - `gender` y `birthDate`;
  - el identificador con `system = http://regcivil.cl/Validacion/RUN` (lo agrega, cambia o quita);
  - el primer `telecom` de `system = phone` y el primero de `system = email`.

  Todo lo demás se copia intacto. Se guarda con `PUT` + `If-Match`; `409` y `412` muestran el aviso
  de conflicto (`FhirError.kind = conflict`).
- **Razón:** FR-013 y FR-014, y el principio II. Al ser una función pura se puede probar con
  pacientes de Synthea reales.

## R8. Alta y RUT duplicado

- **Decisión:** `POST Patient` con `meta.tag` `app` y, si hay RUT,
  `If-None-Exist: identifier=http://regcivil.cl/Validacion/RUN|{rut}`. Si responde `200`
  (`created = false`), se muestra "A patient with this RUT already exists" con *Open existing
  record*.
- **Razón:** FR-011 sin una búsqueda previa (un solo viaje al servidor; atómico).

## R9. Formularios y validación

- **Decisión:** react-hook-form + zod (`@hookform/resolvers`). Esquema en
  `src/domain/patientForm.ts`:
  - nombres sin solo espacios;
  - género `male | female`;
  - fecha válida, no futura y edad ≤ 120;
  - RUT con `domain/rut.ts`;
  - teléfono `^\+?[0-9 ()-]{7,20}$`;
  - email con el validador de zod.

  Fecha con `DateInput` de `@mantine/dates` (+ `dayjs`), con `valueFormat` `DD MMM YYYY` (ya está
  en `src/theme.ts`) y la ayuda de DS27.
- **Razón:** stack de la constitución. `DateInput` evita la ambigüedad día/mes (caso borde de la
  spec).
- **Nuevas dependencias** (justificación, principio VIII): `react-hook-form`, `zod` y
  `@hookform/resolvers` (son del stack); `@mantine/dates` + `dayjs` (selector de fecha que el tema
  ya configura); `@mantine/notifications` (avisos de éxito y error, IA §3 "toast").

## R10. Caché y "sin recargar"

- **Decisión:** claves de TanStack Query:
  - `['patients', { term, showArchived, pageUrl }]`;
  - `['patient', id]`, que guarda `{ resource, etag }`.

  Tras crear, editar, archivar o restaurar: `setQueryData(['patient', id])` con la respuesta,
  `setQueriesData` sobre las listas en caché (insertar, actualizar o quitar la fila) e
  `invalidateQueries(['patients'])` en segundo plano. Tras eliminar: `removeQueries(['patient', id])`
  y quitar la fila de las listas.
- **Razón:** SC-003 (< 2 s después de la confirmación) aunque una nueva búsqueda tarde de 8 a 20 s.

## R11. Rutas y navegación

- **Decisión:**
  - `/` → `/patients`;
  - `/patients`;
  - `/patients/new`;
  - `/patients/:id`;
  - `/patients/:id/edit`;
  - `/about` (página mínima con el disclaimer; la versión completa llega en la Fase 3).

  Header con *Patients* · *About* y el texto "Synthetic data · FHIR R4" (DS21); breadcrumb (DS22).
  La página de verificación de la spec 001 se elimina (FR-012 de la spec 001: era temporal).
- **Razón:** IA §2 y §3.

## R12. Pruebas

- **Decisión:** tests unitarios (Vitest) de la lógica pura:
  - `rut.ts`, `patientForm.ts` (esquema);
  - `patient.ts` (nombre visible, edad, RUT, género, datos de archivo);
  - `applyPatientForm` (*round-trip* con un Patient de Synthea real como fixture);
  - `buildArchiveTransaction`, `buildRestoreTransaction`, `buildDeleteTransaction` y
    `auditEvent.ts`.

  Las pantallas se validan con el quickstart (manual). No se agregan librerías de tests de UI
  (principio VIII).
- **Razón:** el principio IV exige tests de mappers y builders; la UI es delgada sobre esa lógica.
