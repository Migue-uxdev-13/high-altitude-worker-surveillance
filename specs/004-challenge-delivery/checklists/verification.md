# Verificación de la entrega: 004-challenge-delivery

**Entorno:** producción, <https://high-altitude-worker-surveillance.vercel.app> (versión previa a la
0.1.0: `main` en `df5bf9f`, specs 001–003 integradas). **Fecha:** 2026-12-01.
**Método:** extensión de Chrome sobre la UI de producción; sin herramientas de desarrollo visibles.
Registros según [data-model.md](../data-model.md).

## 1. Requisitos del challenge (`ChallengeRequirement`)

| ID | Requisito | Resultado | Evidencia |
|---|---|---|---|
| W1-1 | Listar pacientes | pass | 11 pacientes activos (10 Synthea + 1 creado en la app), resumen "11 active patients…", "Showing 1–11 of 11 · 20 per page", Previous/Next deshabilitados (una sola página) |
| W1-2 | Crear con validación | pass | Formulario enviado vacío y con datos inválidos: campos obligatorios, "Invalid RUT check digit", "Invalid email address"; nada llega al servidor. Alta válida en §4 |
| W1-3 | Editar | pass | §4 |
| W1-4 | Buscar por nombre | pass | "tre" → Dwana Zora Tremblay y Paul Francisco Tremblay (< 1 s); "zzqx" → "No patients match…" + *New patient* |
| W2-1 | Datos demográficos | pass | Encabezado con nombre, sexo, fecha de nacimiento y edad, RUT o "No RUT", estado |
| W2-2 | PA | pass | 10/10 pacientes con PA `sist/diast mmHg` desde los componentes |
| W2-3 | FC | pass | 10/10 con valor |
| W2-4 | T° | pass | 3/10 con valor; el resto "Not recorded" (Synthea casi no registra temperatura) |
| W2-5 | FR | pass | 10/10 con valor |
| W2-6 | SpO₂ | pass | 1/10 con valor (Homenick); el resto "Not recorded" (esperado, spec 003) |
| W2-7 | Talla | pass | 10/10 con valor |
| W2-8 | Peso | pass | 10/10 con valor |
| W2-9 | IMC | pass | 10/10 con valor (registrado o calculado) |
| W2-10 | Condiciones activas | pass | Enfermedades en la lista y hallazgos en "Findings (n) · not diseases" (tabla §2) |
| W2-11 | Medicamentos activos | pass | 8/10 con prescripciones activas, con dosis u "No dosage recorded" y origen |
| W2-12 | Historial de signos vitales (valor agregado) | pass | Ver §5 |

## 2. Los 10 pacientes de ejemplo (`SamplePatient`)

Ficha abierta en producción, sección por sección, sin errores. Tiempo hasta que las tres secciones
quedan listas: 0,8–1,0 s por paciente.

| `SamplePatient.name` | `vitals` (de 8) | `conditions` (enf. / hallazgos) | `medications` | `result` |
|---|---|---|---|---|
| Wallace Raymond Effertz | 7 (sin SpO₂) | 0 / 1 | 0 | pass |
| Eunice Diann Fay | 6 (sin SpO₂, T°) | 0 / 1 | 1 | pass |
| Augusta Jonelle Homenick | 8 | 2 / 7 | 3 | pass |
| Clarinda Serena O'Connell | 6 (sin SpO₂, T°) | 5 / 7 | 1 | pass |
| Jody Monahan | 6 (sin SpO₂, T°) | 3 / 8 | 3 | pass |
| Eliseo Laverne Nader | 6 (sin SpO₂, T°) | 3 / 9 | 4 | pass |
| Rosario Ortiz | 6 (sin SpO₂, T°) | 6 / 7 | 4 | pass |
| Dwana Zora Tremblay | 7 (sin SpO₂) | 0 / 4 | 1 | pass |
| Paul Francisco Tremblay | 7 (sin SpO₂) | 3 / 6 | 5 | pass |
| Ezekiel Leslie Walter | 6 (sin SpO₂, T°) | 2 / 6 | 0 | pass |

