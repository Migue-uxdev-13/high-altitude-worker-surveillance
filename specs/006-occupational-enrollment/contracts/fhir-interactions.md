# Contract: interacciones FHIR (spec 006)

Por el proxy `/api/fhir`, con `Cache-Control: no-cache` y duplicación a los 2 s en las lecturas.
`{hoy}` = fecha local `YYYY-MM-DD`. `{OCC}` = `http://loinc.org|11341-5`.

## Escrituras

| Operación | Petición | Notas |
|---|---|---|
| Seed | `POST /` transaction: `Organization` y `Location` con `ifNoneExist` por identificador | Idempotente (R4) |
| Comprobar RUT | `GET Patient?identifier=http://regcivil.cl/Validacion/RUN\|{rut}&_count=1` | Antes de inscribir si se agregó RUT |
| Inscribir | `POST /` transaction `[PUT Patient + ifMatch (si hay RUT nuevo), POST Observation]`, `Prefer: return=representation` | 0,24 s |
| Cambiar de faena | `POST /` transaction `[PUT Observation vigente (end) + ifMatch, POST Observation nueva]` | 0,20 s |
| Terminar | `POST /` transaction `[PUT Observation vigente (end) + ifMatch]` | |

409/412 → "Someone else changed this patient/assignment" con *Reload* (DS62); nada cambia.

## Lecturas y claves de caché

| Clave | Petición |
|---|---|
| `['surveillance', patientId]` | `Observation?subject=Patient/{id}&code={OCC}&date=gt{hoy}&_sort=-date&_count=2` (vigente + detección de "Open period") |
| `['surveillance', patientId, 'history']` | `searchByOffset(Observation, { subject, code: {OCC} }, sort -date, max 50)` |
| `['worksites']` | `searchByOffset(Location, { identifier: '{BASE}/identifier/worksite\|' }, sort name, max 50)` |
| `['worksite', id]` | `GET Location/{id}` |
| `['organization', id]` | `GET Organization/{id}` (mandante, empleador) |
| `['organizations']` | `searchByOffset(Organization, { identifier: '{BASE}/identifier/company-rut\|' }, sort name, max 50)` |
| `['worksite', id, 'enrolled-count']` | `Observation?code={OCC}&focus=Location/{id}&date=gt{hoy}&_summary=count` |
| `['worksite', id, 'enrolled']` | `searchByOffset(Observation, { code, focus, date: 'gt{hoy}' }, sort -date, max 50)` + `GET Patient/{id}` por fila |
| `['home', 'worksites-summary']` | `Location?identifier=…\|&_summary=count` + `Observation?code={OCC}&date=gt{hoy}&_tag={app}&_summary=count` |

No se usa `_include` (10,6 s, R5).

## Actualización de cachés (R6)

| Tras | Se actualiza |
|---|---|
| Inscribir | `['surveillance', pid]` con la nueva; historial antepuesto; `patientKeys.detail(pid)` si cambió el RUT; conteo de la faena +1; resumen de Home +1 |
| Cambiar de faena | `['surveillance', pid]` con la nueva; en el historial, la anterior cerrada y la nueva antepuesta; conteo −1 / +1 |
| Terminar | `['surveillance', pid]` → no inscrito; historial con la cerrada; conteo −1; resumen −1 |
| Eliminar paciente (spec 002) | se quitan `['surveillance', pid]` y su historial |
