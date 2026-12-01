# Research: Registro de datos clínicos (spec 005)

> Fase 0 del plan. Resuelve las incógnitas técnicas de la spec, las decisiones que salieron de la
> evaluación de las pantallas de Claude Design (DS42–DS56) y el riesgo de Framingham (FR-031).
> Spike: `scripts/spikes/entry-spike.mts`, corrido el 2026-12-01 contra el servidor del challenge,
> con datos ficticios etiquetados y limpieza al final (quedaron 0 recursos).

## R1. Código de Framingham (FR-031)

- **Decisión:** código local `framingham-cl` del CodeSystem `altitude-scores` (R8), `valueQuantity`
  en `%` (UCUM). Display: "10-year coronary heart disease risk, Framingham adapted for Chile". Sin
  coding LOINC. Queda en `docs/PLAN.md` como **D26**.
- **Razón:** MINSAL usa la función de Framingham **adaptada a la población chilena** (riesgo
  coronario a 10 años; Icaza et al., Rev Méd Chile 2009, PIFRECV-Universidad de Talca; consenso
  MINSAL 2014 con categorías < 5 %, 5–9 % y ≥ 10 %). Verificado en tx.fhir.org:
  - 65853-4 = "General cardiovascular disease 10Y risk [#] Framingham.D'Agostino": otro desenlace
    (ECV general) y otra función.
  - 65851-8 = "Coronary heart disease 10Y risk [#] Framingham.Wilson 1998": mismo desenlace, pero
    sin la calibración chilena, que cambia mucho el valor (la tabla chilena deja < 10 % de celdas en
    riesgo ≥ 10 %, la original > 50 %).
  Un código LOINC daría a otro sistema un valor que no significa lo que dice.
- **Alternativas:** 65853-4 (lo proponía el brief; semánticamente incorrecto); 65851-8 con
  `method` "Chilean calibration" (sigue declarando otro valor); ambos codings (contradictorio).

## R2. Guardado de la evaluación: una transacción (FR-011, FR-012)

- **Decisión:** un `Bundle` `transaction` con el `Encounter` (`fullUrl` `urn:uuid:`) y todas las
  Observations y DiagnosticReports, que lo referencian por ese `urn:uuid`. Se envía con
  `Prefer: return=representation`. La respuesta trae cada recurso con su id y su ETag y se usa
  para poblar las cachés: no se vuelve a buscar.
- **Spike (a)(b):** 26 entradas → HTTP 200 en **0,70 s**; 26/26 entradas con `resource` y `etag`,
  `201 Created`. El servidor resuelve las referencias `urn:uuid`.
- **Cambio en el cliente:** `fhirClient.transaction` acepta `prefer: 'representation'` y agrega el
  header (el proxy ya reenvía los headers de la petición; se verifica en la implementación).
- **Alternativas:** creaciones sueltas (no es todo o nada); `batch` (no es atómico).

## R3. Reintento sin duplicar (FR-013, caso borde "conexión perdida")

- **Decisión:** el asistente genera un UUID por evaluación al abrirse y lo guarda como
  `Encounter.identifier` (`{BASE}/identifier/evaluation`). Si el guardado termina en error de red,
  timeout o 5xx, antes de reintentar se busca `Encounter?identifier={sistema}|{uuid}` (0–1
  resultado, ~0,12 s). Si existe, la evaluación se guardó: se leen sus datos (R4) y se sigue como
  un guardado exitoso. Si no, se reenvía la misma transacción. Un 4xx (datos rechazados, 409) se
  muestra sin reintento automático.
- **Razón:** un `ifNoneExist` en el Encounter no basta: en una transacción, las Observations se
  crearían igual. Poner `ifNoneExist` en las 25 entradas es más complejo que una búsqueda previa.
- **Alternativas:** reintento ciego (duplica); `ifNoneExist` en todas las entradas.

## R4. Lectura de evaluaciones y su detalle (FR-015–FR-017)

