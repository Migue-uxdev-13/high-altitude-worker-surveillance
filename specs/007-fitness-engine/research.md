# Research: Motor de reglas (spec 007)

> Spike de solo lectura `npm run spike:fitness` (`scripts/spikes/fitness-spike.mts`), 2026-12-01,
> contra el servidor del challenge: 13 pacientes activos, todas las búsquedas de un paciente en
> paralelo, sin caché del servidor (`Cache-Control: no-cache`).

## R1. Consultas para armar el resumen y su costo (FR-015, FR-018, SC-005)

**Decisión:** el resumen se arma con las búsquedas acotadas que la app ya usa, todas en paralelo:

| Dato | Búsqueda | Ya la hace |
|---|---|---|
| Último valor de hemoglobina, PA (panel, sistólica, diastólica), peso, talla, IMC, creatinina, HbA1c y triglicéridos | `Observation?patient&code&status&_sort=-date&_count=1` por concepto (`latestObservationParams`) | Ficha (signos vitales) |
| Framingham registrado | `Observation?patient&code=<altitude-scores>\|framingham-cl&_sort=-date&_count=1` | — (nueva, una sola) |
| Condiciones activas | `Condition?patient&clinical-status=active,recurrence,relapse` (`activeConditionsFilter`, máx. 50) | Ficha |
| Medicamentos activos | `MedicationRequest` y `MedicationStatement` `status=active` | Ficha |
| Último test de esfuerzo y última Rx de tórax | `DiagnosticReport?patient&code&_sort=-date&_count=1` por estudio | — (nuevas) |
| Evaluaciones de la app | `Encounter` con `evaluationListFilter` (tipo del CodeSystem local, sin anuladas) | Pestaña *Evaluations* |
| Asignación vigente | `currentAssignmentParams` (spec 006) | Encabezado |

**Medición:** mediana **12,8 s**, máximo **17,6 s** por paciente. El cuello de botella es la
búsqueda de condiciones (mediana 12,8 s, máx. 17,6 s), que la ficha ya paga y deja en caché; las
búsquedas de un resultado tardan ~0,6 s. Una primera versión que traía **todos** los Encounter
(incluidos los de Synthea, 20–37 por paciente) tardaba 19,7 s de mediana y 30,8 s de máximo: por
eso solo se leen las evaluaciones de la app.

**Alternativas descartadas:** `$everything` (trae todo el historial, mucho más lento);
`_revinclude` (lento en este servidor, spec 006 R5); leer historiales completos por concepto (no
hace falta: el motor usa el último valor).

**Hook de React:** los parámetros de búsqueda y el mapper viven en `src/fhir/` y los usa el
reporte. El hook que combine las consultas en el navegador se escribe en la Fase 7, cuando haya
una pantalla que lo use (constitución VIII); allí reutiliza las cachés de la ficha.

## R2. Clase de los medicamentos (FR-016)

**Datos:** 22 medicamentos activos en el servidor, **todos con RxNorm y ninguno con ATC** ni solo
texto. 12 códigos RxNorm no están en el catálogo; de ellos solo **verapamilo** (897685, ATC
C08DA01) es antihipertensivo. Los demás (clopidogrel, nitroglicerina, analgésicos, inhaladores,
anticonceptivos, B12, warfarina, digoxina) no pertenecen a las clases que usan las reglas.

**Decisión:** la clase sale del código ATC: directo si el recurso lo trae, o por el equivalente
ATC del catálogo cuando trae un RxNorm del catálogo. Prefijos: C02, C03, C07, C08, C09 →
antihipertensivo; C10 → hipolipemiante; A10 → hipoglicemiante. Se agrega **verapamilo** al
catálogo (RxNorm + ATC) y pasa `validate-codes`. Un medicamento con código fuera del catálogo y
sin ATC es "otro"; uno sin ningún código es "clase desconocida" (amarillo).

**Riesgo:** un antihipertensivo nuevo de Synthea fuera del catálogo se leería como "otro" y podría
dar "Untreated hypertension". Mitigación: el reporte lista los códigos fuera del catálogo para
revisarlos.

## R3. Lista de contraindicaciones y diagnósticos (FR-003 a FR-005, aclaración 1)

**Decisión:** se identifican por el código SNOMED de las claves del catálogo (`codes.ts`), en
cualquier `coding` de `Condition.code`:

