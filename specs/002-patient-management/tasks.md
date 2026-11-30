---

description: "Task list for 002-patient-management"
---

# Tasks: Gestión de pacientes

**Input**: Design documents from `/specs/002-patient-management/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: se incluyen para toda la lógica pura (constitución IV: mappers, builders y reglas con
tests). La UI se valida con quickstart.md. Los tests se escriben antes o junto con la función que
prueban, en el mismo archivo `*.test.ts`.

**Organization**: tareas agrupadas por historia de usuario (US1–US5 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US5
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 Instalar `react-hook-form`, `zod`, `@hookform/resolvers`, `@mantine/dates`, `dayjs` y `@mantine/notifications` en `package.json` (research R9). Importar `@mantine/dates/styles.css` y `@mantine/notifications/styles.css` en `src/main.tsx`
- [X] T002 [P] Crear `docs/fhir-profiles.md` (en español): base canónica `{BASE}` (research R2); la extensión `patient-archive` con sus subextensiones `date` y `reason` ([data-model.md](./data-model.md) `Patient.archive`); el CodeSystem `audit-action` ([data-model.md](./data-model.md) §CodeSystem local `audit-action`); el identificador RUT ([data-model.md](./data-model.md) `Patient.rut`). Agregar al inicio de `docs/fhir-modeling-decisions.md` una nota de que la base canónica vigente es la de `docs/fhir-profiles.md`
- [X] T003 [P] Crear `src/fhir/profiles.ts` con las constantes `FHIR_CANONICAL_BASE`, `PATIENT_ARCHIVE_EXT` (+ los nombres de subextensión `date` y `reason`), `AUDIT_ACTION_SYSTEM`, `RUN_SYSTEM = 'http://regcivil.cl/Validacion/RUN'`, `CL_CORE_DNI_TYPE` y `DCM_PATIENT_RECORD` (`110110`), según [data-model.md](./data-model.md) `Patient.rut`, `Patient.archive`, `AuditEvent.type`, `AuditEvent.subtype[0]`

---

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: ninguna historia comienza antes de terminar esta fase.

- [X] T004 [P] Ampliar el cliente en `src/fhir/client.ts`: `SearchPage.prevUrl` (enlace `previous`) y `prevPage(page)`, simétricos a `nextUrl` y `nextPage`, con tests en `src/fhir/client.test.ts` (research R6)
- [X] T005 [P] Implementar `src/domain/rut.ts` (`normalizeRut`, `isValidRut` con módulo 11, `formatRut` para mostrar con puntos) con tests en `src/domain/rut.test.ts`: `15.236.327-3` válido → `15236327-3`; `15236327-K` inválido; `k` minúscula se normaliza; vacío o letras inválidos ([data-model.md](./data-model.md) `PatientForm.rut`)
- [X] T006 [P] Implementar `src/domain/patient.ts`, con tests en `src/domain/patient.test.ts`:
  - `displayName(patient)`: `use = official`, si no el primer nombre; "Unnamed patient" si no hay ([data-model.md](./data-model.md) `Patient.displayName`);
  - `ageInYears(birthDate, today)`;
  - `genderLabel` (Male, Female, Other, Unknown) ([data-model.md](./data-model.md) `Patient.gender`);
  - `patientRut` ([data-model.md](./data-model.md) `Patient.rut`);
  - `isArchived` ([data-model.md](./data-model.md) `Patient.active`);
  - `archiveInfo` (fecha y motivo) ([data-model.md](./data-model.md) `Patient.archive`).
- [X] T007 Crear el shell de la app:
  - `src/app/AppShell.tsx`: header DS21 con *Patients* · *About* y "Synthetic data · FHIR R4", más un slot de breadcrumb (DS22);
  - en `src/app/App.tsx`: `Notifications` y `DatesProvider`;
  - en `src/app/routes.tsx`: `/` → `/patients`, rutas placeholder para `/patients`, `/patients/new`, `/patients/:id`, `/patients/:id/edit` y `/about` dentro del shell;
  - eliminar `src/features/verification/`.

  Según [contracts/ui-routes.md](./contracts/ui-routes.md) §Shell
- [X] T008 [P] Crear `src/features/about/AboutPage.tsx` (mínima): propósito, *Decision support only*, *Synthetic data only*, sin URL del servidor (DS37)
- [X] T009 Crear `src/features/patients/api.ts` con las claves de TanStack Query (`['patients', params]`, `['patient', id]`), el hook `usePatient(id)` (devuelve `{ resource, etag }`) y helpers de caché (`upsertPatientInLists`, `removePatientFromLists`) según research R10 (depende de T006)

**Checkpoint**: la app arranca con el shell y rutas placeholder; tests en verde.

---

## Phase 3: User Story 1 - Ver y buscar pacientes (Priority: P1) 🎯 MVP

**Goal**: lista paginada con búsqueda, archivados ocultos y estados de espera, vacío y error.

**Independent Test**: se ven los 10 pacientes; "Tremblay" → 2 (quickstart §2).

- [X] T010 [P] [US1] Implementar `buildPatientSearchParams({ term, showArchived })` en `src/fhir/patientSearch.ts` según [contracts/fhir-interactions.md](./contracts/fhir-interactions.md) (filas Lista y Búsqueda): `_count=20`, `_sort=family,given`, `_total=accurate`, `active:not=false` salvo con *Show archived*, y `name:contains` con el término recortado. Incluir tests en `src/fhir/patientSearch.test.ts`
- [X] T011 [US1] Agregar a `src/features/patients/api.ts` el hook `usePatientsList({ term, showArchived, pageUrl })`: primera página con `search`, siguientes y anteriores con `nextPage` y `prevPage`, `AbortSignal`, `placeholderData` con la página anterior (resultados visibles mientras busca) fallback a `name` si el servidor responde 400 a `:contains` (research R6), y el hook `useActivePatientCount()` con `Patient?active:not=false&_summary=count` (en caché, independiente del término y de *Show archived*) para el resumen (FR-007) (depende de T004, T009 y T010)
- [X] T012 [P] [US1] Crear `src/features/patients/PatientsTable.tsx` según [contracts/ui-routes.md](./contracts/ui-routes.md) (fila `/patients`) y `docs/design/components/DataTable.md`:
  - columnas Name (enlace + RUT formateado en mono o "No RUT", badge *Archived*), Gender, Birth date (edad), Surveillance ("Not enrolled");
  - menú `⋯` con *Open* y *Edit* (*Archive* y *Restore* se agregan en US4);
  - usa los helpers de `src/domain/patient.ts`.
- [X] T013 [US1] Crear `src/features/patients/PatientsPage.tsx` (DS23–DS25):
  - encabezado y resumen "N active patients…" con `useActivePatientCount()` (no con el `total` de la búsqueda);
  - **New patient**;
  - búsqueda con debounce de 400 ms;
  - switch *Show archived*;
  - estados: skeleton inicial, barra fina mientras busca, sin resultados con el término y **New patient**, error con *Retry*;
  - paginación *Previous* / *Next* con "Showing a–b of N · 20 per page".

  Conectar en `src/app/routes.tsx` (depende de T011 y T012)

**Checkpoint**: US1 funcional (quickstart §2).

---

## Phase 4: User Story 2 - Registrar un paciente nuevo (Priority: P2)

**Goal**: alta validada, sin duplicados por RUT, reflejada sin recargar.

**Independent Test**: una fecha futura se rechaza en el campo; un alta válida aparece en la lista sin recargar (quickstart §3).

- [X] T014 [P] [US2] Implementar en `src/domain/patientForm.ts` el esquema zod `patientFormSchema` y el tipo `PatientFormValues`, con tests en `src/domain/patientForm.test.ts` que cubran cada regla y sus bordes (hoy vs mañana; 120 vs 121 años). Mensajes en inglés (p. ej. "Birth date cannot be in the future"). Reglas por campo:
  - `given` y `family` ([data-model.md](./data-model.md) `PatientForm.given`, `PatientForm.family`);
  - `gender` ([data-model.md](./data-model.md) `PatientForm.gender`);
  - `birthDate` ([data-model.md](./data-model.md) `PatientForm.birthDate`);
  - `rut` con `src/domain/rut.ts` ([data-model.md](./data-model.md) `PatientForm.rut`);
  - `phone` y `email` ([data-model.md](./data-model.md) `PatientForm.phone`, `PatientForm.email`).
- [X] T015 [P] [US2] Implementar `newPatientFromForm(values)` en `src/fhir/patientWrite.ts`, con tests en `src/fhir/patientWrite.test.ts` (depende de T003). Construye:
  - nombre `official` ([data-model.md](./data-model.md) `Patient.name`);
  - `gender` y `birthDate`;
  - identificador RUT con `use = official` y el tipo de CL Core ([data-model.md](./data-model.md) `Patient.rut`);
  - `telecom` de phone y email ([data-model.md](./data-model.md) `Patient.telecom`);
  - `active = true` ([data-model.md](./data-model.md) `Patient.active`);
  - `meta.tag` `app` ([data-model.md](./data-model.md) `Patient.tag`).
- [X] T016 [US2] Crear `src/features/patients/PatientForm.tsx` (react-hook-form + `zodResolver(patientFormSchema)`) según DS26–DS27 y `docs/design/components/TextInput.md`:
  - secciones *Identity* y *Contact*;
  - género con radios *Male* / *Female*;
  - `DateInput` con la ayuda "Day, month and year, e.g. 3 Mar 1988.";
  - pie con *Cancel* + botón principal (texto por prop);
  - botón deshabilitado y "Saving…" mientras envía;
  - slot opcional para la sección *Record* y para alertas.

  (Depende de T014.)
- [X] T017 [US2] Crear `src/features/patients/PatientFormPage.tsx` en modo *new* y la mutación `useCreatePatient` en `src/features/patients/api.ts`:
  - `create` con `ifNoneExist` por RUT ([contracts/fhir-interactions.md](./contracts/fhir-interactions.md), fila Crear);
  - `201` → actualizar la caché (`setQueryData` + `upsertPatientInLists`), toast y navegar a `/patients/:id`;
  - `200` → alerta "A patient with this RUT already exists" con *Open existing record*;
  - error → alerta con `FhirError.message` sin perder datos.

  Conectar `/patients/new` (depende de T015 y T016)

**Checkpoint**: US1 + US2 funcionales (quickstart §3).

---

## Phase 5: User Story 3 - Corregir los datos de un paciente (Priority: P3)

**Goal**: edición que conserva datos ajenos y detecta conflictos.

**Independent Test**: editar el teléfono de un paciente Synthea conserva sus identificadores y extensiones (quickstart §4).

- [X] T018 [P] [US3] Guardar un Patient Synthea **sintético** de ejemplo como fixture en `src/fhir/__fixtures__/synthea-patient.json`. Usar los datos públicos del ejemplo de Synthea, o un recurso del servidor del challenge exportado con `GET` (son ficticios), con identificadores y extensiones múltiples. Quitar `meta` del fixture y verificar que no contiene el host del servidor ni el tenant (repositorio público)
- [X] T019 [US3] Implementar `applyPatientForm(original, values)` en `src/fhir/patientWrite.ts` según research R7, con tests *round-trip* en `src/fhir/patientWrite.test.ts`: con el fixture, todo lo no manejado queda idéntico (`deepEqual` de lo demás); agregar, cambiar y quitar el RUT; agregar, cambiar y quitar phone y email (depende de T015 y T018). Cada parte cita su fila del modelo:
  - modifica solo el nombre principal ([data-model.md](./data-model.md) `Patient.name`);
  - `gender` y `birthDate`;
  - el identificador RUT ([data-model.md](./data-model.md) `Patient.rut`);
  - el primer phone y el primer email ([data-model.md](./data-model.md) `Patient.telecom`);
  - conserva todo lo demás, incluidos `prefix`, `suffix`, otros `name[]`, otros identificadores, `extension` y `meta`.
- [X] T020 [P] [US3] Implementar `formValuesFromPatient(patient)` en `src/domain/patientForm.ts`, con tests: `gender` other/unknown → `undefined` (obliga a elegir; [data-model.md](./data-model.md) `PatientForm.gender`); el RUT se precarga formateado
- [X] T021 [US3] Agregar el modo *edit* a `src/features/patients/PatientFormPage.tsx` y la mutación `useUpdatePatient` en `src/features/patients/api.ts`:
  - carga con `usePatient` (ETag);
  - sección *Record* con el id de solo lectura y la nota de conservación (DS28);
  - aviso de género other/unknown;
  - guarda con `update(applyPatientForm(...), { ifMatch })`;
  - `conflict` → alerta "Someone else changed this patient" + **Reload latest version** (vuelve a leer y reinicia el formulario);
  - paciente archivado → redirige a `/patients/:id` con el aviso "Restore the patient to edit.";
  - al guardar, actualizar la caché.

  Conectar `/patients/:id/edit` (depende de T017, T019 y T020)

**Checkpoint**: US1–US3 funcionales (quickstart §4).

---

## Phase 6: User Story 4 - Página del paciente, archivar y restaurar (Priority: P4)

**Goal**: página mínima del paciente, archivo reversible con auditoría atómica.

**Independent Test**: archivar → desaparece de la lista; con *Show archived* aparece en solo lectura con fecha y motivo; restaurar lo devuelve (quickstart §5).

- [X] T022 [P] [US4] Implementar `buildAuditEvent({ action, patientId, reason?, now })` en `src/fhir/auditEvent.ts`, con tests en `src/fhir/auditEvent.test.ts` que verifiquen que el JSON no contiene el nombre ni el RUT del paciente de prueba (depende de T003). Cubre:
  - `type` ([data-model.md](./data-model.md) `AuditEvent.type`) y `subtype` ([data-model.md](./data-model.md) `AuditEvent.subtype[0]`);
  - `action` ([data-model.md](./data-model.md) `AuditEvent.action`), `recorded` ([data-model.md](./data-model.md) `AuditEvent.recorded`) y `outcome` ([data-model.md](./data-model.md) `AuditEvent.outcome`);
  - `agent` ([data-model.md](./data-model.md) `AuditEvent.agent[0]`) y `source` ([data-model.md](./data-model.md) `AuditEvent.source.observer`);
  - `entity.what` sin `display` ([data-model.md](./data-model.md) `AuditEvent.entity[0].what`);
  - motivo en `entity.detail` ([data-model.md](./data-model.md) `AuditEvent.entity[0].detail[0]`);
  - `meta.tag` ([data-model.md](./data-model.md) `AuditEvent.meta.tag`).
- [X] T023 [US4] Implementar en `src/fhir/patientTransactions.ts` `buildArchiveTransaction(patient, etag, reason?, now)` y `buildRestoreTransaction(patient, etag, now)`, con tests en `src/fhir/patientTransactions.test.ts` (depende de T022):
  - transaction con `PUT Patient/{id}` (`request.ifMatch`) + `POST AuditEvent` ([contracts/fhir-interactions.md](./contracts/fhir-interactions.md), filas Archivar y Restaurar);
  - archivar pone `active = false` y la extensión con `date` y `reason` ([data-model.md](./data-model.md) `Patient.active`, `Patient.archive`; [data-model.md](./data-model.md) `ArchiveReason.text`);
  - restaurar pone `active = true` y quita la extensión;
  - ambos conservan el resto del recurso.
- [X] T024 [P] [US4] Crear `src/features/patients/PatientHeader.tsx` según `docs/design/components/PatientHeader.md`: nombre, género, edad (fecha de nacimiento), RUT y badge de estado; slot de acciones
- [X] T025 [P] [US4] Crear `src/features/patients/ArchiveDialog.tsx` (`docs/design/components/Modal.md`, `ArchiveDialog.dc.html`): explicación, motivo opcional ≤ 500 ([data-model.md](./data-model.md) `ArchiveReason.text`), confirmación con "Archiving…"
- [X] T026 [US4] Agregar las mutaciones `useArchivePatient` y `useRestorePatient` a `src/features/patients/api.ts`: envían la transacción; al terminar, `setQueryData(['patient', id])` con el Patient devuelto (o releído) y `upsertPatientInLists` (archivado: se quita de las listas sin *Show archived*); toast; `conflict` → aviso y recarga (depende de T023)
- [X] T027 [US4] Crear `src/features/patients/PatientPage.tsx` según [contracts/ui-routes.md](./contracts/ui-routes.md) (fila `/patients/:id`):
  - encabezado y breadcrumb;
  - activo: **Edit** + *More actions* (*Archive patient*; *Delete permanently* deshabilitado con tooltip "Archive the patient first.");
  - archivado: alerta "This patient is archived" con fecha, hora y motivo + **Restore patient** + *Delete permanently* (aún sin acción: la conecta T031);
  - placeholder de la ficha clínica;
  - estados de carga, "Patient not found" y error.

  Conectar `/patients/:id` (depende de T024, T025 y T026)
- [X] T028 [US4] Agregar *Archive patient* / *Restore patient* al menú de fila de `src/features/patients/PatientsTable.tsx` usando `ArchiveDialog` y las mutaciones (depende de T025 y T026)

**Checkpoint**: US1–US4 funcionales (quickstart §5).

---

## Phase 7: User Story 5 - Eliminar definitivamente un paciente (Priority: P5)

**Goal**: eliminación atómica con salvaguardas y auditoría persistente.

**Independent Test**: un paciente de prueba archivado con registros asociados se elimina con nombre exacto y motivo; después todo responde `410` y queda el `AuditEvent` (quickstart §6).

- [X] T029 [P] [US5] Implementar en `src/fhir/patientTransactions.ts` `planDeletion(patient, revincludeBundle)` y `buildDeleteTransaction(plan, reason, now)`, con tests en `src/fhir/patientTransactions.test.ts` (depende de T022):
  - `planDeletion` exige un paciente archivado ([data-model.md](./data-model.md) `DeletionPlan.patientId`);
  - `dependents` = `include` menos `AuditEvent` ([data-model.md](./data-model.md) `DeletionPlan.dependents`);
  - `tooMany` si hay enlace `next` o ≥ 1.000 `include` ([data-model.md](./data-model.md) `DeletionPlan.tooMany`);
  - la transacción tiene `DELETE` de dependientes, luego `DELETE Patient/{id}` y `POST AuditEvent` (`delete`);
  - el motivo sigue `DeleteReason` (`other` exige detalle) ([data-model.md](./data-model.md) `DeleteReason.code`, `DeleteReason.detail`).
- [X] T030 [P] [US5] Crear `src/features/patients/DeleteDialog.tsx` según DS33/DS35 y [contracts/ui-routes.md](./contracts/ui-routes.md) §Diálogos:
  - alerta "This cannot be undone" con qué se borra y qué queda;
  - campo de nombre: la confirmación se habilita solo con el nombre idéntico a `displayName` (recortado, distingue mayúsculas);
  - motivo con detalle para *Other* ([data-model.md](./data-model.md) `DeleteReason.code`, `DeleteReason.detail`);
  - aviso de que el servidor conserva versiones históricas;
  - estados "Finding linked records…" y "Deleting…".
- [X] T031 [US5] Agregar la mutación `useDeletePatient` a `src/features/patients/api.ts`: lee `Patient?_id={id}&_revinclude=*&_count=1`, aplica `planDeletion` (con `tooMany` muestra "Too many linked records to delete safely" y no borra nada), envía la transacción y, si tiene éxito, hace `removeQueries(['patient', id])`, `removePatientFromLists`, toast y navega a `/patients`. Conectar *Delete permanently* en `PatientPage.tsx` (depende de T027, T029 y T030)

**Checkpoint**: US1–US5 funcionales (quickstart §6).

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T032 [P] Revisar textos de la UI: inglés, sin asumir género (DS35) y coherentes con las pantallas de `docs/design/screens/`. Verificar la vista a 375 px de lista, formulario y página (DS15) y una revisión básica de accesibilidad (WCAG 2.1 AA, recomendada por la constitución): etiquetas de formulario, foco y cierre con teclado en los diálogos, navegación de la tabla con teclado y contraste de los badges
- [ ] T033 Ejecutar quickstart.md completo (§1–§6) contra el servidor, con un paciente de prueba creado desde la app, y registrar el resultado de cada SC en `specs/002-patient-management/checklists/requirements.md` (tabla "Resultado de la implementación")
- [ ] T034 Abrir el PR `002-patient-management` → `main`, verificar CI y preview, validar en el preview la lista, el alta, la edición, el archivo y la eliminación de un paciente de prueba, y **avisar al responsable cuando el contenido del PR esté completo** antes de que lo integre

---

## Dependencies & Execution Order

- **Setup (T001–T003)** → **Foundational (T004–T009)** → historias.
- **US1 (T010–T013)**: después de la Fase 2.
- **US2 (T014–T017)**: T014 y T015 (lógica pura) pueden empezar tras T003 y T005; T017 usa la caché de T009.
- **US3 (T018–T021)**: depende de US2 (formulario y `newPatientFromForm`).
- **US4 (T022–T028)**: la lógica (T022, T023) puede empezar tras T003; la UI depende de US1 (tabla) y de T009.
- **US5 (T029–T031)**: depende de US4 (`PatientPage`, `buildAuditEvent`).
- **Polish**: al final.

### Parallel Opportunities (esquema híbrido)

- **Lógica pura con tests**, delegable a un subagente en un worktree, sin tocar archivos de UI: T005, T006, T010, T014, T015, T018–T020, T022, T023, T029. Son módulos independientes en `src/domain/` y `src/fhir/`.
- **UI** (lead): T007–T009, T011–T013, T016, T017, T021, T024–T028, T030, T031, sobre los módulos anteriores.
- `src/features/patients/api.ts` lo tocan varias tareas (T009, T011, T017, T021, T026, T031): van secuenciales.

## Implementation Strategy

1. Fases 1–2, luego **US1** → validar lista y búsqueda (MVP del challenge, semana 1 parcial).
2. **US2 + US3** → cumple la semana 1 completa del challenge.
3. **US4 + US5** → gestión de archivo y eliminación (D21).
4. Polish, PR y validación en el preview.

## Notes

- Commits por tarea o grupo lógico, en inglés, con la atribución definida.
- `main` está protegida: todo entra por PR con la CI `ci` en verde.
- Ningún log ni `AuditEvent` incluye nombre, RUT ni datos clínicos (principio VI).
