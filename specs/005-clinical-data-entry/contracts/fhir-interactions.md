# Contract: interacciones FHIR (spec 005)

Todas pasan por el proxy `/api/fhir`. Las lecturas se duplican a los 2 s (`hedge.ts`) y las
búsquedas mandan `Cache-Control: no-cache`. Las listas se leen con `searchByOffset` (PLAN D23).
Tiempos medidos en el spike 005 (research R2–R5).

## Escrituras

| Operación | Petición | Notas |
|---|---|---|
| Guardar evaluación | `POST /` Bundle `transaction` (Encounter + Observations + DiagnosticReports), `Prefer: return=representation` | 26 entradas ≈ 0,7 s. La respuesta trae recurso + ETag por entrada |
| Comprobar antes de reintentar | `GET Encounter?identifier={BASE}/identifier/evaluation\|{uuid}` | Solo tras un error de red, timeout o 5xx (R3) |
| Agregar condición | `POST Condition` | Responde el recurso + ETag |
| Agregar medicamento | `POST MedicationStatement` | Idem |
| Anular un dato | `POST /` transaction: `PUT {Type}/{id}` con `ifMatch: W/"{versionId}"` + `POST AuditEvent`, `Prefer: return=representation` | ≈ 0,15 s; con ETag vencido → 409 y no cambia nada |
| Anular evaluación | `POST /` transaction: `PUT Encounter/{id}` + `PUT` de cada dato vigente (todos con `ifMatch`) + `POST AuditEvent` | 25 entradas ≈ 0,43 s; todo o nada |

Errores: 409/412 → `FhirError` `conflict` ("Someone else changed this record", *Reload*); 410 o
404 del paciente → "This patient no longer exists"; 5xx o timeout → error con *Retry* (en el
guardado, tras R3).

## Lecturas

| Query (clave TanStack) | Petición | Uso |
|---|---|---|
| `['evaluations', patientId]` | `searchByOffset('Encounter', { subject, type: '{BASE}/CodeSystem/evaluation-type\|', 'status:not': 'entered-in-error' }, { sort: '-date', max: 50 })` | Pestaña *Evaluations* |
| `['evaluation', encId]` | `GET Encounter/{encId}` | Encabezado del detalle; también el origen del historial (R6) |
| `['evaluation', encId, group]` | `searchByOffset('Observation', { encounter: 'Encounter/{encId}', category, status: 'final,amended,corrected' })` para `vital-signs`, `laboratory` y `survey`; `searchByOffset('DiagnosticReport', { encounter, status: 'final,amended,corrected' })` para `studies` | Un grupo del detalle por query |
| `chartKeys.vitalsLatest` · `vitalHistory` · `conditions` · `medications` | Sin cambios (spec 003) | Se actualizan desde las escrituras (R13) |

## Actualización de cachés (R13)

| Tras | Se actualiza |
|---|---|
| Guardar evaluación | `['evaluation', id]` y sus 4 grupos (sembrados con la respuesta); `['evaluations', patientId]` (antepuesta); `vitalsLatest` (por concepto, si es más reciente); historial marcado obsoleto sin volver a buscar |
| Agregar condición / medicamento | `conditions` / `medications` (inserción) |
| Anular dato | Se quita de su query; si era el último valor en `vitalsLatest`, se toma el anterior del historial en caché o, si no está, se vuelve a pedir solo ese concepto (excepción justificada en plan.md) |
| Anular evaluación | Se quita de `['evaluations', patientId]`; se eliminan sus queries; en `vitalsLatest`, los conceptos cuyo último valor era de esa evaluación se resuelven igual que al anular un dato |
| Eliminar paciente (spec 002) | También `['evaluations', patientId]` |
