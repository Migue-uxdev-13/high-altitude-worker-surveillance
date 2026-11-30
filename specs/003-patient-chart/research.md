# Research: 003-patient-chart

Decisiones técnicas de la Fase 0. Cada una: **Decisión**, **Razón**, **Alternativas**.
Evidencia: spikes del 2026-11-30 (solo lectura), scripts versionados en `scripts/spikes/`:
`npm run spike:chart` (latencia) y `npm run spike:chart-survey` (inventario de datos y fixtures).

## Spike 003 (evidencia)

### Latencia (2 pacientes Synthea, `Cache-Control: no-cache`, directo al servidor)

| Consulta | s | Entradas |
|---|---|---|
| `Observation?patient&code=<11 códigos vitales>&_sort=-date&_count=20` | 15,1 / 14,9 | 20 |
| ídem `_count=50` | 26,8 / 24,3 | 50 (de 60–61 en total) |
| ídem `_summary=count` | 0,1 | total 60–61 |
| `Observation?patient&code=<un concepto>&_sort=-date&_count=1`, 8 en paralelo | **0,4 en total** | 1 c/u (0 si no hay datos) |
| ídem con `status=final,amended,corrected` | 0,1 | 1 |
| PA: `code=85354-9,8480-6,8462-4&status=…&_count=3` | 9,4 | 3 |
| Historial de peso, `_count=10` | 11,4 | 10 |
| Historial de peso, `_count=50` | 11,2–11,4 | 10 (el paciente tiene 10) |
| `Observation/$lastn?patient&category=vital-signs&max=1` | — | `400` *Unknown search parameter "max"*: **no soportado** |
| `Condition?patient&clinical-status=active,recurrence,relapse&_count=100` | 0,4 (1 entrada) / 11,4 (9) | 1–13 |
| `MedicationRequest?patient&status=active&_count=50` | 0,1 (0) / 10,0 (5) | 0–5 |
| `MedicationStatement?patient&status=active` | 0,1 | 0 |

Además, 10 búsquedas de condiciones **con datos** lanzadas a la vez (una por paciente) superaron
los 90 s: el servidor no escala bien con varias búsquedas pesadas simultáneas. Las búsquedas
`_count=1` en paralelo no muestran ese problema.

**Lectura:** una búsqueda que devuelve **0 o 1 recurso** responde en 0,1–0,4 s; con **2 o más**
el servidor tarda unos 10 s, y el tiempo crece con la cantidad (≈ 25 s con 50). Esto matiza el
"~0,8 s por recurso" de la spec 002: hay un costo fijo alto apenas la página tiene más de un
resultado.

### Inventario de datos (10 pacientes Synthea)

- Condiciones activas por paciente: 1 a 13. Las etiquetas semánticas SNOMED presentes son
  `(disorder)` (9 distintas), `(finding)` (21 distintas) y `(situation)` (3 distintas).
- Algunas condiciones marcadas `(finding)` tienen interés clínico: *Prediabetes*, *Chronic pain*,
  *Chronic neck pain*, *Chronic low back pain*. *Body mass index 30+ - obesity* y los hallazgos
  sociales (empleo, educación, estrés, aislamiento, antecedentes penales, violencia) no.
- Las `(situation)` son administrativas o antecedentes: *Medication review due*, *Past pregnancy
  history of miscarriage*, *History of tubal ligation*.
- MedicationRequest activas: 0 a 5 por paciente, todas con `medicationCodeableConcept` (RxNorm);
  `dosageInstruction.text` existe en pocas y a veces trae una etiqueta SNOMED
  (*"Every four to six hours (qualifier value)"*). **No hay ninguna MedicationStatement** en el
  servidor.
- Observaciones vitales: PA solo como panel 85354-9 con componentes 8480-6 y 8462-4 en
  `mm[Hg]`; temperatura con 8310-5 + 8331-1; sin SpO₂; peso y talla con la misma fecha.
- Fixtures guardados (paciente 8; sin URL base, sin token): `src/fhir/__fixtures__/`
  `synthea-vitals.json` (60 obs.), `synthea-conditions.json` (9), `synthea-medication-requests.json` (5).

## R1. Último valor de cada signo vital

- **Decisión:** la sección hace **10 búsquedas `_count=1` en paralelo** dentro de una sola consulta
  de TanStack Query (`chartKeys.vitalsLatest(id)`):
  `Observation?patient={id}&code={equivalentes con sistema}&status=final,amended,corrected&_sort=-date&_count=1`
  para SpO₂, panel de PA (85354-9), sistólica suelta (8480-6), diastólica suelta (8462-4), FC, FR,
  T°, peso, talla e IMC. La consulta falla entera si falla cualquiera (FR-005, un solo estado de
  sección).
