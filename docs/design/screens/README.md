# Pantallas del Hito A

> **Estado:** v1, generadas con Claude Design el 2026-11-30 a partir de `docs/DESIGN-SYSTEM.md`.
> *Home* y el header con *Home* se agregaron el 2026-12-01.
> **Previews en vivo:** canvas "HAWS · Hito A screens"
> <https://claude.ai/code/artifact/5289ce78-1a78-467e-97f1-45307209c7d1>.
> **Fuentes:** `source/` guarda una copia exacta de cada artboard (`*.dc.html`), el índice del
> canvas (`canvas.json`), los tokens como CSS (`haws-theme.css`) y el bundle de referencia
> (`ds/haws/components/`).

Los `.dc.html` no se abren solos en el navegador: necesitan el runtime de Claude Design
(`support.js`), que no forma parte del repositorio. Sirven como referencia exacta de estructura,
textos, datos de ejemplo y estilos. Para ver cómo se ven, usa el canvas. **Este README y las
fuentes del repositorio mandan**: si el canvas cambia, se actualizan aquí en el mismo commit.

Estas pantallas son **prototipos**, no código de la app: no usan Mantine ni datos FHIR reales. Cada
spec las traduce a componentes React + Mantine según `docs/design/components/` y `docs/design/theme.ts`.

## Inventario

| Pantalla | Archivo | Fase / spec | Estado que muestra |
| --- | --- | --- | --- |
| Header de la app (componente) | `AppHeader.dc.html` | Fase 0–1 | Navegación Home · Patients · About, activo marcado (DS38) |
| Home | `Home.dc.html` | Pantalla de inicio (sin spec aún) | Saludo, accesos a Patients, New patient y About, *Recently opened* y panel *Signed in as* |
| Lista de pacientes | `Main.dc.html` | Fase 1 · spec 002 | 10 pacientes, búsqueda, *Show archived*, paginación |
| Lista · sin resultados | `PatientsSearch.dc.html` | Fase 1 · spec 002 | Sin resultados, buscando (lento) y error con *Retry* |
| Nuevo paciente | `NewPatient.dc.html` | Fase 1 · spec 002 | Formulario con errores de validación |
| Editar paciente | `EditPatient.dc.html` | Fase 1 · spec 002 | Género *unknown* que obliga a elegir (D6) y conflicto de edición (HTTP 412) |
| Ficha · Overview | `PatientChart.dc.html` | Fase 2 · spec 003 | Signos vitales, condiciones activas, medicamentos activos, menú *More actions* abierto |
| Ficha · estados de sección | `PatientChartStates.dc.html` | Fase 2 · spec 003 | Cargando lento, error y vacío, cada sección por su cuenta |
| Ficha · archivado | `PatientChartArchived.dc.html` | Fase 1–2 | Banner de solo lectura, *Restore patient*, *Delete permanently* |
| Archivar paciente (diálogo) | `ArchiveDialog.dc.html` | Fase 1 · D21 | Motivo opcional |
| Eliminar definitivamente (diálogo) | `DeleteDialog.dc.html` | Fase 1 · D21 | Confirmar con el nombre, motivo obligatorio, aviso de `$expunge` |
| About | `About.dc.html` | Fase 3 | Propósito, disclaimer, datos sintéticos, normativa, servidor |

## Decisiones nuevas que aparecen en las pantallas

Complementan DS1–DS20 de `docs/DESIGN-SYSTEM.md`.

