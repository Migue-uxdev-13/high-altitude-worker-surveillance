# Verificación: Datos ocupacionales e inscripción (spec 006)

> 2026-12-01, localhost (`npm run dev`) contra el servidor FHIR del challenge, con el seed cargado y
> un paciente de prueba ficticio creado en la app ("Spike Inscripcion Prueba", 38 años, RUT ficticio
> agregado al inscribir). Queda inscrito en Pampa Norte como dato de prueba.

## Comprobaciones automáticas

| Comando | Resultado |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | pass · pass · 843 tests |
| `npm run build` + `node scripts/check-secrets.mjs dist` | pass · sin secretos |
| `npm run validate-codes` | 73 válidos (incluye 11341-5 y 74159-5) |
| `npm run e2e:patients` | 11/11 (Hito A intacto, FR-019) |
| `npm run seed:worksites` ×2 | 8 creados · luego 0 creados, 8 existentes (SC-007) |
| `npm run spike:enrollment` (en el plan) | `focus` + `date=gt` correctos; transacciones 0,2 s; `_include` 10,6 s; limpieza a 0 |

## Criterios de éxito

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 inscrito visible en la lista y el encabezado | pass | Inscrito en Cerro Alto (encabezado "Enrolled · Cerro Alto · 4,200 m") y luego cambiado a Pampa Norte: la lista muestra "Pampa Norte · 3,100 m" |
| SC-002 menores no se inscriben | pass | Wallace Raymond Effertz (17 años): *Enroll* deshabilitado con "Only adults (18 or older) can be enrolled."; reglas cubiertas por tests (18 años exactos, sin fecha de nacimiento) |
| SC-003 inscripción < 1 min | pass (estimado) | El diálogo se completó en menos de 1 minuto en la prueba automatizada |
| SC-004 periodos contiguos tras el cambio | pass | Cerro Alto "1 Dec 2026 – 1 Dec 2026 · Ended" y Pampa Norte "1 Dec 2026 – present · Current"; tests de `buildChangeTransaction` |
| SC-005 filas sin esperar a la columna | pass | Cada celda carga por su cuenta (búsqueda de 0–2 resultados); las filas aparecen primero |
| SC-006 Worksites con conteos y extrema marcada | pass | 4 faenas, Cumbre Andina con *Extreme altitude* y "Verify SEREMI authorization"; Pampa Norte con 1 inscrito; detalle con el paciente y enlace |
| SC-007 seed idempotente | pass | Segunda corrida sin duplicados |

## Escenarios del quickstart

| § | Resultado |
|---|---|
| 1 Inscribir con RUT nuevo | pass (RUT guardado en el paciente en la misma transacción) |
| 2 Altitud extrema | pass en el diálogo (aviso SEREMI con Cumbre Andina); la inscripción se hizo en Cerro Alto |
| 3 Validaciones | pass para menor de 18; el resto cubierto por tests de `validateEnrollment` |
| 4 Columna de la lista | pass |
| 5 Cambiar faena | pass; *End exposure* cubierto por tests y por el mismo flujo de transacción (no ejecutado en el navegador para dejar al paciente inscrito) |
| 6 Worksites y detalle | pass |
| 7 Home | pass ("4 worksites · 1 enrolled") |
| 8 Conflicto en dos pestañas | no ejecutado; cubierto por el comportamiento de `If-Match` medido en el spike 005 |
| 9 Archivado | pass por diseño (sección de solo lectura, acciones ocultas); no ejecutado en el navegador |
| 10 Hito A y Fase 4 | pass (`e2e:patients` 11/11) |