- **Razón:** medido en 0,4 s en total frente a 15–27 s de una búsqueda combinada que además no
  garantiza traer todos los conceptos en la primera página (la página de 50 no traía todos).
  Cumple FR-008 (acotada por paciente y código) y el principio VII. El filtro `status` aplica
  FR-016 en el servidor sin costo medido.
- **Alternativas:** una búsqueda combinada con todos los códigos (lenta e incompleta);
  `$lastn` (no soportado, `400`); `category=vital-signs` (trae conceptos que no se muestran);
  una consulta de TanStack por indicador (8 estados en una sección que el diseño trata como una).

## R2. Presión arterial

- **Decisión:** la PA se arma con la función pura `latestBloodPressure(panel?, systolic?, diastolic?)`:
  usa el panel más reciente (componentes 8480-6 y 8462-4); si una medición suelta es más nueva que
  el panel, usa las sueltas cuando sistólica y diastólica tienen el mismo `effective`; si solo hay
  una, devuelve ese componente solo ("Systolic 128 mmHg"). En el historial se usa el panel.
- **Razón:** FR-012 y el caso borde de la spec. Pedir `_count=3` con los tres códigos cuesta 9,4 s;
  tres búsquedas `_count=1` cuestan lo mismo que una.
- **Alternativas:** solo el panel (Synthea siempre usa panel, pero la spec pide el caso suelto);
  `_count=3` combinado (lento).

## R3. IMC calculado

- **Decisión:** `bmiSummary(bmi?, weight?, height?)`: si hay IMC registrado con fecha igual o
  posterior al día del último peso y talla, se muestra ese; si no, y el último peso y la última
  talla son del mismo día calendario, se calcula `kg / (m)²` con un decimal y se marca
  `calculated`. Unidades aceptadas para el cálculo: peso `kg`, talla `cm` o `m`; con otras unidades
  no se calcula.
- **Razón:** FR-013, D14 y principio IV. En Synthea el peso y la talla comparten fecha.
- **Alternativas:** calcular siempre (ignora el dato registrado); combinar peso y talla de fechas
  distintas (no comparable).

## R4. Historial de un signo vital

- **Decisión:** se pide al abrirlo, con `useInfiniteQuery` (`chartKeys.vitalHistory(id, key)`):
  `Observation?patient&code={equivalentes}&status=final,amended,corrected&_sort=-date&_count=10`,
  con **"Show older measurements"** que sigue el enlace `next`. Se muestra en un `Modal` (Mantine)
  con selector de medida (`SegmentedControl` o `Select` en pantallas angostas) y una tabla de
  fecha y valor. Para la PA se piden los paneles.
- **Razón:** FR-017 a FR-019; ≈ 11 s por página de 10, que es la mitad de una página de 50. El
  `Modal` de Mantine ya gestiona el foco y el cierre con Escape (FR-019) y devuelve el foco al
  elemento que lo abrió.
- **Alternativas:** traer todo el historial al cargar la ficha (agrega 15–27 s a la sección);
  gráfico de tendencias (fuera de alcance, ver Assumptions de la spec); página dedicada (más rutas
  sin necesidad).

## R5. Enfermedades y hallazgos

- **Decisión:** función pura `classifyCondition(condition): 'disorder' | 'finding'`:
  1. si algún coding SNOMED está en la lista de **excepciones promovidas** (`CONDITION_PROMOTED`
     en `src/domain/conditions.ts`, códigos del catálogo), es `disorder`;
  2. si el display (o `code.text`) termina en `(disorder)`, es `disorder`;
  3. si termina en `(finding)`, `(situation)`, `(event)`, `(person)`, `(social concept)`,
     `(observable entity)` o `(regime/therapy)`, es `finding`;
  4. si no hay etiqueta reconocible, es `disorder` (spec: no ocultar).

  Excepciones iniciales (SNOMED, se agregan a `src/fhir/codes.ts` y pasan `validate-codes`):
  714628002 *Prediabetes*, 82423001 *Chronic pain*, 1121000119107 *Chronic neck pain*,
  278860009 *Chronic low back pain* (códigos leídos del servidor). 1121000119107 pertenece a la
  extensión de EE. UU. de SNOMED CT: si `validate-codes` no lo reconoce con la edición
  internacional, se valida indicando la edición US o se documenta la excepción en
  `docs/terminology/`. El nombre visible quita la etiqueta semántica
  ("Essential hypertension"), salvo en el bloque de hallazgos, donde también se quita.
- **Razón:** FR-022 y D11. El inventario muestra que el sufijo separa bien lo social, y que la
  lista de excepciones es corta. Promover por código es estable; por texto no.