| # | Pantalla | Decisión |
| --- | --- | --- |
| DS21 | Header | En el Hito A la navegación es **Patients · About** (reemplazado por DS38). *Worksites* se agrega con el Hito B. A la derecha, *"Synthetic data · FHIR R4"* |
| DS22 | Todas | Breadcrumb bajo el header en formularios y ficha: `Patients / <nombre> / Edit` |
| DS23 | Lista | Encabezado con `h1` "Patients", una línea de resumen ("10 active patients on the FHIR server. Archived patients are hidden.") y **New patient** (`filled`) a la derecha. Búsqueda "Search by name" y switch *Show archived* en la misma fila |
| DS24 | Lista | Columnas: Name (link + RUT en mono debajo, o "No RUT"), Gender, Birth date (edad), Surveillance ("Not enrolled" en el Hito A) y un botón `dots` *More actions* por fila. Paginación *Previous* / *Next* con "Showing 1–10 · 20 per page" |
| DS25 | Lista | Búsqueda en curso: barra de progreso fina + skeleton, manteniendo los resultados anteriores. Sin resultados: mensaje con el término buscado, sugerencias y **New patient** (`default`) |
| DS26 | Formularios | Ancho máx. 760 px. Una tarjeta con secciones separadas por borde y título `overline`: *Identity*, *Contact* y (al editar) *Record*. Pie en `surface-muted` con *Cancel* + botón principal (*Save patient* / *Save changes*) |
| DS27 | Formularios | Género con radios *Male* / *Female* (D6). Fecha de nacimiento como texto con ayuda "Day, month and year, e.g. 3 Mar 1988." Aviso en el pie: si el RUT ya existe se ofrece el registro existente |
| DS28 | Editar | Sección *Record* con el FHIR id de solo lectura y la nota de que se conservan los identificadores y extensiones que la app no maneja (constitución II). Conflicto de edición (412): alerta `review` "Someone else changed this patient" con **Reload latest version** |
| DS29 | Ficha | En el Hito A solo existe la pestaña *Overview*. Vital signs a todo el ancho (grilla de 4 tiles); debajo, Active conditions y Active medications en dos columnas |
| DS30 | Ficha | Condiciones: hallazgos en un bloque colapsable "Findings (n) · not diseases" (D11). Medicamentos: se indica el origen, "Prescription (MedicationRequest)" o "Reported (MedicationStatement)" (D10). El IMC dice "calculated from weight and height" (D14) |
| DS31 | Ficha | Menú *More actions*: *Archive patient* y *Delete permanently* deshabilitado con la explicación "Archive the patient first." (D21) |
| DS32 | Archivado | Alerta `neutral` "This patient is archived" con fecha, hora y motivo; la ficha es de solo lectura. Acciones: **Restore patient** y **Delete permanently** (`danger-outline`) |
| DS33 | Eliminar | Diálogo: alerta "This cannot be undone" con qué se borra y qué queda (AuditEvent sin datos clínicos ni nombre); escribir el nombre completo; motivo obligatorio (*Duplicate record*, *Created in error*, *Data subject request*, *Other* con detalle); alerta informativa de que el servidor no soporta `$expunge` |
| DS34 | About | Secciones: propósito, *Decision support only*, *Synthetic data only*, qué hace esta versión, referencias normativas (Ley 16.744, DS 594/1999 mod. DS 28/2012, guía MINSAL 2013, Ley 21.668 y CL Core) y servidor/rendimiento. Pie con la versión (ver DS37) |
| DS35 | Eliminar | Los textos de la UI no asumen el género del paciente: "every record linked to this patient" |
| DS36 | Ficha | Las unidades se muestran en su forma legible y se guardan en UCUM: temperatura `°C` en pantalla, `Cel` en el recurso. Los demás códigos UCUM que ya son legibles (`mmHg`, `kg`, `%`) se muestran tal cual |
| DS37 | About | No se muestra la URL del servidor FHIR (constitución III). El pie dice "Version [VERSION] · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy" |
| DS38 | Header | La navegación pasa a **Home · Patients · About**. El nombre de la app enlaza a *Home*, no a la lista |
| DS39 | Home | Es la pantalla al iniciar la app (`/`). Saludo `h1` con el nombre del profesional y la fecha + "Choose where to start." |
| DS40 | Home | Grilla de 2 columnas con cuatro bloques: tarjeta **Patients** (icono `search`, descripción y conteo de pacientes activos), atajo **New patient** en `primary` (lleno), *Recently opened* (los 3 últimos pacientes abiertos, con RUT y fecha, y enlace *All patients*) y tarjeta **About** ("Synthetic data only · FHIR R4") |
| DS41 | Home | Columna lateral *Signed in as*: avatar con iniciales, nombre, rol, clínica, faena y altitud, RUT, email, inicio de sesión, badges *Clinician* y *High-altitude program*, botón *Sign out*; debajo, alerta `info` "Decision support only" |

## Observaciones pendientes

- **Home** (implementada el 2026-12-01; resuelto con el responsable):
  - El panel *Signed in as* y el saludo usan un **perfil de demostración fijo y ficticio**
    (`src/features/home/demoClinician.ts`) hasta que exista inicio de sesión. *Sign out* se ve,
    pero está deshabilitado con el tooltip "Demo profile: sign-in is not available yet".
  - *Recently opened* se guarda en el navegador (`localStorage`, por dispositivo): id, nombre,
    RUT y hora de los 3 últimos pacientes abiertos; se borra el paciente al eliminarlo.
  - El conteo de pacientes activos reutiliza la consulta (y la copia guardada) de la lista y
    carga por su cuenta.
  - *Worksites* (Hito B) no aparece; habrá que agregarle una tarjeta cuando exista.

- **Lista**: la columna *Gender* muestra "Unknown" para registros externos (D6). Es correcto,
  pero conviene confirmar el texto exacto.
- **About**: `[VERSION]` es un placeholder que se llena en el build.
- Faltan: vista a 375 px de cada pantalla (las reglas están en DS15) y modo oscuro de las pantallas.
