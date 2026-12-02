# Verificación: Pestaña Surveillance (spec 008)

> 2026-12-02, localhost (`npm run dev`) contra el servidor FHIR del challenge, con los trabajadores
> de prueba del seed.

## Comprobaciones automáticas

| Comando | Resultado |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | pass · pass · 1106 tests |
| `npm run validate-codes` | 75 válidos |
| `npm run build` + `node scripts/check-secrets.mjs dist` | pass · sin secretos |
| `npm run e2e:patients` | 11/11 |
| `npm run spike:decision` (en el plan) | crear 0,17 s, buscar 0,27 s, anular y dejar de encontrarla; limpieza a 0 |
| `npm run seed:surveillance` ×2 | 3 pacientes, 3 asignaciones y 8 evaluaciones creados · segunda corrida: todo "already existed" |

## Criterios de éxito

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 policitemia en rojo con la razón | pass | Rodrigo Muñoz: "Contraindication found · 1 reason"; "Hemoglobin 18.9 g/dL above 18.5 (male): polycythemia" con valor, fecha (12 Nov 2026), "Recorded in this app", *Transitory* y *Open evaluation*; punto rojo en la pestaña y semáforo compacto en *Overview* |
| SC-002 razón legible en < 30 s | pass (revisión) | La primera razón se abre sola con *Value / Date / Source / Classification* |
| SC-003 decisión < 1 min y persistente | pass | *Fit with restrictions* → "Select at least one restriction." → *Requires follow-up in 3 months* + nota → guardado con toast; tarjeta con "Valid until 12 Nov 2028", la etiqueta, la nota, "Differs from the fitness light…" y "Recorded by"; igual tras recargar |
| SC-004 sin color con datos parciales | pass (diseño y tests) | El semáforo se calcula solo con todas las lecturas listas; con una en error muestra el estado neutro con *Retry* (`useFitness`); los datos faltantes dan amarillo (motor 007) |
| SC-005 secciones sin esperar al semáforo | pass | Decisión, exposición y exámenes son queries propias; el semáforo carga en su panel |
| SC-006 seed sin duplicados | pass | Segunda corrida sin creaciones |

## Escenarios del quickstart

| § | Resultado |
|---|---|
| 1 Trabajadores de prueba | pass |
| 2 Semáforo | pass: Rodrigo rojo; Valentina verde con alerta SEREMI "Extreme altitude (5,520 m)" y Lake Louise 7 sin efecto; Renata (no inscrita) con la tarjeta DS74 y *Enroll in surveillance* |
| 3 Decisión | pass (registro y persistencia). Anulación: misma transacción de la spec 005; no ejecutada en el navegador |
| 4 Exámenes y compacto | pass: Rodrigo con examen periódico y Rx *Valid*, Hb 18,9; Valentina con examen de extrema altitud, Rx y test de esfuerzo normal; compacto en *Overview* solo para inscritos |
| 5 Comprobaciones | pass |

## Hallazgo corregido durante la validación

- La alerta SEREMI no aparecía bajo el semáforo (el panel no mostraba las notas del resultado). Se
  agregó como alerta `review` con ícono de montaña (DS67) y se verificó con Valentina Díaz.

## Pendiente de revisión manual

- Vista a 375 px de la pestaña y el diálogo.
- Anular una decisión desde el navegador.
