# Contract: interacciones FHIR de la ficha

Todas son lecturas vía `fhirClient` (`src/fhir/client.ts`) a través de `/api/fhir`, con
`Cache-Control: no-cache` (ya lo envía el cliente). `L` = `http://loinc.org|`;
`ST` = `final,amended,corrected`. Los parámetros los arma `src/fhir/chartSearch.ts` (con tests).

| Caso de uso | Petición | Respuesta / manejo |
|---|---|---|
| Encabezado | `GET Patient/{id}` (ya existe, spec 002) | Igual que la 002 |
| Último valor de un concepto (10 búsquedas: SpO₂, panel de PA, sistólica suelta, diastólica suelta, FC, FR, T°, peso, talla, IMC) | `GET Observation?patient={id}&code={L+c1},{L+c2}…&status=ST&_sort=-date&_count=1` | 0 o 1 recurso; las 10 en paralelo dentro de `vitalsLatest`; si cualquiera falla, la sección queda en error |
| Historial de un concepto | `searchByOffset` sobre `Observation?patient={id}&code={equivalentes}&status=ST` (`_sort=-date`); PA: `code={L}85354-9` | Páginas de 10; "Show older measurements" pide las 10 posiciones siguientes |
| Condiciones activas | `searchByOffset` sobre `Condition?patient={id}&clinical-status=active,recurrence,relapse` (`_sort=_id`, máx. 50) | En el cliente se excluyen `verificationStatus` refuted / entered-in-error |
| Medicamentos activos | En paralelo, `searchByOffset` sobre `MedicationRequest?patient={id}&status=active` y `MedicationStatement?patient={id}&status=active` (`_sort=_id`, máx. 50 c/u) | Se unen con `activeMedications`; si una falla, la sección queda en error (FR-029) |

**No se usa:** `$lastn` (`400`), `$everything` (`403`), `_revinclude` (lento, spec 002 R5),
búsquedas combinadas de todos los vitales (15–27 s, research R1) y búsquedas normales con varios
resultados (~1 s por resultado, PLAN D23).

## Garantías

- Ninguna petición escribe: la ficha es de solo lectura (FR-003).
- Toda búsqueda está acotada por `patient` y, en Observation, por código (FR-008, constitución VII).
- Las búsquedas se abortan al salir de la ficha (`signal` de TanStack Query).
- Búsqueda por posición (`src/fhir/offsetSearch.ts`, research R6b), máx. 50 filas por sección;
  todas las lecturas se duplican a los 2 s (`FAST_READ_HEDGE_MS`).

## Claves de caché (`chartKeys`)

```ts
chartKeys.all(id)                 // ['chart', id]
chartKeys.vitalsLatest(id)        // ['chart', id, 'vitals-latest']
chartKeys.vitalHistory(id, key)   // ['chart', id, 'vital-history', key]   (infinite)
chartKeys.conditions(id)          // ['chart', id, 'conditions']
chartKeys.medications(id)         // ['chart', id, 'medications']
```

Al eliminar un paciente (`useDeletePatient`) se agrega `qc.removeQueries({ queryKey: chartKeys.all(id) })`.
