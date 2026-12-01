# Research: 004-challenge-delivery

Decisiones técnicas de la Fase 0. Cada una: **Decisión**, **Razón**, **Alternativas**.

## R1. Versión visible en About

- **Decisión:** `package.json` pasa a `0.1.0` (`npm version 0.1.0 --no-git-tag-version`, que también
  actualiza `package-lock.json`). `vite.config.ts` expone la versión al cliente con
  `define: { __APP_VERSION__: JSON.stringify(version) }`, leída de `package.json`, y se declara en
  `src/globals.d.ts` (`declare const __APP_VERSION__: string`). About muestra
  "Version {__APP_VERSION__} · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy".
- **Razón:** FR-019 y FR-021; la versión sale del build sin variables `VITE_` ni secretos y coincide
  con la etiqueta `v0.1.0-challenge` (SC-005). Vitest no usa `vite.config.ts` de la app para este
  valor, así que el componente no se prueba con él (About no tiene lógica).
- **Alternativas:** variable `VITE_APP_VERSION` en Vercel (otra configuración que mantener); el SHA
  del commit (no es una versión legible para el evaluador; se puede agregar después).

## R2. Contenido de About

- **Decisión:** reescribir `src/features/about/AboutPage.tsx` con los textos de
  `docs/design/screens/source/About.dc.html` (DS34): párrafo de propósito, alertas *Decision support
  only* y *Synthetic data only*, y secciones *What this version does*, *Regulatory references* y
  *Server and performance*, más el pie DS37. *What this version does* agrega el historial de signos
  vitales y la carga rápida de listas, que la pantalla de diseño no conocía (FR-018). Ancho máximo
  760 px, `Title order={2}` por sección, listas con viñetas.
- **Razón:** FR-017 a FR-020; los textos ya están aprobados en el diseño.
- **Alternativas:** cargar el contenido desde un Markdown (agrega una dependencia sin necesidad).

## R3. README en inglés

- **Decisión:** reemplazar `README.md` por una versión en inglés con estas secciones: título y
  resumen; *Live app* (URL de producción); *What it does* (semanas 1 y 2 + archivo/eliminación con
  auditoría); *Screenshots*; *Run it locally* (Node 24, `npm ci`, `.env.local` desde `.env.example`
  con `FHIR_BASE_URL`, `FHIR_TOKEN` y `FHIR_TIMEOUT_MS`, `npm run dev`); *Scripts*;
  *Architecture* (diagrama del proxy, cliente FHIR, búsqueda por posición, peticiones duplicadas,
  caché); *FHIR model* (recursos y sistemas de códigos); *Known server limitations*; *Key decisions*
  (enlaces a PLAN D1–D23, constitución, IA, design system, specs); *Project workflow*; *Disclaimer*.
  La URL base de ejemplo usa un marcador genérico (`https://<your-fhir-server>/fhir/<tenant>`).
- **Razón:** FR-006 a FR-016. El README actual describe la página de verificación de la spec 001,
  que ya no existe.
- **Alternativas:** README bilingüe (descartado por el responsable el 2026-12-01).

## R4. Capturas

- **Decisión:** tres capturas JPEG en `docs/screenshots/`: `patients-list.jpg`,
  `patient-chart.jpg` (paciente Synthea con datos en las tres secciones) y
  `new-patient-validation.jpg` (formulario con errores de validación, sin guardar). Se toman en
  producción con la extensión de Chrome, a 1440 px de ancho, sin herramientas de desarrollo
  abiertas.
- **Razón:** FR-015 y el caso borde de capturas: solo datos sintéticos y sin URL del servidor (la
  barra de direcciones no forma parte de la captura del viewport).
- **Alternativas:** GIF del recorrido (más pesado; puede agregarse después).

## R5. Control de secretos en la documentación

- **Decisión:** `scripts/check-secrets.mjs` acepta archivos además de directorios (si la ruta es un
  archivo, lo revisa directamente) y varias rutas. La CI agrega
  `node scripts/check-secrets.mjs README.md docs/screenshots`; en local, con `.env.local` cargado,
  el mismo comando revisa también los valores reales de `FHIR_TOKEN` y `FHIR_BASE_URL`.
- **Razón:** SC-004 y FR-016/FR-020 de forma automática y repetible; sin imprimir valores
  (constitución III). About queda cubierto por la revisión de `dist/` que ya existe.
- **Alternativas:** revisión manual (no repetible).

## R6. Verificación en producción

- **Decisión:** lista de verificación en `specs/004-challenge-delivery/checklists/verification.md`
  con tres tablas: requisitos del challenge (FR-001), los 10 pacientes de ejemplo con las secciones
  que tienen datos (FR-002) y los 5 estados transversales (FR-003). Se ejecuta con la extensión de
  Chrome en la URL de producción:
  - Lectura: lista, búsqueda, paginación, ficha de los 10 pacientes, historial.
  - **Validación del formulario sin guardar** (errores en línea).
  - **Alta, edición, archivo y eliminación:** se hacen en la UI de producción con un paciente
    ficticio de prueba **solo con la confirmación explícita del responsable** en ese momento (enviar
    formularios en un sitio público es una acción con efectos); si no la da, se cubren con
    `npm run e2e:patients` contra el mismo servidor (ya en verde) y se registra así.
  - Error con *Retry*: bloqueando una petición en la página (como en la 003), sin tocar el servidor.
- **Razón:** FR-001 a FR-005, SC-001, SC-002, SC-006; deja el servidor como estaba.
- **Alternativas:** solo `e2e:patients` (no verifica la UI de producción).

## R7. Etiqueta de la entrega

- **Decisión:** tras el merge, `git tag -a v0.1.0-challenge <sha del merge> -m "Medblocks FHIR App
  Challenge delivery"` y `git push origin v0.1.0-challenge`. Si los permisos de la sesión lo
  bloquean (como ocurrió con el merge), el responsable lo ejecuta con `! <comando>`.
- **Razón:** FR-022 y US4.
- **Alternativas:** GitHub Release (agrega notas; puede crearse después sobre la misma etiqueta).

## R8. Excepción de idioma

- **Decisión:** se registra como **D24** en `docs/PLAN.md` ("README en inglés para los evaluadores
  del challenge; el resto de la documentación sigue en español; decisión del responsable,
  2026-12-01") y en *Complexity Tracking* de este plan, como desviación justificada de la
  constitución (§Restricciones técnicas, idiomas).
- **Razón:** FR-023; la gobernanza de la constitución exige justificar toda desviación en el plan.
- **Alternativas:** enmendar la constitución (MINOR) para permitir README en inglés; más formal pero
  innecesario para una sola excepción.
