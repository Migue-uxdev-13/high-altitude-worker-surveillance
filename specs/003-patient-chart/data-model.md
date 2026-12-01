# Data model: 003-patient-chart

Modelos derivados (no se guardan) que producen las funciones puras de `src/domain/` a partir de
recursos FHIR R4. La ficha no escribe en el servidor.

## VitalKey y catálogo

`VitalKey` = `'spo2' | 'blood-pressure' | 'heart-rate' | 'respiratory-rate' | 'body-temperature' |
'body-weight' | 'body-height' | 'bmi'`, en ese orden de presentación (FR-009, VitalTile.md). Las
claves coinciden con `src/fhir/codes.ts`; los códigos se obtienen con `codesFor(key)`.

| Key | Etiqueta UI | Códigos (equivalentes) | Unidad UCUM esperada | Visible |
|---|---|---|---|---|
| `spo2` | SpO₂ | 2708-6, 59408-5 | `%` | `%` |
| `blood-pressure` | Blood pressure | 85354-9 (comp. 8480-6, 8462-4) + sueltas 8480-6, 8462-4 | `mm[Hg]` | `mmHg` |
| `heart-rate` | Heart rate | 8867-4 | `/min` | `/min` |
| `respiratory-rate` | Respiratory rate | 9279-1 | `/min` | `/min` |
| `body-temperature` | Temperature | 8310-5 | `Cel` | `°C` |
| `body-weight` | Weight | 29463-7 | `kg` | `kg` |
| `body-height` | Height | 8302-2 | `cm` | `cm` |
| `bmi` | BMI | 39156-5 | `kg/m2` | `kg/m2` |

## VitalReading

Una medición normalizada (entrada del historial y base del resumen).

| Campo | Tipo | Origen FHIR | Regla |
|---|---|---|---|
| `key` | `VitalKey` | `Observation.code` | Por conjunto de equivalentes |
| `value` | `number` | `valueQuantity.value` | En PA: sin valor propio |
| `systolic`, `diastolic` | `number?` | `component[code=8480-6 / 8462-4].valueQuantity.value` o la obs. suelta | Solo PA |
| `unit` | `string?` | `valueQuantity.unit` o `.code` | Se muestra con `displayUnit` |
| `date` | `string` (ISO) | `effectiveDateTime` → `effectivePeriod.start` → `issued` | Sin fecha: se descarta |
| `sourceId` | `string` | `Observation.id` | Trazabilidad (principio IV) |

Validación: se ignoran observaciones sin valor numérico; el servidor ya filtra
`status=final,amended,corrected` (FR-016) y la función repite el filtro para los fixtures.

## VitalSummary (lo que muestra un VitalTile)

| Campo | Tipo | Regla |
|---|---|---|
| `key` | `VitalKey` | — |
| `reading` | `VitalReading \| null` | `null` → "Not recorded" (FR-010) |
| `display` | `string` | `"97"`, `"128/82"`, `"Systolic 128"` (PA parcial), `"36.6"` |
| `unit` | `string?` | Visible (`°C`, `mmHg`) |
| `calculated` | `boolean` | Solo IMC (FR-013): "calculated from weight and height" |
| `stale` | `boolean` | `date` estrictamente más de 12 meses antes de hoy (FR-015) |

Funciones: `latestBloodPressure(panel, systolic, diastolic)`, `bmiSummary(bmi, weight, height)`,
`summarizeVitals(latestByCode, today)`, `vitalReadingFrom(observation, key)`,
`isOlderThanMonths(date, months, today)`, `displayUnit(ucum)`, `formatVitalValue(reading)`.

## ConditionItem

| Campo | Tipo | Origen FHIR | Regla |
|---|---|---|---|
| `id` | `string` | `Condition.id` | — |
| `name` | `string` | `code.text` → primer `coding.display` | Sin la etiqueta semántica final; "Unnamed condition" si no hay |
| `kind` | `'disorder' \| 'finding'` | `code` | `classifyCondition` (research R5) |
| `onset` | `string?` | `onsetDateTime` → `onsetPeriod.start` → `recordedDate` | "Since 2 Mar 2019"; sin fecha: se omite |

Filtro (FR-020): `clinicalStatus` ∈ {active, recurrence, relapse} (servidor) y
`verificationStatus` ∉ {refuted, entered-in-error} (cliente).

`ConditionGroups` = `{ disorders: ConditionItem[]; findings: ConditionItem[] }`, cada grupo ordenado
por `onset` descendente (sin fecha al final). Función: `groupConditions(conditions)`.

## MedicationItem

| Campo | Tipo | Origen (Request / Statement) | Regla |
|---|---|---|---|
| `id` | `string` | `id` | Clave: `${source}/${id}` |
| `name` | `string` | `medicationCodeableConcept.text` → `coding[0].display` → `medicationReference.display` | "Unnamed medication" |
| `dose` | `string?` | `dosageInstruction[].text` / `dosage[].text` | Sin etiqueta semántica final; ausente → "No dosage recorded" |
| `date` | `string?` | `authoredOn` / `effectivePeriod.start` → `effectiveDateTime` → `dateAsserted` | "Since …" |
| `source` | `'request' \| 'statement'` | tipo de recurso | "Prescription (MedicationRequest)" / "Reported (MedicationStatement)" |

Filtro: `status = active` en el servidor; la función descarta cualquier otro estado. Orden por
`date` descendente, sin fecha al final; sin deduplicar (research R7). Función:
`activeMedications(requests, statements)`.

## Catálogo: códigos nuevos

Se agregan a `src/fhir/codes.ts` (grupo `condition`) y pasan `validate-codes`:

| Key | SNOMED | Display |
|---|---|---|
| `prediabetes` | 714628002 | Prediabetes |
| `chronic-pain` | 82423001 | Chronic pain |
| `chronic-neck-pain` | 1121000119107 | Chronic neck pain (extensión US) |
| `chronic-low-back-pain` | 278860009 | Chronic low back pain |
