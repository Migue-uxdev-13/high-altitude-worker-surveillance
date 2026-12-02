# Data Model: Motor de reglas (spec 007)

Todo vive en memoria; nada se guarda en el servidor (D15, constitución V). Fechas como texto ISO;
`today` es una fecha local `YYYY-MM-DD` que entra como parámetro (research R9).

## Measured (valor medido)

| Campo | Tipo | Regla |
|---|---|---|
| `value` | number | Ya convertido a la unidad canónica y dentro del rango fisiológico (R6); si no, el dato no existe |
| `unit` | string | Unidad canónica: g/dL, mg/dL, kg, cm, kg/m2, mm[Hg], %, ml/min |
| `date` | string | Fecha efectiva del recurso |
| `source` | `'app'` \| `'sample'` | `'app'` si lleva la etiqueta del proyecto |
| `ref` | string | Recurso de origen, por ejemplo `Observation/123` (constitución IV) |

## FitnessSnapshot (resumen del paciente)

| Campo | Tipo | Notas |
|---|---|---|
| `sex` | `'male'` \| `'female'` \| `'unknown'` | `other` y `unknown` de FHIR → `'unknown'` (no evaluable) |
| `birthDate` | string? | |
| `age` | number? | Años cumplidos a `today` |
| `hemoglobin`, `weight`, `height`, `bmi`, `creatinine`, `hba1c`, `triglycerides`, `framingham` | Measured? | Último valor válido de cada concepto (R1, R6); `bmi` puede ser calculado (R6) |
| `bloodPressure` | `{ systolic?, diastolic?, date, source, ref }`? | `latestBloodPressure` (R7) |
| `conditions` | `ConditionFact[]` | Solo de la lista de R3 y los diagnósticos de HTA y diabetes |
| `medicationClasses` | Set de `'antihypertensive'` \| `'lipid-lowering'` \| `'hypoglycemic'` | Clases presentes entre los activos (R2) |
| `unknownMedications` | `{ name, ref }[]` | Activos sin ningún código |
| `stressTest`, `chestXray` | `{ date, result: 'normal' \| 'abnormal' \| 'unspecified', source, ref }`? | Último por código (R5) |
| `lastExam` | `{ type, date, ref }`? | Última evaluación de tipo preocupacional, periódico, esporádico o extrema altitud (R8) |
| `exposure` | `{ worksite, altitude?, extreme: boolean }`? | Asignación vigente (spec 006) |

### ConditionFact

| Campo | Tipo |
|---|---|
| `group` | `'pregnancy'` \| `'sleep-apnea'` \| `'altitude-edema'` \| `'polycythemia'` \| `'heart-failure'` \| `'arrhythmia'` \| `'epilepsy'` \| `'hypertension'` \| `'diabetes'` |
| `confirmed` | boolean (R4) |
| `name`, `date`, `source`, `ref` | texto del código, `onsetDateTime` o `recordedDate`, fuente y recurso |

## Reason (razón)

| Campo | Tipo | Regla |
|---|---|---|
| `rule` | RuleId | Identificador estable (ver `contracts/fitness-engine.md`) |
| `color` | `'red'` \| `'yellow'` | |
| `text` | string | En inglés, con valor, unidad y corte (R11) |
| `values` | `{ label, value, unit?, date?, source?, ref? }[]` | Los datos usados |
| `classification` | `'transitory'` \| `'absolute'` \| `'unclassified'`? | Solo en rojas (FR-002) |

## FitnessResult

| Campo | Tipo | Regla |
|---|---|---|
| `color` | `'green'` \| `'yellow'` \| `'red'` | El más grave de las razones; sin razones, verde (FR-001) |
| `reasons` | Reason[] | Rojas primero, luego amarillas; dentro, orden fijo de reglas (R9) |
| `notes` | string[] | Por ejemplo "Verify SEREMI authorization (MINSAL responsibility)" (FR-009) |
| `message` | `'Evaluated on recorded conditions'` | FR-010 |
| `disclaimer` | `'Decision support. Fitness for work is signed by a physician.'` | Constitución V |
| `validity` | ExamValidity | Incluida para que el reporte y la Fase 7 la muestren |

## ExamValidity

| Campo | Tipo | Regla |
|---|---|---|
| `exam` | `{ type, date, ref }`? | Último examen ocupacional; ausente si no hay |
| `intervalYears` | 1 \| 2 \| 3? | FR-011 (edad a la fecha del examen) |
| `expiresOn` | string? | fecha + intervalo |
| `status` | `'valid'` \| `'due-soon'` \| `'expired'` \| `'none'` | R8 |
| `chestXray` | `'ok'` \| `'older-than-5-years'` \| `'none'` | FR-012 |

## CockcroftGault

Entrada: edad (años), peso (kg), sexo (`male` \| `female`), creatinina (mg/dL). Salida:
`{ value: number (ml/min, 1 decimal), inputs: Measured[] }` o `undefined` si falta un dato o el
sexo no es evaluable (FR-014).
