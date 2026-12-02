# Verificación: Motor de reglas (spec 007)

> 2026-12-02, local y contra el servidor FHIR del challenge (solo lectura).

## Comprobaciones automáticas

| Comando | Resultado |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | pass · pass · 1041 tests |
| `npm run validate-codes` | 75 válidos (incluye verapamilo 897685 / C08DA01) |
| `npm run build` + `node scripts/check-secrets.mjs dist` | pass · sin secretos |
| `npm run e2e:patients` | 11/11 (Hito A intacto) |
| `npm run spike:fitness` (en el plan) | 12,8 s mediana, 17,6 s máx. por paciente |
| `npm run fitness:report` | 13 pacientes en 121 s, 0 sin evaluar; recursos con la etiqueta del proyecto iguales antes y después (app: 4 Patient, 52 Observation, 3 Condition, 3 Encounter, 4 DiagnosticReport, 1 MedicationStatement, 38 AuditEvent; seed: 4 Organization, 4 Location) |

## Criterios de éxito

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 cada regla con caso y borde | pass | `rules.test.ts`, `validity.test.ts`, `cockcroftGault.test.ts`: Hb 18,5/18,6 H y 17,5/17,6 M, 12/11,9 y 11/10,9; IMC 35/35,1; Framingham 9/10 (con test normal, anormal, de 13 meses y con hipolipemiante); HbA1c 6,9/7; CG 60,0/59,9; TG 500/501; PA 139/89 vs 140/89 y 139/90; IMC 30–35 × Framingham 6–9; extrema altitud; 12 meses exactos vs + 1 día; Framingham a los 34/35/74/75 años; vigencia en el día del vencimiento, 30 y 31 días; Rx 5 años exactos vs + 1 día |
| SC-002 casos del brief §8 | pass | `evaluate.test.ts`: verde; rojo por policitemia; amarillo por PA 145/92; rojo por IMC 36; amarillo por examen vencido (52 años); rojo por faena a 5.600 m sin test de esfuerzo + nota SEREMI; Lake Louise no es entrada del motor |
| SC-003 determinismo | pass | Mismo resumen y fecha → resultado idéntico; `today` es parámetro, ninguna función lee el reloj |
| SC-004 razones trazables | pass | Cada razón con valor, unidad, corte, fecha, fuente (`app`/`sample`) y recurso; revisadas en el reporte real (por ejemplo "Hemoglobin 11.1 g/dL below 12 (male): anemia · 2022-04-10 · sample · Observation/…") |
| SC-005 reporte < 5 min sin escrituras | pass | 121 s; conteos iguales antes y después; solo `GET` |

## Revisión clínica del reporte real

- **Renata Alvarado** (evaluación preocupacional completa de la app): verde.
- **Paul Francisco Tremblay**: rojo por HTA tratada no controlada (PA 213/90 de la evaluación de la app).
- **Ezekiel Leslie Walter**: rojo por anemia (Hb 11,1 de 2022, también marcada como desactualizada) y
  amarillo por PA 144/92 sin diagnóstico de HTA.
- Los demás pacientes de Synthea salen amarillos: sin examen ocupacional ni Rx de tórax registrados y
  con datos de más de 12 meses. Es lo esperado (constitución V: nunca verde sin datos).
- Medicamentos fuera del catálogo listados por el reporte: ninguno de clase antihipertensiva,
  hipolipemiante o hipoglicemiante además del verapamilo ya agregado (research R2).

## Escenarios del quickstart

| § | Resultado |
|---|---|
| 1 Reglas y bordes | pass |
| 2 Casos del brief | pass |
| 3 Mapper con datos de ejemplo | pass (`fitnessSnapshot.test.ts`, `fitnessSearch.test.ts`, con fixtures de Synthea) |
| 4 Reporte con el servidor | pass |
| 5 Comprobaciones del proyecto | pass |