- **Medido (spike c):** conteo `Observation?encounter=…&_summary=count` 0,12 s; una fila por
  posición 0,12 s; la búsqueda completa de 22 resultados **16,7 s**. Se confirma PLAN D23.
- **Decisión:**
  - Lista: `Encounter?subject=Patient/{id}&type={BASE}/CodeSystem/evaluation-type|` (solo el
    sistema) `&status:not=entered-in-error&_sort=-date`, leída con `searchByOffset` (tope 50).
  - Detalle: `GET Encounter/{id}` (0,12 s) más cuatro grupos en paralelo, cada uno con
    `searchByOffset` y su propia query: Observations por `encounter` y `category`
    (`vital-signs`, `laboratory`, `survey`) y DiagnosticReports por `encounter`, excluyendo
    `entered-in-error` y `cancelled`.
  - Tras guardar, las cuatro queries y el Encounter se siembran con la respuesta de la transacción.
- **Alternativas:** `_revinclude` (3,5 min, PLAN); una búsqueda por grupo (lenta).

## R5. Anulación (FR-023–FR-027, FR-026b)

- **Decisión:** transacción con `PUT` del recurso original modificado y
  `ifMatch: W/"{meta.versionId}"`, más `POST` del `AuditEvent`:
  - Observation, DiagnosticReport y MedicationStatement: `status = entered-in-error`.
  - Condition: `verificationStatus = entered-in-error` **y se elimina `clinicalStatus`**. El
    invariante con-5 de R4 lo exige. El servidor no lo valida (spike f: HTTP 200), pero la
    constitución II pide conformidad. Es el único elemento que se quita y queda documentado.
  - Evaluación completa: una transacción con el `PUT` del Encounter (`status =
    entered-in-error`), un `PUT` por cada dato vigente, todos con `ifMatch`, y un solo
    `AuditEvent`.
- **Spike:** (d) anulación + auditoría 0,15 s; (e) con un `If-Match` vencido la transacción
  completa responde **409** y la otra entrada no cambia: la atomicidad cubre el conflicto;
  (g) anular una evaluación de 25 entradas, 0,43 s.
- **ETag:** las búsquedas devuelven `meta.versionId`; el ETag se arma como `W/"{versionId}"`. Un
  409 se presenta como "Someone else changed this record" con *Reload* (DS54).
- **Lectura:** las consultas de la ficha ya excluyen lo anulado (`status`, `clinical-status`); se
  agrega el filtro en las del detalle y del historial.

## R6. Origen de cada medición en el historial (DS55)

- **Decisión:** si la Observation lleva la etiqueta del proyecto y `encounter`, se lee
  `GET Encounter/{id}` (0,12 s, con duplicación a los 2 s), con una query por id que se cachea y se
  comparte entre filas. Se muestra "<tipo> · <profesional>". Sin etiqueta del proyecto, la fila
  dice "Imported record" sin leer nada (los Encounters de Synthea no son evaluaciones). Mientras
  carga, la fila muestra solo la fecha.
- **Alternativas:** guardar tipo y profesional en cada Observation (duplica datos y no es FHIR
  idiomático).

## R7. Catálogo: códigos nuevos verificados en tx.fhir.org (FR-030)

Consultados con `$lookup` el 2026-12-01. `validate-codes` los vuelve a validar en la CI local.

