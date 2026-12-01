# Contract: interacciones FHIR

Todas vía `fhirClient` (`src/fhir/client.ts`, contrato de la spec 001) a través de `/api/fhir`.
`RUN` = `http://regcivil.cl/Validacion/RUN`; `TAG` = `{PROJECT_TAG_SYSTEM}|app`.

> **Actualizado (PLAN D23, rama `fix/patient-list-latency`):** la lista y la búsqueda ya no piden
> páginas de 20; usan `Patient?{filtros}&_summary=count` + `Patient?{filtros}&_sort=family&_count=1&_offset={k}`
> por fila, en paralelo, y la paginación es por índice. Las filas de abajo describen el diseño original.

| Caso de uso | Petición | Respuesta esperada / manejo |
|---|---|---|
| Lista (activos) | `GET Patient?active:not=false&_count=20&_sort=family&_total=accurate` (no `family,given`: HAPI omite pacientes con orden compuesto; research R6) | Bundle `searchset`; `total`; enlaces `next` y `previous` |
| Lista (con archivados) | Igual, sin `active:not=false` | — |
| Búsqueda | Igual, más `name={term}` (prefijo de cualquier parte del nombre; `:contains` está deshabilitado en el servidor, HAPI-1258) | Sin resultados → `total = 0` |
| Página siguiente / anterior | `GET {link.next}` / `GET {link.previous}` (ya reescritos a `/api/fhir`) | — |
| Leer paciente | `GET Patient/{id}` | `{ resource, etag }`; `404` / `410` → "Patient not found" |
| Crear | `POST Patient` con `meta.tag = TAG`; si hay RUT: `If-None-Exist: identifier=RUN|{rut}` | `201` → creado; `200` → ya existe (`created = false`) → ofrecer abrirlo; `400` / `422` → mostrar `FhirError.message` |
| Editar | `PUT Patient/{id}` con `If-Match: {etag}`; cuerpo = `applyPatientForm(original, form)` | `200` → nuevo ETag; `409` / `412` → conflicto |
| Archivar | `POST /` transaction: `PUT Patient/{id}` (`request.ifMatch = etag`; `active = false` + extensión de archivo) + `POST AuditEvent` (`archive`) | `200` con 2 respuestas; `409` / `412` → conflicto (recargar) |
| Restaurar | `POST /` transaction: `PUT Patient/{id}` (`ifMatch`; `active = true`, sin extensión) + `POST AuditEvent` (`restore`) | Igual que archivar |
| Localizar dependientes | Por cada tipo del compartimento Patient (63, sin `AuditEvent`): `GET {Type}?patient={id}&_elements=id&_count=25` + enlaces `next`, 6 en paralelo (research R5) | Lista de `{type, id}`; abortar con ≥ 1.000 |
| Eliminar | `POST /` transaction: `DELETE {type}/{id}` × N, `DELETE Patient/{id}`, `POST AuditEvent` (`delete`) | `200` → éxito; error → nada aplicado (transacción) |

## Garantías

- Las transacciones son atómicas (semántica de transaction de FHIR R4; verificado en el spike 002
  para `DELETE`).
- `AuditEvent` nunca se borra en la eliminación (se excluye explícitamente).
- Ninguna petición envía nombre, RUT ni datos clínicos dentro del `AuditEvent`.
