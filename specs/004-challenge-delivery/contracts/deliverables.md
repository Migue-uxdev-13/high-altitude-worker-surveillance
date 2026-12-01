# Contract: entregables

## `README.md` (inglés)

Secciones, en este orden (research R3):

1. `# High-Altitude Worker Surveillance` + resumen de 2–3 líneas (FHIR R4, Medblocks FHIR App
   Challenge, apoyo a la decisión, datos sintéticos).
2. `## Live app`: URL de producción.
3. `## What it does`: semana 1, semana 2, archivo/eliminación con auditoría.
4. `## Screenshots`: las tres capturas de `docs/screenshots/`.
5. `## Run it locally`: requisitos, `npm ci`, `.env.local` desde `.env.example` (tabla de variables
   con descripción, sin valores), `npm run dev`, URL local.
6. `## Scripts`: tabla script → descripción de una línea.
7. `## Architecture`: diagrama del proxy; el token solo en el servidor; cliente FHIR; búsqueda por
   posición (D23); peticiones duplicadas; caché por sección.
8. `## FHIR model`: tabla recurso → uso; sistemas de códigos (LOINC, SNOMED CT, RxNorm + ATC,
   UCUM); RUT según CL Core; extensiones locales (`docs/fhir-profiles.md`).
9. `## Known server limitations`: latencia por resultado y pausas al azar; `$everything`,
   `$expunge`, `$lastn` y `:contains` no disponibles; `_cascade` ignorado; el historial conserva
   versiones eliminadas.
10. `## Key decisions & docs`: enlaces a PLAN (D1–D24), constitución, IA, design system,
    modelado FHIR, specs.
11. `## Project workflow`: Spec Kit, rama por spec, CI obligatoria.
12. `## Disclaimer`: apoyo a la decisión; solo datos sintéticos; no usar con pacientes reales.

**Prohibido** (FR-016, SC-004): la URL del servidor del challenge, el host `fhir.medblocks.com`, el id
del tenant, cualquier token. Lo verifica `node scripts/check-secrets.mjs README.md docs/screenshots`.

## Página About (`/about`)

Textos de `About.dc.html` (DS34) con estos cambios:

- *What this version does* agrega: "Shows the history of each vital sign." y "Loads lists quickly
  despite the slow server (one small search per row)." (FR-018).
- Pie: `Version {__APP_VERSION__} · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy` (DS37).
- Sin URL del servidor ni credenciales (FR-020).

## `scripts/check-secrets.mjs`

- `node scripts/check-secrets.mjs [path ...]` (por defecto `dist`): cada ruta puede ser un archivo o
  un directorio. Salida y códigos de salida sin cambios (spec 001 `contracts/cli-scripts.md`).

## Etiqueta

- `v0.1.0-challenge`, anotada, sobre el commit del merge de esta spec en `main`.
