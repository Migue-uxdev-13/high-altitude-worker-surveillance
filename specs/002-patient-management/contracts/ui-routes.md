# Contract: rutas, pantallas y estados de la UI

Textos de la UI en inglés. Diseño: `docs/design/screens/` (DS21–DS35) y `docs/design/components/`.

## Shell (todas las rutas)

- **Header (DS21):** marca, navegación *Patients* · *About* (activo marcado) y, a la derecha,
  "Synthetic data · FHIR R4".
- **Breadcrumb (DS22)** en formularios y página del paciente: `Patients / <name> / Edit`.
- **Avisos (toast):** éxito y error de las acciones.

## Rutas

| Ruta | Pantalla | Contenido y estados |
|---|---|---|
| `/` | — | Redirige a `/patients` |
| `/patients` | **Patients** (DS23–DS25) | `h1` "Patients"; resumen "N active patients on the FHIR server. Archived patients are hidden."; **New patient**; búsqueda "Search by name"; switch *Show archived*. Tabla: Name (enlace + RUT en mono o "No RUT"; badge *Archived* si corresponde), Gender, Birth date (edad), Surveillance ("Not enrolled"), menú `⋯` (*Open*, *Edit*, *Archive patient* / *Restore patient*). Pie: *Previous* / *Next*, "Showing a–b of N · 20 per page". **Estados:** cargando inicial (skeleton); buscando (barra fina, resultados anteriores visibles); sin resultados ("No patients match "<term>"" + **New patient**); error (alerta + *Retry*) |
| `/patients/new` | **New patient** (DS26–DS27) | Tarjeta de 760 px como máximo. Secciones *Identity* (given, family, gender Male/Female, birth date con ayuda "Day, month and year, e.g. 3 Mar 1988.", RUT) y *Contact* (phone, email). Pie con *Cancel* y **Save patient**. Errores por campo. RUT duplicado: alerta con *Open existing record* |
| `/patients/:id` | **Patient** (página mínima) | `PatientHeader`: nombre, género, edad (fecha de nacimiento), RUT, badge de estado. Acciones: **Edit**, menú *More actions* (*Archive patient*; *Delete permanently* deshabilitado con tooltip "Archive the patient first."). Si está archivado (DS32): alerta neutral "This patient is archived" + fecha/hora + motivo; acciones **Restore patient** y *Delete permanently* (`danger-outline`); sin *Edit*. Placeholder "Clinical summary arrives in the next release." (lo reemplaza la spec 003). **Estados:** cargando; "Patient not found" (404/410) con enlace a la lista; error + *Retry* |
| `/patients/:id/edit` | **Edit patient** (DS28) | Mismo formulario precargado. Sección *Record*: FHIR id (solo lectura) y la nota "Identifiers and data this app does not manage are preserved." Aviso si el género es other/unknown: "Select Male or Female to continue." Conflicto (409/412): alerta review "Someone else changed this patient" + **Reload latest version**. Paciente archivado → redirige a `/patients/:id` con el aviso "Restore the patient to edit." |
| `/about` | **About** (mínima) | Propósito, *Decision support only*, *Synthetic data only*. Versión completa en la Fase 3 (DS34) |

## Diálogos

| Diálogo | Contenido | Confirmación habilitada cuando |
|---|---|---|
| **Archive patient** (`ArchiveDialog`) | Texto de qué implica (se oculta de la lista; reversible); motivo opcional (≤ 500) | Siempre |
| **Delete permanently** (`DeleteDialog`, DS33/DS35) | Alerta "This cannot be undone": se borran "this patient and every record linked to this patient"; queda un registro de auditoría sin datos clínicos ni nombre. Campo "Type the patient's full name to confirm". Motivo: *Duplicate record* / *Created in error* / *Data subject request* / *Other* (+ detalle). Alerta informativa: "The FHIR server keeps historical versions (no `$expunge`)". Durante la ejecución: "Finding linked records…", luego "Deleting…" | Nombre escrito idéntico al nombre visible (sin espacios extremos; distingue mayúsculas) **y** motivo válido |

## Reglas transversales

- Ningún texto asume el género del paciente (DS35).
- Botones de guardar y confirmar: deshabilitados mientras se envía, con estado "Saving…" o
  "Deleting…".
- Ninguna espera bloquea la pantalla completa (constitución VII).
