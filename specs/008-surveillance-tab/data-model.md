# Data Model: Pestaña Surveillance (spec 008)

## 1. Decisión de aptitud (`DiagnosticReport`, único recurso nuevo)

Mapeo completo en [research.md](research.md) R1. Campos y reglas:

| Campo | Regla |
|---|---|
| `conclusionCode[0]` | Obligatorio; uno de `fit`, `fit-with-restrictions`, `temporarily-unfit`, `permanently-unfit` (`{BASE}/CodeSystem/fitness-decision`) |
| `conclusionCode[1..]` | Solo con `fit-with-restrictions`: ≥ 1 de `no-extreme-altitude`, `no-night-shifts`, `follow-up-3-months`, `other` (`{BASE}/CodeSystem/fitness-restriction`) |
| `effectivePeriod.start` | Fecha de la decisión (`YYYY-MM-DD`), obligatoria, no futura |
| `effectivePeriod.end` | Solo *Fit* y *Fit with restrictions* con examen vigente o por vencer: = `expiresOn` del examen (R3) |
| `conclusion` | Notas ≤ 500; obligatorias con `other` y con las no aptitudes |
| `performer[0].display` | *Recorded by*, obligatorio, ≤ 100 |
| `encounter` | Última evaluación de la app, si existe |
| `extension[fitness-light-at-decision].valueCode` | `green` \| `yellow` \| `red`; ausente si el semáforo no estaba disponible al decidir |
| `status` | `final`; `entered-in-error` al anular (con `AuditEvent`, spec 005) |
| `meta.tag` | `app` (o `seed`) |

### DecisionFormValues (diálogo)

`outcome?`, `restrictions: Restriction[]`, `date` (hoy por defecto), `notes`, `recordedBy`.
Validación en `validateDecision(values, today)` (R5).

### DecisionView (para la tarjeta)

| Campo | Regla |
|---|---|
| `outcome`, `label`, `tone` | `fit` → `fit`; `fit-with-restrictions` → `review`; no aptitudes → `unfit` (DS71) |
| `validity` | `{ kind: 'until', date }` \| `{ kind: 'expired', date }` (hoy > `end`) \| `{ kind: 'none' }` |
| `restrictions` | etiquetas en inglés |
| `notes`, `recordedBy`, `date` | |
| `systemNotes` | "Differs from the fitness light at the time of the decision" (R4), "Before the last evaluation", "No valid occupational exam" (aptitud sin `end`) |

## 2. Fila de examen (`examRows`, calculada)

| Campo | Regla |
|---|---|
| `exam` | `Occupational exam` · `Chest X-ray` · `Stress test` · `ECG` · `Hemoglobin` · `Sleep (PSQI)` |
| `sub` | tipo del examen ocupacional; "Older than 5 years"; "Required above 5,500 m" |
| `date`, `value` | fecha y resultado ("Completed", "Normal", "Abnormal", "18.9 g/dL", "6 / 21") o "Not recorded" |
| `validUntil` | solo examen ocupacional (spec 007) y Rx de tórax (+ 5 años) |
| `status` | `valid` \| `due-soon` \| `expired` \| `required` \| `none` (DS72) |

## 3. Trabajadores de prueba

Ver [research.md](research.md) R8: Patient (RUT `RUN_SYSTEM`, etiqueta `seed`), asignación ODH
(spec 006) y evaluaciones (Encounter + Observations + DiagnosticReport de estudios, spec 005) con
`identifier` fijo por evaluación.

## 4. Semáforo (sin cambios)

`FitnessResult` de la spec 007, calculado al mostrar; no se guarda.