| Grupo | Clave | Sistema | Código | Display oficial |
|---|---|---|---|---|
| condition | diabetes | SNOMED | 73211009 | Diabetes mellitus |
| condition | arrhythmia | SNOMED | 698247007 | Cardiac arrhythmia |
| condition | hape | SNOMED | 233707008 | High altitude pulmonary edema |
| condition | hace | SNOMED | 230762003 | High altitude cerebral edema |
| condition | polycythemia | SNOMED | 127062003 | Erythrocytosis (sinónimo "polycythemia"; la UI dice *Polycythemia*) |
| medication | losartan | RxNorm + ATC | 979492 + C09CA01 | losartan potassium 50 MG Oral Tablet |
| medication | enalapril | RxNorm + ATC | 858817 + C09AA02 | enalapril maleate 10 MG Oral Tablet |
| medication | atorvastatin | RxNorm + ATC | 617310 + C10AA05 | atorvastatin 20 MG Oral Tablet |
| medication | metformin | RxNorm + ATC | 861007 + A10BA02 | metformin hydrochloride 500 MG Oral Tablet |
| medication | acetazolamide | RxNorm + ATC | 197304 + S01EC01 | acetazolamide 250 MG Oral Tablet |
| study | ecg | LOINC | 11524-6 | EKG study |
| study | chest-xray | LOINC | 30745-4 | XR Chest Views |
| study | stress-test | LOINC | 18752-6 | Exercise stress test study |
| result | normal | SNOMED | 17621005 | Normal |
| result | abnormal | SNOMED | 263654008 | Abnormal |

- **Ya en el catálogo y reutilizados:** las 12 condiciones restantes (hipertensión 38341003,
  apnea 73430006, embarazo, IC, epilepsia, anemia, obesidad), Hct 4544-3 y los demás LOINC de signos
  vitales y laboratorio, y los fármacos de Synthea (lisinopril, amlodipino, metoprolol,
  simvastatina, hidroclorotiazida), que forman el grupo *Other* de la lista de medicamentos
  (cierra el placeholder `[OTHER MEDICATIONS FROM THE PLAN]`).
- **Descartados:** 314077 (es lisinopril 20 mg, no enalapril); 36643-5 "XR Chest 2 Views"
  (demasiado específico); 389986000 (morbid obesity).
- **Duplicados (FR-020):** cada condición de la lista tiene equivalentes para detectar que ya está
  activa: hipertensión {38341003, 59621000}, diabetes {73211009, 44054006}, apnea {73430006,
  78275009}. Por eso "Essential hypertension" de Synthea dispara el aviso al agregar *Hypertension*
  (como en `AddConditionDuplicateDialog`).
- **Nombre mostrado:** la condición creada lleva `code.coding.display` = display oficial de SNOMED
  y `code.text` = etiqueta de la UI. `conditions.ts` sigue clasificando por la etiqueta semántica
  del display, pero muestra `code.text` si existe.

## R8. CodeSystems locales (FR-029)

Base `{BASE}` de `docs/fhir-profiles.md`. Ids y códigos en inglés, como `audit-action`. Reemplazan
los nombres en español de `docs/fhir-modeling-decisions.md` (`tipo-evaluacion`,
`puntajes-altitud`), igual que la base canónica reemplazó al dominio de ejemplo.

| CodeSystem | Códigos |
|---|---|
| `evaluation-type` | `pre-employment`, `periodic`, `surveillance`, `sporadic`, `extreme-altitude`, `pre-exit`, `acclimatization-arrival`, `acclimatization-24h`, `acclimatization-48h` |
| `altitude-scores` | `lake-louise-total`, `lls-headache`, `lls-gastrointestinal`, `lls-fatigue`, `lls-dizziness`, `lls-functional`, `psqi-global`, `framingham-cl` |
| `entered-in-error-reason` | `wrong-patient`, `wrong-value`, `duplicate`, `other` |
| `audit-action` (existente) | + `entered-in-error` |

Identificador de evaluación: `{BASE}/identifier/evaluation` (R3). Todo se documenta en
`docs/fhir-profiles.md` en la implementación.

## R9. Signos vitales del asistente (FR-004, FR-005, FR-028)

- **PA:** una Observation panel 85354-9 con componentes 8480-6 y 8462-4 en `mm[Hg]` (perfil BP de
  R4). `vitals.ts` ya la lee así.
- **SpO₂:** coding 2708-6 + 59408-5 (`fhir-modeling-decisions.md`).
- **IMC calculado:** `derivedFrom` → las Observations de peso y talla de la misma transacción
  (`urn:uuid`). Si el clínico lo sobrescribe, no lleva `derivedFrom`. El detalle muestra
  "calculated" según `derivedFrom`. El cálculo (peso / talla², un decimal) se extrae de `bmiSummary` en `vitals.ts` a una función pura `computeBmi` compartida.