| Grupo | Claves del catálogo | Clasificación |
|---|---|---|
| Embarazo | `pregnancy` | Transitoria |
| Apnea del sueño | `sleep-apnea`, `obstructive-sleep-apnea` | Transitoria ("verify treatment") |
| Edema de altura | `hape`, `hace` | Transitoria ("requires study") |
| Policitemia | `polycythemia` | Transitoria |
| Insuficiencia cardíaca | `heart-failure` | Absoluta |
| Arritmia | `arrhythmia` | Sin clasificar ("requires specialist assessment") |
| Epilepsia | `epilepsy` | Sin clasificar ("requires specialist assessment") |
| Hipertensión (diagnóstico) | `hypertension`, `essential-hypertension` | — (usada por las reglas de PA) |
| Diabetes (diagnóstico) | `diabetes`, `diabetes-type-2` | — (usada por la regla de HbA1c) |

## R4. Estado de verificación de las condiciones (FR-017)

**Decisión:** `confirmed` o sin `verificationStatus` → confirmada; `unconfirmed`, `provisional` y
`differential` → no confirmada (amarillo); `refuted` y `entered-in-error` → se excluye. Synthea
usa `confirmed`; la app guarda el estado elegido al agregar la condición (spec 005).

## R5. Estudios (FR-003, FR-009, FR-012)

**Decisión:** último `DiagnosticReport` por código (test de esfuerzo 18752-6, Rx de tórax
30745-4), sin anulados (`status` distinto de `entered-in-error` y `cancelled`). Fecha =
`effectiveDateTime` o, si falta, `issued`. Resultado desde `conclusionCode` (normal 17621005,
anormal 263654008; sin código = no especificado). Solo un test **normal** de 1 año o menos
exime (Framingham ≥ 10 %, IMC 30–35 con Framingham 6–9 %, extrema altitud).

## R6. Unidades y valores no confiables (Edge Cases)

**Decisión:** conversiones reconocidas: hemoglobina g/L → g/dL (÷ 10); creatinina µmol/L → mg/dL
(÷ 88,4); talla m → cm. Valores fuera de estos rangos se ignoran como no confiables (cuentan como
faltantes): Hb 3–25 g/dL; creatinina 0,1–20 mg/dL; peso 20–300 kg; talla 100–250 cm; IMC 10–80;
sistólica 50–300 y diastólica 20–200 mm Hg; HbA1c 3–20 %; triglicéridos 10–5.000 mg/dL;
Framingham 0–100 %. El IMC se toma del registrado o se calcula de peso y talla con `computeBmi`
si falta o es más antiguo que ambos.

## R7. Presión arterial

**Decisión:** se reutiliza `latestBloodPressure` (panel 85354-9 o lecturas sueltas más nuevas,
spec 003 R2). Con una sola componente se evalúa con esa.

## R8. Vigencia (FR-011 a FR-013)

**Decisión:** el tipo sale de `Encounter.type` en el CodeSystem `evaluation-type`; la fecha, de
`period.start`. Cuentan `pre-employment`, `periodic`, `sporadic` y `extreme-altitude`. Edad para
el intervalo periódico = años cumplidos a la fecha del examen. Vencimiento = fecha del examen +
intervalo (años calendario). Estados: **vencido** si hoy es posterior al vencimiento; **por
vencer** si faltan 0 a 30 días; **vigente** en otro caso. Rx de tórax: más de 5 años si hoy es
posterior a fecha + 5 años.

## R9. Fecha de hoy y determinismo (SC-003)

**Decisión:** todas las funciones reciben `today` (fecha local `YYYY-MM-DD`) como parámetro;
ninguna lee el reloj. Antigüedad > 12 meses: la fecha del dato es anterior a `today` − 12 meses
(un dato de exactamente 12 meses no está desactualizado). Orden de las razones: rojas, luego
amarillas; dentro de cada color, el orden fijo de las reglas.

## R10. Reporte de solo lectura (FR-019, FR-020, SC-005)

**Decisión:** `npm run fitness:report` (`scripts/fitness-report.mts`) usa el cliente de los
scripts (`scripts/spikes/lib.ts`, que nunca imprime token ni URL), solo `GET`, y evalúa hasta 4
pacientes a la vez: con ~13 s por paciente, 13 pacientes ≈ 1 minuto (meta < 5 min). Salida en
Markdown: una línea por paciente y un resumen por color. Un error de un paciente no detiene el
resto.

## R11. Textos (FR-010, constitución V)

**Decisión:** razones en inglés con el valor y la fecha ("Hemoglobin 18.9 g/dL above 18.5 (male)
· 2026-10-02 · sample data"). Mensajes fijos: "Evaluated on recorded conditions" y "Decision
support. Fitness for work is signed by a physician." (texto de la constitución).
