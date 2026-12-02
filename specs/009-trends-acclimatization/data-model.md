# Data Model: Tendencias y aclimatación (spec 009)

Nada se guarda: todo se deriva al mostrar de recursos FHIR existentes (constitución V).

## 1. TrendTopic

`'hemoglobin' | 'blood-pressure' | 'bmi' | 'spo2'` — clave del catálogo (`src/fhir/codes.ts`).

| Campo | Regla |
|---|---|
| `label` | *Hemoglobin* · *Blood pressure* · *BMI* · *SpO₂* |
| `unit` | g/dL · mmHg · kg/m² · % |
| `emptyText` | "No hemoglobin recorded" · "No blood pressure recorded" · "No BMI recorded" · "No SpO₂ recorded" |

## 2. Cutoff

| Campo | Tipo | Regla |
|---|---|---|
| `value` | number | De `src/domain/fitness/thresholds.ts` (mismos números que el motor) |
| `label` | string | "Polycythemia 18.5", "Anemia 12", "139", "89", "30", "35" |
| `direction` | `'above' \| 'below'` | Sentido en que un punto queda fuera |
| `series` | `'value' \| 'systolic' \| 'diastolic'` | PA: 139 aplica a la sistólica, 89 a la diastólica |

`cutoffsFor(topic, sex)`: Hb según sexo (sin cortes si el sexo no es `male`/`female`, con
`note: 'Cut-offs depend on sex'`); PA 139/89; IMC 30 y 35; SpO₂ ninguno (research R4).

## 3. TrendPoint

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | id del Observation |
| `date` | string (ISO) | `effectiveDateTime` o `effectivePeriod.start`; sin fecha → se omite |
| `value` | number | Hb convertida a g/dL; IMC; SpO₂ % |
| `systolic`, `diastolic` | number? | Solo PA (componentes del panel) |
| `unit` | string | Unidad de visualización del tema |
| `source` | `'app' \| 'sample'` | Etiqueta del proyecto → `app` |
| `evaluationType` | string? | Tipo de la evaluación de la app si `encounter` apunta a una |
| `mark` | string? | "Above 18.5", "Below 12", "Above 139/89", "Above 35"… (research R4) |

`trendPoints(observations, topic, sex, evaluations)`: orden por fecha ascendente (para el
gráfico); excluye valores sin unidad reconocible (`skipped` cuenta cuántos).

## 4. TrendSummary (fila y resumen en texto)

| Campo | Regla |
|---|---|
| `last` | Último valor con unidad ("18.9 g/dL", "128/82 mmHg") |
| `date` | Fecha del último valor |
| `count` | Resultado de la cuenta (`_summary=count`) |
| `mark` | Marca del último valor |
| `capped` | `count > 20` → "Last 20 measurements" |
| `text` | "Last 18.9 g/dL on 1 Dec 2026 · 3 measurements · crossed the polycythemia cut-off" (DS76); con un punto, "One measurement: no trend yet" |
| `openable` | `count > 0` |

## 5. AcclimatizationControl

Desde una evaluación de la app (`Encounter`) de tipo `acclimatization-*` y sus tres lecturas.

| Campo | Tipo | Regla |
|---|---|---|
| `encounterId` | string | |
| `kind` | `'arrival' \| '24h' \| '48h'` | Del código del tipo |
| `dateTime` | string | `period.start` |
| `recordedBy` | string? | `participant[].individual.display` |
| `spo2` | number? | Observation SpO₂ del encuentro |
| `bp` | `{ systolic?, diastolic? }`? | Panel de PA del encuentro |
| `symptoms` | `Record<'headache'\|'gastrointestinal'\|'fatigue'\|'dizziness', number \| undefined>` | Componentes `lls-*` (0–3) |
| `total` | number \| `'incomplete'` \| undefined | Suma solo con los cuatro síntomas; sin Lake Louise → `undefined` |
| `functional` | number? | `lls-functional`; no suma al total |
| `alert` | DescendAlert? | Solo en el control elegido por `ascentAlert` |

## 6. DescendAlert

| Campo | Regla |
|---|---|
| `reasons` | "3 points in headache" (por síntoma en 3) y "Total 7 above 6" (total > 6) |

`descendAlert(control)`: `undefined` si ningún síntoma registrado vale 3 y el total no supera 6
(total 6 → sin alerta; síntoma 2 → sin alerta).

## 7. Ascent

| Campo | Tipo | Regla |
|---|---|---|
| `key` | string | id del primer control |
| `controls` | `{ arrival?, '24h'?, '48h'? }` | Una columna por tipo (research R6) |
| `startedOn` | string | Fecha del primer control |
| `worksite` | `{ name, altitude }`? | Asignación cuyo periodo contiene `startedOn`; si no, "Worksite not recorded" |
| `alertOn` | `kind`? | Control que muestra la alerta: el más reciente que cumple la regla |
| `current` | boolean | `true` solo en la más reciente |

`groupAscents(controls)` → `Ascent[]` de la más reciente a la más antigua (research R6). Un 24 h o
48 h solo se suma a una subida dentro de los 7 días desde su primer control (`ASCENT_WINDOW_DAYS = 7`).
`tabIndicator(ascents)` → el último control de `ascents[0]` cumple la regla.
`suggestedControlType(ascents)` → `acclimatization-arrival | -24h | -48h` (research R8).

## 8. Estados de la pestaña

| Estado | Condición | Muestra |
|---|---|---|
| No inscrito | Sin asignación vigente | "Acclimatization applies to enrolled patients." + *Enroll in surveillance* o el motivo |
| Archivado | `active = false` | Subidas en solo lectura, "The patient is archived. Controls are read-only." |
| Cargando / error | Lista de evaluaciones o lecturas de la subida abierta | Esqueleto / "Could not load the acclimatization controls." + *Retry* |
| Vacío | Inscrito sin controles | "No acclimatization controls recorded." + *New acclimatization control* |
| Con datos | ≥ 1 control | Subida actual abierta, *Previous ascents* colapsadas |