- **Valor inusual confirmado:** no se guarda (supuesto de la spec); solo habilita el guardado.

## R10. Excepción a D14 (FR-007)

El total de Lake Louise es la suma de los 4 síntomas, calculada y no editable. Queda en
`docs/PLAN.md` como **D25**. Se guarda como una Observation `lake-louise-total` con `valueQuantity`
= total y cuatro `component` por síntoma (`{score}`); el funcional, si se responde, va como quinto
componente y no suma. `method.text` = "Lake Louise Score 2018".

## R11. Estado del asistente y salida sin guardar (FR-003, FR-014)

- **Decisión:** un solo `useForm` (react-hook-form + zod, ya en el stack) para todo el asistente,
  montado en la página del asistente. Los pasos son rutas hijas
  (`/patients/:id/evaluations/new/:step`), así que el formulario sobrevive al cambiar de paso. La
  validación de campo es una función pura (R12) que zod envuelve. Salir con datos: `useBlocker` de
  React Router abre `DiscardEvaluationDialog`.
- **Profesional prellenado:** `localStorage` `haws:last-professional:v1`, escrito al guardar. Es un
  nombre de profesional ficticio, no un dato de paciente.
- **Alternativas:** un formulario por paso con estado global (más piezas); guardar borradores en el
  navegador (fuera de alcance: datos clínicos en el navegador).

## R12. Validación en dos niveles (FR-008, aclaración 2026-12-01)

Función pura `checkValue(field, raw)` en `src/domain/evaluationRanges.ts`:
- convierte la coma decimal (`17,2`);
- devuelve `invalid` (límite absoluto: ≤ 0; porcentaje > 100; puntaje fuera de escala o no
  entero), `unusual` (fuera del rango plausible) u `ok`;
- la tabla de rangos de FR-008 vive en el mismo módulo.

Reglas de conjunto: sistólica > diastólica y ambas o ninguna; estudio parcial → fecha y resultado
obligatorios (DS50); Lake Louise con un síntoma → los cuatro; al menos un dato en los pasos 2–5.

## R13. Cachés tras escribir (constitución VII, FR-012, FR-022, FR-027)

- **Guardar evaluación:** se siembran el Encounter y los cuatro grupos del detalle; se antepone la
  evaluación a la lista; en `vitalsLatest`, cada concepto se reemplaza si el nuevo es más reciente.
  El historial de esos conceptos se marca obsoleto sin volver a buscar (`refetchType: 'none'`).
- **Agregar condición o medicamento:** se inserta la respuesta en `conditions` o `medications`.
- **Anular:** se quita el recurso de la query donde está (grupo del detalle, historial, condiciones
  o medicamentos). Si era el último valor de un concepto en `vitalsLatest`, se toma el valor anterior del
  historial en caché de ese concepto. Solo si el historial no está en caché se vuelve a pedir ese
  concepto (una búsqueda `_count=1`, 0,12 s): la respuesta de la anulación no puede contener el
  valor anterior. Es la única lectura tras una escritura y está justificada en `plan.md`
  §Complexity Tracking (constitución VII).

## R14. Otras decisiones de la evaluación de diseño

- **Anulados en el detalle (VitalSignHistory):** manda la spec; no se muestran tachados.
- **Diálogo de anular evaluación:** el texto dice "You are about to mark this evaluation as entered
  in error"; el botón del detalle queda deshabilitado, con el motivo "Loading records…", hasta que
  los 4 grupos cargan, porque el conteo y los ETags salen de ellos. Si un grupo falla: "Retry the
  failed group first".
- **"added in this app":** se muestra si la condición lleva `meta.tag` del proyecto.
- **Toasts abajo a la derecha (DS56):** se cambia la posición de `Notifications` para toda la app.
- **375 px:** no hay artboard del asistente; se verifica a mano (quickstart) con la regla del
  stepper compacto (DS44).
