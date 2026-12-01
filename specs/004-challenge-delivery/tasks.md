---

description: "Task list for 004-challenge-delivery"
---

# Tasks: Entrega del challenge

**Input**: Design documents from `/specs/004-challenge-delivery/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: solo para el cambio de `scripts/check-secrets.mjs` (constitución IV). README, About y
producción se validan con quickstart.md y `checklists/verification.md`.

**Organization**: tareas agrupadas por historia de usuario (US1–US4 de spec.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1–US4
- Rutas relativas a la raíz del repositorio

---

## Phase 1: Setup

- [X] T001 [P] Versión `0.1.0`: `npm version 0.1.0 --no-git-tag-version` (actualiza `package.json` y `package-lock.json`); en `vite.config.ts` agregar `define: { __APP_VERSION__: JSON.stringify(version) }` leyendo la versión de `package.json`; crear `src/globals.d.ts` con `declare const __APP_VERSION__: string` (research R1; [data-model.md](./data-model.md) `ReleaseVersion.version`)
- [X] T002 [P] Ampliar `scripts/check-secrets.mjs` para aceptar varias rutas, cada una archivo o directorio (por defecto `dist`), sin cambiar la salida ni los códigos de salida; tests en `scripts/check-secrets.test.ts` (archivo limpio, archivo con el patrón del host, directorio, varias rutas, ruta inexistente); agregar en `.github/workflows/ci.yml` el paso `node scripts/check-secrets.mjs README.md docs/screenshots` (research R5, [contracts/deliverables.md](./contracts/deliverables.md) §check-secrets)

---

## Phase 2: Foundational

- [X] T003 Crear `specs/004-challenge-delivery/checklists/verification.md` con las tres tablas vacías de [data-model.md](./data-model.md): requisitos (`ChallengeRequirement.id`, `ChallengeRequirement.result`, `ChallengeRequirement.evidence`), los 10 pacientes (`SamplePatient.result` y columnas de datos) y los 5 estados (`CrossCuttingState`). Enumerar los IDs: W1-1 listar, W1-2 crear con validación, W1-3 editar, W1-4 buscar por nombre; W2-1 demográficos, W2-2 PA, W2-3 FC, W2-4 T°, W2-5 FR, W2-6 SpO₂, W2-7 talla, W2-8 peso, W2-9 IMC, W2-10 condiciones activas, W2-11 medicamentos activos, W2-12 historial (valor agregado)

**Checkpoint**: setup listo; las historias pueden empezar.

---

## Phase 3: User Story 1 - Verificar que producción cumple el challenge (Priority: P1) 🎯 MVP

**Goal**: cada requisito del challenge verificado en producción con evidencia.

**Independent Test**: `checklists/verification.md` completo, con 100 % de requisitos en `pass` o con motivo.

- [X] T004 [US1] En producción (extensión de Chrome): lista, búsqueda por nombre, paginación y validación del formulario de alta **sin guardar** (W1-1, W1-2 parcial, W1-4); registrar en `checklists/verification.md`
- [X] T005 [US1] Abrir la ficha de los 10 pacientes Synthea en producción y registrar por paciente [data-model.md](./data-model.md) `SamplePatient.name`, `SamplePatient.vitals`, `SamplePatient.conditions`, `SamplePatient.medications` y `SamplePatient.result` (SC-002); abrir al menos un historial (W2-1 a W2-12)
- [X] T006 [US1] Estados transversales (FR-003), uno por fila de [data-model.md](./data-model.md) `CrossCuttingState`: cargando por sección, vacío y error con *Retry* (petición bloqueada en la página) en producción; guardando y confirmación en producción si T007 se autoriza, y si no en localhost contra el mismo servidor; registrar dónde se verificó cada uno
- [X] T007 [US1] Escrituras (W1-2 guardado, W1-3 editar, archivo y eliminación): **pedir confirmación explícita al responsable** antes de enviar formularios en producción con un paciente ficticio de prueba, que se archiva y elimina al terminar (FR-005). Sin confirmación: correr `npm run e2e:patients` y registrar esos requisitos como cubiertos por el e2e (research R6)
- [X] T008 [US1] Corregir dentro de la spec los defectos que impidan un requisito del challenge; registrar el resto como `pending` con motivo (FR-004)

**Checkpoint**: producción verificada.

---

## Phase 4: User Story 2 - Correr la app en local con el README (Priority: P2)

**Goal**: README en inglés suficiente para un tercero.

**Independent Test**: un tercero sigue solo el README y ve la lista de pacientes en local.

- [X] T009 [P] [US2] Tomar las tres capturas de research R4 en producción a 1440 px, sin herramientas de desarrollo, y guardarlas en `docs/screenshots/` (`patients-list.jpg`, `patient-chart.jpg`, `new-patient-validation.jpg`)
- [X] T010 [US2] Reescribir `README.md` en inglés con las 12 secciones de [contracts/deliverables.md](./contracts/deliverables.md) §README, incluidas las capturas de T009, la tabla de scripts actual de `package.json` y la URL de producción; sin la URL del servidor, el host del challenge, el tenant ni tokens (FR-006 a FR-016; depende de T009)
- [X] T011 [US2] Correr `node scripts/check-secrets.mjs README.md docs/screenshots` y, con los valores reales cargados, `node --env-file=.env.local scripts/check-secrets.mjs README.md docs/screenshots`; ambos `OK` (SC-004; depende de T002, T010)
- [X] T012 [US2] Pedir al responsable que una persona externa siga el README (quickstart §3, SC-003); registrar el resultado y el tiempo en `checklists/verification.md`, o `pending` con motivo si no es posible antes de la entrega

**Checkpoint**: README listo.

---

## Phase 5: User Story 3 - Entender la app desde la página About (Priority: P3)

**Goal**: About completa según el diseño.

**Independent Test**: `/about` coincide con `About.dc.html` y muestra la versión en el pie.

- [X] T013 [P] [US3] Reescribir `src/features/about/AboutPage.tsx` según [contracts/deliverables.md](./contracts/deliverables.md) §About y `docs/design/screens/source/About.dc.html` (research R2): propósito, *Decision support only*, *Synthetic data only*, *What this version does* (con el historial y la carga rápida), *Regulatory references*, *Server and performance*, y el pie [data-model.md](./data-model.md) `ReleaseVersion.aboutFooter` con `__APP_VERSION__` (depende de T001)
- [X] T014 [US3] Verificar `/about` en localhost (quickstart §2) y registrar en `checklists/verification.md`

**Checkpoint**: About lista.

---

## Phase 6: User Story 4 - Publicar la versión de entrega (Priority: P4)

**Goal**: etiqueta `v0.1.0-challenge` publicada y coherente con About.

**Independent Test**: la etiqueta existe sobre el commit del merge y About en producción dice `Version 0.1.0`.

- [ ] T015 [US4] Tras el merge del PR de esta spec: crear y publicar la etiqueta anotada [data-model.md](./data-model.md) `ReleaseVersion.tag` sobre el commit del merge (research R7). Si la sesión no tiene permiso, entregar al responsable el comando exacto para `! <comando>`
- [ ] T016 [US4] Verificar en producción que About muestra `Version 0.1.0` (SC-005) y registrar el cierre en `checklists/verification.md` (vía un PR corto de documentación)

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T017 [P] Documentación: agregar **D24** (README en inglés, 2026-12-01) a la tabla de decisiones de `docs/PLAN.md`, marcar la aceptación de la Fase 3 y actualizar `docs/HANDOFF.md` (Hito A entregado; siguiente paso: Hito B) (FR-023, FR-024)
- [X] T018 Correr `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `node scripts/check-secrets.mjs`; todo en verde
- [ ] T019 Push y PR con la descripción completa; pedir al responsable que revise el preview de Vercel (`/about`, protegido) y el README renderizado en GitHub (definición de terminado de la constitución); avisar cuando esté completo para el merge

