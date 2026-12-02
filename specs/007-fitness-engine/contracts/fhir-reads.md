# Contrato: lecturas FHIR del resumen (spec 007)

Solo `GET`, todas en paralelo por paciente (research R1). `{pid}` = id del Patient; `{today}` =
fecha local. Las de la ficha reutilizan sus funciones existentes.

| # | Búsqueda | Función | Resultados |
|---|---|---|---|
| 1–10 | `Observation?patient={pid}&code={concepto}&status=final,amended,corrected&_sort=-date&_count=1` para `hemoglobin`, `blood-pressure`, `systolic-bp`, `diastolic-bp`, `body-weight`, `body-height`, `bmi`, `creatinine`, `hba1c`, `triglycerides` | `latestObservationParams` | 0–1 |
| 11 | `Observation?patient={pid}&code={altitude-scores}\|framingham-cl&status=final,amended,corrected&_sort=-date&_count=1` | `framinghamParams` (nueva) | 0–1 |
| 12 | `Condition?patient={pid}&clinical-status=active,recurrence,relapse` (máx. 50, `searchByOffset`) | `activeConditionsFilter` | 0–50 |
| 13–14 | `MedicationRequest` y `MedicationStatement` `?patient={pid}&status=active` | `activeMedicationFilter` | 0–50 |
| 15–16 | `DiagnosticReport?patient={pid}&code={stress-test \| chest-xray}&status:not=entered-in-error&_sort=-date&_count=1` | `latestStudyParams` (nueva) | 0–1 |
| 17 | `Encounter?subject=Patient/{pid}&type={evaluation-type}\|&status:not=entered-in-error&_sort=-date&_count=50` | `evaluationListFilter` | 0–50 |
| 18 | `Observation?subject=Patient/{pid}&code=11341-5&date=gt{today}&_sort=-date&_count=2` | `currentAssignmentParams` | 0–2 |

Medido: 12,8 s mediana, 17,6 s máximo por paciente; condiciones es la más lenta (R1).

## Mapper

`toSnapshot(resources, today): FitnessSnapshot` en `src/fhir/fitnessSnapshot.ts`. Entrada: el
Patient y los resultados de las búsquedas 1–18. La altitud y el nombre de la faena salen de la
propia asignación (componente de altitud copiado, spec 006), sin leer la Location. Reglas del mapeo en research R2–R8 y en
[data-model.md](../data-model.md). Excluye recursos anulados aunque el servidor los devuelva.
