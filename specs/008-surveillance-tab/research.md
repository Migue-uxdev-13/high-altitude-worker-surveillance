# Research: Pestaña Surveillance (spec 008)

> Spike `npm run spike:decision` (`scripts/spikes/decision-spike.mts`), 2026-12-02, contra el
> servidor del challenge, con recursos etiquetados `spike-001` y borrados al final. Datos de
> lectura del semáforo: spike de la spec 007 (R1).

## R1. Decisión de aptitud como `DiagnosticReport` (FR-008 a FR-011, D17)

**Decisión:** un `DiagnosticReport` por decisión:

| Campo | Valor |
|---|---|
| `meta.tag` | etiqueta del proyecto (`app`; `seed` en el seed) |
| `status` | `final` (`entered-in-error` al anular) |
| `category` | `{BASE}/CodeSystem/altitude-surveillance#fitness` |
| `code` | `{BASE}/CodeSystem/altitude-surveillance#fitness-decision` "Fitness for high-altitude work" |
| `subject` / `encounter` | paciente / última evaluación de la app (opcional) |
| `effectivePeriod` | `start` = fecha de la decisión; `end` = vencimiento del examen ocupacional vigente (solo *Fit* y *Fit with restrictions*, aclaración 1) |
| `issued` | instante de guardado |
| `performer` | `{ display: <Recorded by> }` (como las evaluaciones) |
| `conclusionCode[0]` | `{BASE}/CodeSystem/fitness-decision`: `fit` · `fit-with-restrictions` · `temporarily-unfit` · `permanently-unfit` |
| `conclusionCode[1..]` | `{BASE}/CodeSystem/fitness-restriction`: `no-extreme-altitude` · `no-night-shifts` · `follow-up-3-months` · `other` (aclaración 2) |
| `conclusion` | notas (≤ 500) |
| `extension` | `{BASE}/StructureDefinition/fitness-light-at-decision` `valueCode` `green` \| `yellow` \| `red` (para "Differs from the fitness light") |

**Spike:** creación 0,17 s (HTTP 201) conservando los dos `conclusionCode`, la extensión y
`effectivePeriod.end`; búsqueda `DiagnosticReport?patient&code={altitude-surveillance}|fitness-decision&status:not=entered-in-error&_sort=-date&_count=10`
0,27 s; anulación con `If-Match` 0,20 s y la búsqueda deja de devolverla.

**Alternativas descartadas:** `Observation` (no tiene `conclusionCode`; D17 ya eligió
`DiagnosticReport`); `ClinicalImpression` (menos soporte y sin búsqueda por resultado); guardar las
restricciones solo en el texto (aclaración 2 pide lista cerrada).

**Diferencia con los estudios de la 005:** los estudios usan LOINC en `code`; la decisión usa el
código local, así que no aparece en la tabla de exámenes ni como estudio en la evaluación.

## R2. Lecturas de la pestaña y reutilización de cachés (FR-002, FR-012, FR-013, SC-005)

**Decisión:** un hook `useFitness(patientId)` arma los recursos del motor con `useQueries`,
reutilizando las cachés de la ficha cuando existen:

| Dato | Query | Reutiliza |
|---|---|---|
| PA, peso, talla, IMC | `chartKeys.vitalsLatest` (datos crudos, sin `select`) | *Overview* · Vital signs |
| Condiciones activas | `chartKeys.conditions` | *Overview* |
| Medicamentos activos | `chartKeys.medications` (con los recursos crudos) | *Overview* |
| Evaluaciones | `evaluationKeys.list` | *Evaluations* |
| Asignación vigente | `occupationalKeys.current` | Encabezado (spec 006) |
| Hb, creatinina, HbA1c, TG, Framingham, test de esfuerzo, Rx de tórax | nuevas, `['chart', pid, 'latest', key]`, una por concepto | — |
| ECG y PSQI (solo tabla de exámenes) | nuevas, mismo patrón | — |

El semáforo se calcula con `evaluateFitness(toSnapshot(resources), localToday())` cuando **todas**
las queries del motor terminaron (FR-004); con una en error, estado de error con *Retry* que
reintenta solo las fallidas. Spike 007: ~13–18 s la primera vez (condiciones manda); si la ficha ya
cargó, casi inmediato. ECG y PSQI: 0,14–0,15 s.

**Medicamentos:** la query de la ficha guarda `MedicationItem`; se agrega el `CodeableConcept`
(`concept`) al ítem para que el mapper clasifique sin otra búsqueda. `toSnapshot` acepta los
recursos crudos o los ítems (adaptador en el hook).