---

## Dependencies & Execution Order

- **Setup**: T001 ∥ T002. **Foundational**: T003.
- **US1** (T004–T008): necesita T003; T008 depende de lo que encuentren T004–T007.
- **US2**: T009 → T010 → T011; T012 al final (depende de una persona externa). T009 conviene después de T013, para que las capturas muestren la versión final.
- **US3**: T013 (después de T001) → T014. Independiente de US1 y US2.
- **US4**: después del merge (T019); T015 → T016.
- **Polish**: T017 en cualquier momento antes de T019; T018 → T019.

### Parallel Opportunities

- T001 ∥ T002; T009 ∥ T013 ∥ T017 (archivos distintos).

---

## Parallel Example

```bash
# Archivos distintos, sin dependencias entre sí:
Task: "T009 capturas en docs/screenshots/"
Task: "T013 src/features/about/AboutPage.tsx"
Task: "T017 docs/PLAN.md D24 + HANDOFF"
```

---

## Implementation Strategy

### MVP First

1. Setup + Foundational.
2. US1: verificación en producción (es el criterio de aceptación del challenge).

### Incremental Delivery

1. US1 → producción verificada.
2. US3 → About completa (cambio de UI pequeño).
3. US2 → README con capturas (después de About, para que las capturas reflejen la versión final).
4. PR → merge → US4 (etiqueta).

---

## Notes

- Las escrituras en producción (T007) y la etiqueta (T015) necesitan confirmación o acción del responsable.
- Commits en inglés con prefijo y atribución; un commit por tarea o grupo lógico.
