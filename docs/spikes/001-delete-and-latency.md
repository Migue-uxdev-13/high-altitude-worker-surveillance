# Spike 001: eliminación y latencia del servidor FHIR

> **Fecha:** 2026-11-30 · **Spec:** [001-foundations](../../specs/001-foundations/spec.md) (US4, FR-021, FR-022)
> **Scripts:** `npm run spike:delete`, `npm run spike:latency -- --via-proxy http://localhost:5173/api/fhir`
> **Servidor:** HAPI FHIR 8.8.1 del Medblocks Challenge (R4 4.0.1). Recursos de prueba con `meta.tag` `spike-001`.

## 1. Eliminación

| Pregunta | Petición | Observado | Conclusión |
|---|---|---|---|
| (a) ¿Falla `DELETE Patient` si una Observation lo referencia? | `DELETE Patient/{id}` | `200` *Successfully deleted*; después `GET Patient` → `410`, `GET Observation` → `200` | **No falla.** El servidor no protege la integridad referencial: la Observation queda huérfana |
| (b) ¿Funciona la eliminación en cascada? | `DELETE Patient/{id}?_cascade=delete` | `200`, pero la Observation sigue (`200`) | **No.** `_cascade` se ignora |
| (c) ¿Transacción con `DELETE` desde `$everything`? | `GET Patient/{id}/$everything` | `403` *HAPI-0333: Access denied by rule* | **`$everything` está bloqueado** para este token. Hay que listar los dependientes de otra forma |
| (d) ¿Está disponible `$expunge`? | `POST Patient/{id}/$expunge` | `403` *Access denied by rule* | **No.** No hay purga física posible |
| (e) ¿Se leen versiones antiguas después de eliminar? | `GET Patient/{id}/_history` | `200`, 2 versiones, 1 con el recurso legible | **Sí.** El historial conserva el contenido eliminado |

**Limpieza:** verificada, `Patient?_tag=…|spike-001` → total 0 (el script termina en 0).

### Decisión para la spec 002 (eliminación definitiva, D21)

1. **El borrado de dependientes lo hace la app.** Se buscan los recursos del paciente por tipo con `?patient={id}&_elements=id` (Observation, Condition, MedicationRequest, MedicationStatement, Encounter, DiagnosticReport, Procedure, Immunization, AllergyIntolerance, CarePlan, …) **en paralelo**, y se envía un transaction Bundle con un `DELETE` por recurso, primero los dependientes y al final el Patient.
   - *Pendiente de verificar en la spec 002:* que el transaction con `DELETE` explícitos funcione con este token (no se llegó a probar porque falló `$everything`).
2. **La UI DEBE avisar** que el servidor conserva versiones históricas: no hay `$expunge`.
3. El `AuditEvent` sin datos clínicos se mantiene (principio VI).

## 2. Latencia

Tres repeticiones por consulta, medidas directo contra el servidor (sin proxy):

| Consulta | Mediana (s) | Máximo (s) | Status |
|---|---|---|---|
| `Patient/{id}` | 0,12 | 0,12 | 200 |
| `Patient?name=a&_count=20` | 0,12 | 0,12 | 200 |
| `Observation?patient={id}&code=LOINC\|8867-4&_count=20` | 9,99 | 10,01 | 200 |
| `Observation?patient={id}&category=vital-signs&_count=50` | 22,40 | 22,80 | 200 |
| `Condition?patient={id}` | 16,28 | 19,33 | 200 |

**Costo del proxy** (`Patient/{id}`, proxy menos directo): mediana **0,003 s**, máximo 0,279 s. Cumple el objetivo de < 100 ms en la mediana; el máximo corresponde a la primera petición (arranque del servidor de desarrollo).

### Conclusiones

- Las búsquedas de **Patient** ahora son rápidas (0,1 s; la medición previa daba 11 s). Las búsquedas **por paciente** sobre Observation y Condition siguen lentas (10–23 s). El principio VII de la constitución sigue vigente para la ficha (spec 003).
- **Tiempo límite (FR-008):** con un máximo observado de 22,8 s, se mantienen `maxDuration: 60` en `vercel.json` y `FHIR_TIMEOUT_MS = 55000` (margen de más de 2×). Se confirma o reduce cuando se conozca el límite del plan de Vercel (T025).

## 3. Despliegue

- **Plan:** Vercel Hobby, con Fluid compute. El log de la función muestra *Duration / Maximum: 1m*: se aplica `maxDuration: 60` y el plan lo acepta. Se mantienen 60 s y `FHIR_TIMEOUT_MS = 55000` (T034).
- **Previews protegidos:** Vercel protege los previews con *Vercel Authentication* por defecto (sin sesión responden `302`), lo que impide que terceros usen el proxy de un preview. Producción es pública.
- **Hallazgos al desplegar** (corregidos en los PR #2 y #3):
  1. La función importaba `../server/fhirProxy.ts`; Vercel la compila a ESM JavaScript, así que el import debe ser `.js` (`ERR_MODULE_NOT_FOUND`).
  2. En Vercel la función recibe la ruta original **más** el parámetro `path` del rewrite; el proxy ahora siempre lo elimina (HAPI respondía *Unknown search parameter "path"*).
  3. HAPI repite el id del tenant en los mensajes de `OperationOutcome`; el proxy lo enmascara como `[tenant]`.
- **Verificación:** el preview muestra *Patients on server: 10* (0,9 s) a través del proxy.

## 4. Seguimiento en la spec 002 (2026-11-30)

Hallazgos de la prueba end-to-end de la eliminación (`npm run e2e:patients`); el detalle está en
[`specs/002-patient-management/research.md`](../../specs/002-patient-management/research.md) R5 y R5b.

| Prueba | Resultado |
|---|---|
| `Patient?_id=X&_revinclude=*` (paciente Synthea, 520 recursos) | 211 s (180 s con `_elements=id`): no sirve tras un proxy de 55 s |
| `Patient?_id=X&_revinclude=*&_count=1` | HAPI devuelve solo el Patient: `_count` limita también los `include` |
| Búsqueda por tipo del compartimento, 6 en paralelo, `_elements=id` | 519 recursos en 158 s. El costo crece con los recursos devueltos (~0,8 s cada uno); los tipos vacíos tardan 0,1 s |
| `$get-resource-counts` | 403 |
| Búsquedas repetidas | HAPI reutiliza resultados; `Cache-Control: no-cache` fuerza una búsqueda nueva |
| `AuditEvent?entity=Patient/{id}` | Omite algunos eventos existentes; `_tag` los devuelve todos |

**Decisión:** la app localiza los dependientes por tipo, en páginas de 25 (~20 s cada una), y muestra el progreso.