Pacientes sin enfermedades muestran "No active diseases recorded." con el bloque de hallazgos; sin
medicamentos, "No active medications recorded.".

## 3. Estados transversales (`CrossCuttingState`)

| Estado | Resultado | Dónde |
|---|---|---|
| Cargando por sección | pass | Ficha de Rosario Ortiz sin caché: las tres secciones con esqueleto y `aria-busy` a la vez |
| Vacío | pass | Búsqueda "zzqx" (mensaje + *New patient*); secciones vacías de pacientes sin medicamentos |
| Error con *Retry* | pass | Petición de Condition bloqueada en la página: solo *Active conditions* muestra error con "Other sections are not affected." y **Retry**; al desbloquear, *Retry* recupera la sección |
| Guardando | pass | Alta de "Test Delivery" (§4): botón con spinner y *Cancel* deshabilitado; eliminación: "Finding linked records… 0 found" con spinner |
| Confirmación | pass | Notificaciones "Patient created", "Changes saved" y "Patient archived" (§4) |

## 4. Escrituras (alta, edición, archivo y eliminación)

Autorizado por el responsable el 2026-12-01. Paciente ficticio **Test Delivery** (femenino, 1 Jan 1990,
sin RUT) en la UI de producción:

| Paso | Resultado |
|---|---|
| Alta | pass: "Patient created" y ficha nueva con 8 × "Not recorded" y secciones vacías |
| Edición (email `test.delivery@example.org`) | pass: "Changes saved"; la página de edición muestra el FHIR id y la nota de datos preservados |
| Archivo (motivo "Spec 004 delivery test") | pass: "Patient archived"; banner de solo lectura con fecha y motivo; el resumen clínico sigue visible; *Restore patient* y *Delete permanently* |
| Eliminación definitiva (nombre exacto + "Created in error") | pass: aviso de `$expunge`, botón deshabilitado hasta completar ambos campos; vuelve a la lista (11 activos); `GET Patient/{id}` → `410` |

El servidor queda como estaba, salvo los `AuditEvent` de archivo y eliminación (sin nombre ni datos
clínicos, constitución VI).

## 5. Historial de signos vitales (W2-12)

Producción, Paul Francisco Tremblay: tile *Blood pressure* → "Blood pressure history" con 10 filas
`sist/diast mmHg` y "Showing 10 of 13"; *Show older measurements* → "Showing 13 of 13"; Escape
cierra y el foco vuelve al tile.

## 6. Página About (US3, localhost)

`/about` con propósito, *Decision support only*, *Synthetic data only*, *What this version does*
(incluye el historial y la carga rápida), *Regulatory references*, *Server and performance* y el pie
"Version 0.1.0 · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy". Sin URL de servidor ni
credenciales (búsqueda de `medblocks` y `http(s)://` en el texto: 0 coincidencias).

## 7. README (US2)

- Capturas en `docs/screenshots/` tomadas en producción: lista filtrada por "tre" (sin el paciente
  creado en la app, por decisión del responsable), ficha de Paul Francisco Tremblay y formulario con
  errores de validación.
- `node scripts/check-secrets.mjs README.md docs/screenshots` → OK (patrón del host) y, con
  `.env.local`, OK con token y URL reales (SC-004).
- **SC-003 (persona externa siguiendo solo el README): pending.** No hay una persona disponible
  antes de la entrega (decisión del responsable, 2026-12-01). No bloquea la etiqueta.

## 8. Cierre (US4, producción, 2026-12-01)

- PR #10 integrado en `main` (merge `d610d96`).
- **SC-005: pass.** El bundle de producción contiene el pie de About con `Version 0.1.0`
  (verificado de nuevo tras el despliegue del merge `1996b55`, PR #11 *Home*).
- **T015: pendiente del responsable.** El modo automático de Claude Code bloqueó la creación y el
  push de la etiqueta. Comando:
  `git tag -a v0.1.0-challenge d610d96 -m "Medblocks FHIR App Challenge delivery"` y
  `git push origin v0.1.0-challenge`.
