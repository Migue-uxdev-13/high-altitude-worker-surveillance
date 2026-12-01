# Verificación: Registro de datos clínicos (spec 005)

> 2026-12-01, localhost (`npm run dev`) contra el servidor FHIR del challenge, con un paciente de
> prueba ficticio creado en la app ("Spike Evaluacion Prueba", sin RUT), que quedó **archivado**
> al final. Todos sus recursos llevan la etiqueta del proyecto.

## Comprobaciones automáticas

| Comando | Resultado |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | pass · pass · 743 tests |
| `npm run build` + `node scripts/check-secrets.mjs dist` | pass · sin secretos en el bundle |
| `npm run validate-codes` | 67 válidos · 0 inválidos · 0 sin verificar |
| `npm run e2e:patients` | 11/11 (Hito A intacto, SC-009) |
| `npm run spike:entry` (en el plan) | transacción 26 entradas 0,70 s; anulación 0,15 s; 409 atómico; limpieza a 0 |

## Criterios de éxito

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 evaluación completa en una operación | pass | Periódica con PA, FC, SpO₂, peso, talla (IMC 26.1 calculado), Hb, glucosa, Lake Louise y ECG: "Evaluation saved", detalle con los 4 grupos, *Overview* con PA 128/82 y SpO₂ 93 con la fecha de la evaluación. Los tests cubren la evaluación completa de 24 entradas |
| SC-002 fallo sin datos a medias y sin perder lo ingresado | pass (diseño + tests) | La transacción es atómica (spike R2/R5); el asistente conserva el estado ante error y el reintento busca antes por identificador (R3). No se forzó un fallo de red en el navegador |
| SC-003 detalle tras guardar < 2 s sin búsqueda | pass | Navegación inmediata al detalle sembrado con la respuesta de la transacción |
| SC-004 evaluación periódica en < 3 min | pass (estimado) | El flujo de prueba (8 campos + 1 examen + ECG) se completó en ~2 min con automatización; falta medirlo con una persona |
| SC-005 valores de tipeo detectados | pass | Hb 26 → "Unusual value (plausible range 3–25 g/dL)" + *Confirm unusual value*; glucosa 0 → "Not a valid value. Must be greater than 0 mg/dL."; 265 tests de rangos |
| SC-006 `validate-codes` con los códigos nuevos | pass | 67/67, incluye los 15 de research R7 |
| SC-007 anulación inmediata + auditoría sin nombre ni valores | pass | Hb anulada: desaparece del detalle; en el servidor `status = entered-in-error`, valor y demás elementos intactos, versión 2; `AuditEvent` con `subtype entered-in-error`, motivo `wrong-value` y referencias, sin nombre ni valores. Anular la evaluación (9 datos vigentes): desaparece de la lista y *Overview* queda en "Not recorded" |
| SC-008 condición o medicamento visible < 2 s | pass | *Sleep apnea* (provisional, "added in this app") y *Losartan* ("Reported (MedicationStatement)") aparecen al instante; *Losartan* anulado desaparece |
| SC-009 Hito A sin degradar | pass | `e2e:patients` 11/11; *Overview* sin cambios visibles fuera de las acciones nuevas |

## Escenarios del quickstart

| § | Resultado |
|---|---|
| 1 Evaluación completa | pass |
| 2 Validación (requeridos, inusual, inválido, PA incompleta) | pass |
| 3 Fallo del guardado (Offline) | no ejecutado en navegador (ver SC-002) |
| 4 Salir sin guardar | pass por diseño (`useBlocker` + `beforeunload`); el diálogo no se forzó en la prueba |
| 5 Lista y detalle | pass |
| 6 Condición y medicamento | pass (duplicado y *Pregnancy* oculta cubiertos por tests) |
| 7 Anular un dato | pass |
| 8 Conflicto en dos pestañas | no ejecutado; cubierto por el spike (409 atómico) y la lógica de releer |
| 9 Anular la evaluación | pass |
| 10 Paciente archivado | pass: sin *New evaluation*, *Add …* ni menús; la URL del asistente redirige con aviso |
| 11 Teclado y 375 px | **pendiente**: el navegador de prueba no aplicó el cambio de ancho; revisar a mano |
| 12 Hito A intacto | pass |
