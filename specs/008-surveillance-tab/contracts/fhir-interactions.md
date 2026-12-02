# Contrato: interacciones FHIR (spec 008)

`{pid}` = id del Patient. Todas por el proxy `/api/fhir`. `{BASE}` = base canónica del proyecto.

## Lecturas

| # | Búsqueda | Uso | Medido |
|---|---|---|---|
| 1–18 | Las de `fitnessSearches` (spec 007 [fhir-reads](../../007-fitness-engine/contracts/fhir-reads.md)), reutilizando cachés de la ficha (research R2) | Semáforo | 13–18 s la primera vez |
| 19 | `DiagnosticReport?patient={pid}&code=http://loinc.org\|11524-6&status:not=entered-in-error&_sort=-date&_count=1` | ECG (tabla) | 0,14 s |
| 20 | `Observation?patient={pid}&code={BASE}/CodeSystem/altitude-scores\|psqi-global&status=final,amended,corrected&_sort=-date&_count=1` | PSQI (tabla) | 0,15 s |
| 21 | `DiagnosticReport?patient={pid}&code={BASE}/CodeSystem/altitude-surveillance\|fitness-decision&status:not=entered-in-error&_sort=-date&_count=10` | Decisiones (última + historial) | 0,27 s |

## Escrituras

### Registrar decisión

`POST DiagnosticReport` con `Prefer: return=representation`; cuerpo según
[research.md](../research.md) R1. Respuesta 201 → se antepone a la caché de decisiones.

### Anular decisión

Transacción de la spec 005 (`buildAnnulTransaction`): `PUT DiagnosticReport/{id}` con
`status=entered-in-error` e `If-Match: W/"{versionId}"` + `POST AuditEvent`. 412 → "This decision
changed in another tab" con recarga.

## Seed (`npm run seed:surveillance`)

Por trabajador:
1. Transacción con `POST Patient` + `ifNoneExist: identifier=http://regcivil.cl/Validacion/RUN|{rut}`.
2. Si no hay asignación vigente (`currentAssignmentParams`): `POST Observation` (asignación, spec 006).
3. Por cada evaluación: `GET Encounter?identifier={EVALUATION_IDENTIFIER_SYSTEM}|{uuid}`; si no
   existe, transacción de `buildEvaluationTransaction` (spec 005) con etiqueta `seed`.

Imprime solo nombres y "created / already existed"; nunca el token ni la URL.