**Punto de color de la pestaña y semáforo compacto (DS66, DS70):** usan el mismo hook; para no
inscritos no se ejecuta (`enabled: enrolled`). La lista de pacientes sigue sin calcularlo
(constitución VII).

## R3. Vigencia de la decisión (aclaración 1)

**Decisión:** al abrir el diálogo, `examValidity(snapshot, today)` (spec 007) da el vencimiento del
examen ocupacional vigente. *Fit* y *Fit with restrictions* guardan `effectivePeriod.end` =
`expiresOn` si el estado es `valid` o `due-soon`; si es `expired` o `none`, alerta "No valid
occupational exam" y sin `end`. Al mostrar: "Valid until …", "Expired on …" (hoy > `end`) o "No
expiry date".

## R4. Diferencia con el semáforo y "Before the last evaluation" (FR-010)

**Decisión:** "Differs from the fitness light" cuando la decisión es *Fit* o *Fit with
restrictions* con semáforo rojo al decidir, o una no aptitud con semáforo verde (comparación pura
en `src/domain/fitnessDecision.ts`). "Before the last evaluation" cuando `effectivePeriod.start` es
anterior a la fecha de la última evaluación ocupacional.

## R5. Validación del diálogo (FR-008, DS73)

**Decisión:** función pura `validateDecision(values, today)`: resultado obligatorio; fecha
obligatoria, no futura; *Fit with restrictions* exige ≥ 1 restricción ("Select at least one
restriction."); *Other* y las no aptitudes exigen notas ("Describe the restriction." / "Describe
the reason."); notas ≤ 500; *Recorded by* obligatorio (≤ 100), prellenado desde
`haws:last-professional:v1` (la misma clave del asistente) y guardado al confirmar.

## R6. Caché tras guardar y anular (FR-012, constitución VII)

**Decisión:** la respuesta del POST (con `Prefer: return=representation`) se antepone a
`['surveillance', pid, 'decisions']`; la anulación usa `buildAnnulTransaction` de la spec 005
(auditoría incluida) y quita el recurso de esa caché. El semáforo no se recalcula por una decisión.

## R7. Tabla de exámenes (FR-013, FR-014, aclaración 3)

**Decisión:** función pura `examRows(snapshot, extra, validity, today)` → 6 filas en orden:
examen ocupacional (tipo, fecha, "Completed", vencimiento y estado de la spec 007), Rx de tórax
(resultado, fecha + 5 años, estado), test de esfuerzo (resultado; "Required above 5,500 m" con
estado *Required* si la faena es extrema y no hay uno normal del último año), ECG (resultado),
hemoglobina (valor g/dL) y sueño PSQI ("n / 21"). Sin registro: "Not recorded". El estado solo
aplica al examen ocupacional y la Rx de tórax (DS72).

## R8. Trabajadores de prueba (FR-016, SC-006)

**Decisión:** `npm run seed:surveillance` (`scripts/seed-surveillance.mts`) con los nombres de los
diseños, RUT ficticios válidos y faenas del seed 006:

| Trabajador | Faena | Caso | Semáforo esperado |
|---|---|---|---|
| Camila Fernanda Rojas Tapia (F, 32) | Pampa Norte · 3.100 m | Todo al día y normal (examen periódico, Rx de tórax, laboratorio y signos) | Verde |
| Rodrigo Andrés Muñoz Pérez (M, 41) | Cerro Alto · 4.200 m | Hb 17,2 → 18,0 → 18,9 en tres evaluaciones; resto normal | Rojo (`hb-high`) |
| Valentina Isidora Díaz Fuentes (F, 29) | Cumbre Andina · 5.520 m | Evaluación de extrema altitud con test de esfuerzo normal; aclimatación llegada, 24 h (Lake Louise 7) y 48 h | Verde con nota SEREMI (Lake Louise no influye) |

Se construye con los mismos builders de la app (`buildEnrollTransaction`/`buildAssignment` y
`buildEvaluationTransaction`) cambiando la etiqueta a `seed`. Idempotencia: el Patient con
`ifNoneExist` por RUT; cada evaluación tiene un `identifier` fijo (`EVALUATION_IDENTIFIER_SYSTEM`)
y se omite si ya existe; la asignación se omite si ya hay una vigente. Las fechas se calculan
relativas al día de la primera corrida (el semáforo verde se mantiene vigente).

## R9. Textos (evaluación del diseño)

**Decisión:** las razones usan los textos del motor (spec 007). Los textos de la UI ("Computing
fitness light…", "Could not compute the fitness light", "No contraindications found", "Requires
medical review", "Contraindication found", "Needed for …", etc.) siguen DS68–DS74. "Needed for"
es un mapa en la UI por dato faltante.