- **Alternativas:** clasificar por la jerarquía SNOMED con `$subsumes` en tx.fhir.org (una consulta
  externa por condición, lenta y frágil); listas de códigos "sociales" (más largas).

  *Nota de diseño:* la pantalla `PatientChart.dc.html` muestra "Prediabetes (disorder)" en la lista
  principal; con la excepción el resultado visible coincide.

## R6. Consultas de condiciones y medicamentos

- **Decisión:**
  - Condiciones: `Condition?patient={id}&clinical-status=active,recurrence,relapse&_count=100`,
    siguiendo `next` si existe; en el cliente se descartan `verificationStatus` `refuted` y
    `entered-in-error` (FR-020).
  - Medicamentos: `MedicationRequest?patient={id}&status=active&_count=50` y
    `MedicationStatement?patient={id}&status=active&_count=50` en paralelo dentro de **una**
    consulta (`chartKeys.medications(id)`), siguiendo `next`; si una falla, falla la sección
    (FR-029).
  - Una consulta de TanStack por sección; las tres secciones y el Patient se lanzan a la vez.
- **Razón:** medido en 10–11 s por sección con datos y 0,1–0,4 s sin datos; paralelas, la ficha
  queda completa en el tiempo de la más lenta. `_count` alto evita paginar en el caso normal (máx.
  observado 13), y seguir `next` cubre el caso borde.
- **Alternativas:** `verification-status:not=…` en el servidor (no aporta y complica la
  consulta); `_revinclude` desde Patient (descartado en la 002, R5).

## R7. Medicamentos: unión y presentación

- **Decisión:** función pura `activeMedications(requests, statements): MedicationItem[]`:
  - nombre: `medicationCodeableConcept.text` → primer `coding.display` → `medicationReference.display`
    → "Unnamed medication" (no se resuelven `Medication` referenciados: no hay en el servidor);
  - dosis: primer `dosageInstruction[].text` (Request) o `dosage[].text` (Statement), sin la
    etiqueta semántica final ("(qualifier value)"); si no hay, "No dosage recorded";
  - fecha: `authoredOn` (Request) o `effectivePeriod.start` / `effectiveDateTime` / `dateAsserted`
    (Statement);
  - origen: `request` | `statement`; orden por fecha descendente, sin fecha al final; sin
    deduplicar.
- **Razón:** FR-025 a FR-027 y DS30. No resolver referencias evita consultas extra (principio
  VIII).
- **Alternativas:** deduplicar por código RxNorm (oculta el origen y puede esconder una
  discrepancia que el clínico debe ver).

## R8. Unidades, fechas y antigüedad

- **Decisión:** `displayUnit(ucum)`: `Cel` → `°C`, `mm[Hg]` → `mmHg`, `[degF]` → `°F`; el resto tal
  cual. Fechas con el formato existente (`formatDateTime`: `14 Oct 2026, 09:40`). La marca
  "Over 12 months old" se calcula con `isOlderThanMonths(date, 12, today)`: estrictamente más de
  12 meses calendario (exactamente 12 meses no se marca).
- **Razón:** DS36, VitalTile.md y FR-015. Synthea guarda la PA en `mm[Hg]`, que el diseño muestra
  como `mmHg`.
- **Alternativas:** convertir unidades (fuera de alcance; la spec pide mostrarlas tal cual).

## R9. Caché y estados de sección

- **Decisión:** claves `chartKeys` bajo `['chart', patientId, …]`; `staleTime` por defecto del
  proyecto (5 min, `src/app/App.tsx`): al volver a la ficha se muestran los datos en caché al
  instante; si tienen más de 5 min, además se refrescan en segundo plano
  (`isFetching && !isPending` → indicador junto al título). *Retry* usa `refetch()`. El componente `SectionCard` recibe el
  estado de la consulta y aplica el aviso de lentitud a los 5 s. Tras eliminar un paciente se
  quitan sus consultas `['chart', id]`.
- **Razón:** FR-005 a FR-007 y principio VII. No hay escrituras clínicas en esta spec, así que no
  hace falta actualizar la caché tras mutaciones.
- **Alternativas:** `staleTime` largo (datos viejos sin aviso); caché persistente (innecesaria).

## R10. Pruebas

- **Decisión:** Vitest table-driven para las funciones puras (`vitals.ts`, `conditions.ts`,
  `medications.ts`, `units`), usando los fixtures reales de Synthea y casos sintéticos para los
  bordes (PA suelta, IMC con fechas distintas, 12 meses exactos, MedicationStatement, condición sin
  etiqueta). Los builders de parámetros de búsqueda (`src/fhir/chartSearch.ts`) también con tests.
  La UI se valida con `quickstart.md` contra el servidor real (aprendizaje de la 002).
- **Razón:** principio IV; la constitución no exige tests de UI y no se agregan librerías.
- **Alternativas:** Testing Library (dependencia nueva sin necesidad clara).
