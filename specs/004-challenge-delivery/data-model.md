# Data model: 004-challenge-delivery

Esta spec no agrega ni modifica recursos FHIR. Los "datos" son los registros de la verificación y
la versión de la entrega.

## ChallengeRequirement (fila de `checklists/verification.md`)

| Campo | Regla |
|---|---|
| `id` | `W1-1`… `W1-4` (semana 1), `W2-1`… `W2-12` (semana 2) |
| `requirement` | Texto del requisito (brief §4) |
| `result` | `pass` · `fail` · `pending` |
| `evidence` | Paciente, pantalla y fecha; o motivo si es `pending` |

Semana 1: listar · crear con validación · editar · buscar por nombre.
Semana 2: demográficos · PA · FC · T° · FR · SpO₂ · talla · peso · IMC · condiciones activas ·
medicamentos activos · (historial, valor agregado).

## SamplePatient (fila de la tabla de los 10 pacientes)

| Campo | Regla |
|---|---|
| `name` | Nombre visible (sintético) |
| `vitals` | Cuántos de los 8 indicadores tienen valor |
| `conditions` | Enfermedades / hallazgos |
| `medications` | Cantidad |
| `result` | `pass` si la ficha abre completa, sin pantalla en blanco ni error no recuperable (SC-002) |

## CrossCuttingState

| Estado | Dónde se verifica |
|---|---|
| Cargando por sección | Ficha (skeleton por sección) |
| Vacío | Ficha de paciente sin datos o búsqueda sin resultados |
| Error con *Retry* | Ficha con una petición bloqueada en la página |
| Guardando | Formulario (botón en carga) o diálogo de archivo |
| Confirmación | Notificación tras guardar o archivar |

## ReleaseVersion

| Campo | Valor |
|---|---|
| `version` | `0.1.0` (`package.json`) |
| `tag` | `v0.1.0-challenge` sobre el commit del merge |
| `aboutFooter` | `Version 0.1.0 · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy` |
