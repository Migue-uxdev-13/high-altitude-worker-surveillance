# Feature Specification: Ficha clínica del paciente

**Feature Branch**: `003-patient-chart`

**Created**: 2026-11-30

**Status**: Draft

**Hito / Fase**: Hito A · Fase 2 de [`docs/PLAN.md`](../../docs/PLAN.md) (semana 2 del challenge). Con
esta spec se completa el Hito A.

**Input**: User description: "Ficha clínica del paciente: en la página del paciente, reemplazando el
placeholder 'Clinical summary arrives in the next release.', un resumen clínico de solo lectura con
tres secciones independientes: signos vitales (PA, FC, T°, FR, SpO₂, talla, peso e IMC, con último
valor, fecha e historial), condiciones activas (enfermedades separadas de hallazgos, D11) y
medicamentos activos (MedicationRequest + MedicationStatement, D10). Según
docs/INFORMATION-ARCHITECTURE.md §5.5 y §7, las pantallas PatientChart*.dc.html (DS29, DS30, DS36),
los componentes VitalTile y SectionCard y el catálogo de códigos. Restricciones: búsquedas por
paciente de 10–25 s que crecen con la cantidad de recursos devueltos, una consulta por sección en
paralelo con estado propio, pacientes Synthea sin SpO₂ y casi sin temperatura, muchos hallazgos
sociales registrados como condiciones."

## User Scenarios & Testing *(mandatory)*

> **Actor:** el clínico (médico o enfermera de policlínico de faena o de mutualidad). Un solo rol,
> sin login. La ficha es **de solo lectura** en esta spec: agregar, editar o anular datos clínicos
> corresponde al Hito B (Fase 4). Los textos de la interfaz están en inglés (constitución) y no
> asumen el género del paciente.

### User Story 1 - Ver los signos vitales más recientes (Priority: P1)

Como clínico, al abrir la ficha de un paciente quiero ver de un vistazo el último valor de cada
signo vital, con su unidad y fecha, para conocer su estado actual antes de evaluarlo.

**Why this priority**: es el bloque principal de la ficha (DS29: a todo el ancho y arriba) y el más
relevante en altura (SpO₂ y PA). Es requisito explícito de la semana 2 del challenge.

**Independent Test**: abrir un paciente Synthea con mediciones → se ven 8 indicadores en el orden
SpO₂, blood pressure, heart rate, respiratory rate, temperature, weight, height, BMI; los que tienen
datos muestran valor, unidad y fecha, y la PA aparece como `120/80 mmHg`.

**Acceptance Scenarios**:

1. **Given** un paciente con mediciones de PA, FC, FR, peso, talla e IMC, **When** el clínico abre
   su ficha, **Then** cada indicador muestra el valor más reciente, su unidad legible y la fecha y
   hora de esa medición.
2. **Given** un paciente cuya última PA registra sistólica 120 y diastólica 80, **When** se muestra la
   ficha, **Then** el indicador de PA dice `120/80 mmHg` en un solo indicador.
3. **Given** un paciente sin ninguna medición de SpO₂ (caso habitual en Synthea), **When** se muestra
   la ficha, **Then** el indicador de SpO₂ dice "Not recorded", sin guion ni cero, y los demás
   indicadores se muestran con normalidad.
4. **Given** un paciente con peso y talla medidos el mismo día y sin IMC registrado para ese día,
   **When** se muestra la ficha, **Then** el IMC aparece calculado a partir de esos valores, con la
   nota "calculated from weight and height".
5. **Given** una temperatura registrada en grados Celsius, **When** se muestra, **Then** la unidad
   aparece como `°C`.
6. **Given** un indicador cuya última medición tiene más de 12 meses, **When** se muestra, **Then**
   el indicador lleva la marca "Over 12 months old" con estilo de revisión.

---

### User Story 2 - Ver el historial de un signo vital (Priority: P2)

Como clínico, quiero abrir el historial de un signo vital para ver cómo ha variado en el tiempo y no
juzgar solo por el último valor.

**Why this priority**: el challenge pide "historial" junto al último valor, pero es secundario
frente al valor actual y se consulta solo cuando hace falta.

**Independent Test**: en la ficha de un paciente con varias mediciones de peso, seleccionar el
indicador de peso → se ve la lista de mediciones de peso con valor y fecha, de la más reciente a la
más antigua.

**Acceptance Scenarios**:

1. **Given** la ficha con los indicadores cargados, **When** el clínico selecciona un indicador,
   **Then** se abre el historial de esa medida con cada valor, su unidad y su fecha, ordenado de la
   más reciente a la más antigua.
2. **Given** el historial de PA, **When** se muestra, **Then** cada fila presenta la PA como
   `sistólica/diastólica mmHg`.
3. **Given** una medida sin registros, **When** el clínico abre su historial, **Then** ve un mensaje
   de que no hay mediciones registradas de esa medida.
4. **Given** el historial abierto, **When** el clínico lo cierra con el teclado o el botón de
   cierre, **Then** vuelve a la ficha con el foco en el indicador que lo abrió.
5. **Given** el botón *View history* del encabezado de la sección, **When** el clínico lo usa,
   **Then** se abre el mismo historial, con la opción de cambiar de medida.

---

### User Story 3 - Ver las condiciones activas, separadas de los hallazgos (Priority: P3)

Como clínico, quiero ver las enfermedades activas del paciente sin que se mezclen con hallazgos
sociales o administrativos (empleo, estrés, sobrepeso), para identificar rápido lo clínicamente
relevante.

**Why this priority**: requisito de la semana 2. En los datos Synthea los hallazgos sociales son
numerosos y, mezclados, ocultan las enfermedades (D11).

**Independent Test**: abrir un paciente Synthea con hipertensión activa y hallazgos como
"Full-time employment" → la hipertensión aparece en la lista principal con su fecha de inicio y los
hallazgos quedan en un bloque colapsado "Findings (n) · not diseases".

**Acceptance Scenarios**:

1. **Given** un paciente con condiciones en estado clínico activo, recurrente o en recaída, **When**
   se muestra la ficha, **Then** la sección *Active conditions* lista esas condiciones con su nombre
   y la fecha de inicio ("Since …").
2. **Given** condiciones resueltas, inactivas, refutadas o marcadas como ingresadas por error,
   **When** se muestra la ficha, **Then** no aparecen en la sección.
3. **Given** condiciones clasificadas como hallazgos (*finding*), **When** se muestra la ficha,
   **Then** aparecen solo dentro de un bloque colapsado por defecto titulado
   "Findings (n) · not diseases", donde n es la cantidad de hallazgos.
4. **Given** un paciente que solo tiene hallazgos activos, **When** se muestra la ficha, **Then** la
   lista principal indica que no hay enfermedades activas registradas y el bloque de hallazgos
   sigue disponible.
5. **Given** un paciente sin condiciones activas, **When** se muestra la ficha, **Then** la sección
   dice "No active conditions recorded."

---

### User Story 4 - Ver los medicamentos activos (Priority: P4)

Como clínico, quiero ver en una sola lista los medicamentos activos del paciente, tanto los
prescritos como los que el paciente declara tomar, para considerar tratamientos en curso.

**Why this priority**: requisito de la semana 2; cierra el resumen clínico mínimo del Hito A.

**Independent Test**: abrir un paciente Synthea con una prescripción activa → el medicamento aparece
con su nombre, dosis (o "No dosage recorded"), fecha y el origen "Prescription (MedicationRequest)".

**Acceptance Scenarios**:

1. **Given** un paciente con prescripciones activas y declaraciones de uso activas, **When** se
   muestra la ficha, **Then** ambos tipos aparecen en una sola lista con nombre, dosis y fecha.
2. **Given** un medicamento de una prescripción, **When** se muestra, **Then** indica como dato
   secundario el origen "Prescription (MedicationRequest)"; si es una declaración, "Reported
   (MedicationStatement)".
3. **Given** un medicamento sin instrucciones de dosis en texto, **When** se muestra, **Then** dice
   "No dosage recorded".
4. **Given** prescripciones detenidas, completadas, canceladas o ingresadas por error, **When** se
   muestra la ficha, **Then** no aparecen.
5. **Given** un paciente sin medicamentos activos, **When** se muestra la ficha, **Then** la sección
   dice "No active medications recorded."

---

### User Story 5 - Secciones que cargan y fallan por separado (Priority: P5)

Como clínico, quiero que cada sección de la ficha cargue a su ritmo y que el fallo o la lentitud de
una no me impida ver las demás, porque el servidor puede tardar hasta 40 s por búsqueda.

**Why this priority**: es transversal a las historias 1–4 (constitución VII) y se valida con ellas,
pero se especifica aparte porque define el comportamiento ante el servidor lento.

**Independent Test**: abrir una ficha con la red ralentizada o con una búsqueda que falla → el
encabezado aparece primero, cada sección muestra su propio esqueleto de carga y la que falla
muestra un error con *Retry* mientras las otras muestran sus datos.

**Acceptance Scenarios**:

1. **Given** el clínico abre una ficha, **When** los datos demográficos llegan antes que los
   clínicos, **Then** el encabezado se muestra de inmediato y cada sección muestra un esqueleto de
   carga con la forma de su contenido.
2. **Given** una sección que lleva más de 5 s cargando, **When** sigue sin respuesta, **Then**
   muestra "Still loading — FHIR searches can take up to 40 s."
3. **Given** que la búsqueda de una sección falla, **When** termina con error, **Then** esa sección
   muestra un mensaje que dice que las demás no se ven afectadas y el botón *Retry*; las otras
   secciones siguen cargando o mostrando sus datos.
4. **Given** una sección con error, **When** el clínico pulsa *Retry*, **Then** solo esa sección
   vuelve a cargar.
5. **Given** una ficha ya visitada en la sesión, **When** el clínico vuelve a abrirla, **Then** ve
   de inmediato los datos anteriores; si tienen más de 5 minutos, además se actualizan en segundo
   plano con un indicador pequeño junto al título.
6. **Given** un paciente archivado, **When** se abre su ficha, **Then** el resumen clínico se
   muestra igual, de solo lectura, bajo el aviso de archivado existente.

---

### Edge Cases

- **Paciente sin ningún dato clínico** (recién creado en la app): las tres secciones muestran su
  estado vacío y los 8 indicadores dicen "Not recorded"; nada aparece como error.
- **PA registrada solo como sistólica y diastólica sueltas**, sin panel: se combinan si tienen la
  misma fecha y hora. Si falta uno de los dos componentes, se muestra solo el disponible con su
  etiqueta (p. ej. "Systolic 128 mmHg"), nunca con un guion en lugar del valor que falta.
- **SpO₂ registrada con códigos equivalentes** (oximetría de pulso o saturación arterial): se toma
  cualquiera de los códigos del conjunto equivalente y se muestra el más reciente.
- **Varias mediciones con la misma fecha y hora**: se muestra una sola, la última registrada.
- **Mediciones ingresadas por error o canceladas**: no cuentan como último valor ni aparecen en el
  historial.
- **Valores sin unidad o con una unidad inesperada**: se muestra el valor con la unidad tal como
  viene; no se convierte.
- **IMC registrado y también calculable**: se muestra el registrado; solo se calcula cuando no hay
  IMC registrado del mismo día que el peso y la talla más recientes.
- **Peso y talla de fechas distintas**: no se calcula el IMC; si tampoco hay IMC registrado, el
  indicador dice "Not recorded".
- **Condición sin fecha de inicio**: se muestra sin "Since …".
- **Condición con código no SNOMED o sin clasificación reconocible**: se muestra con las
  enfermedades (es preferible no ocultar algo potencialmente relevante).
- **Medicamento sin nombre legible**: se muestra "Unnamed medication" y su origen.
- **El mismo fármaco como prescripción y como declaración**: aparecen ambas entradas, cada una con
  su origen.
- **Muchos registros** en condiciones o medicamentos: se muestran hasta 50 por sección (el máximo
  observado en los datos de ejemplo es 13); si hay más, la sección lo indica ("Showing 50 of N").
- **El paciente no existe o fue eliminado**: se mantiene el comportamiento actual de la página del
  paciente (spec 002); las secciones clínicas no se muestran.

## Requirements *(mandatory)*

### Functional Requirements

**Estructura de la ficha**

- **FR-001**: La página del paciente DEBE reemplazar el texto provisional "Clinical summary arrives
  in the next release." por el resumen clínico, bajo el encabezado demográfico existente.
- **FR-002**: El resumen DEBE organizarse según DS29: *Vital signs* a todo el ancho arriba y, debajo,
  *Active conditions* y *Active medications* en dos columnas (una sola columna en pantallas
  angostas, DS15). En el Hito A solo existe la pestaña *Overview*.
- **FR-003**: El resumen clínico DEBE ser de solo lectura: no ofrece acciones para crear, editar o
  anular datos clínicos.

**Carga independiente (constitución VII)**

- **FR-004**: Cada sección (signos vitales, condiciones, medicamentos) DEBE obtener sus datos con
  su propia consulta, lanzada en paralelo con las demás y con el encabezado.
- **FR-005**: Cada sección DEBE tener sus propios estados: cargando (esqueleto con la forma del
  contenido), lenta (aviso tras 5 s), vacía (texto que nombra lo que falta), error (mensaje, aviso
  de que las demás secciones no se ven afectadas y *Retry*) y actualizando (datos previos visibles
  con un indicador junto al título).
- **FR-006**: El error o la demora de una sección NO DEBE ocultar ni bloquear el encabezado ni las
  demás secciones. *Retry* DEBE reintentar solo la sección afectada.
- **FR-007**: Al volver a una ficha ya visitada en la sesión, el sistema DEBE mostrar de inmediato
  los datos anteriores y, si tienen más de 5 minutos, actualizarlos en segundo plano.
- **FR-008**: Las consultas DEBEN acotarse al paciente y a los conceptos clínicos que la sección
  muestra (constitución VII, D12): la sección de signos vitales pide solo los 8 conceptos, y el
  historial se obtiene solo cuando el clínico lo abre, salvo que los datos ya estén disponibles.

**Signos vitales**

- **FR-009**: La sección DEBE mostrar 8 indicadores en este orden: SpO₂, blood pressure, heart rate,
  respiratory rate, temperature, weight, height, BMI.
- **FR-010**: Cada indicador DEBE mostrar el valor de la medición más reciente, la unidad legible y
  la fecha y hora de esa medición. Sin datos, DEBE mostrar "Not recorded" (nunca un guion ni 0).
- **FR-011**: Cada concepto DEBE buscarse por su conjunto de códigos equivalentes del catálogo del
  proyecto (constitución II), por ejemplo SpO₂ = {2708-6, 59408-5}.
- **FR-012**: La PA DEBE mostrarse como un solo indicador `sistólica/diastólica mmHg`, a partir de
  los componentes sistólico y diastólico del panel de PA o, si no hay panel, de mediciones sueltas de
  sistólica y diastólica con la misma fecha y hora.
- **FR-013**: Si no hay IMC registrado para la fecha del peso y la talla más recientes, y ambos se
  midieron el mismo día, el sistema DEBE calcular el IMC (peso / talla², con un decimal) y marcarlo
  "calculated from weight and height" (D14). El cálculo DEBE ser una regla pura con tests
  (constitución IV).
- **FR-014**: Las unidades DEBEN mostrarse en forma legible según DS36: `Cel` se muestra como `°C`
  y `mm[Hg]` como `mmHg`; las unidades UCUM ya legibles (`mmHg`, `kg`, `cm`, `%`, `/min`, `kg/m2`) se muestran tal cual.
- **FR-015**: Un indicador cuya medición más reciente tenga más de 12 meses DEBE llevar la marca
  "Over 12 months old" con estilo de revisión. En esta spec no se marcan valores fuera de rango
  clínico: eso corresponde al motor de reglas del Hito B.
- **FR-016**: Las mediciones con estado *entered-in-error* o *cancelled* NO DEBEN considerarse ni en
  el último valor ni en el historial.

**Historial de signos vitales**

- **FR-017**: Seleccionar un indicador (con mouse o teclado) DEBE abrir el historial de esa medida:
  todas las mediciones del paciente para ese concepto, con valor, unidad y fecha, de la más reciente
  a la más antigua. El botón *View history* del encabezado de la sección DEBE abrir el mismo
  historial, con la posibilidad de elegir la medida.
- **FR-018**: El historial DEBE tener sus propios estados de carga, vacío y error con *Retry*, sin
  afectar a la ficha.
- **FR-019**: El historial DEBE poder cerrarse con el teclado y devolver el foco al elemento que lo
  abrió.

**Condiciones activas (D11)**

- **FR-020**: La sección DEBE listar las condiciones del paciente cuyo estado clínico es activo,
  recurrente o en recaída, excluyendo las que tengan estado de verificación *refuted* o
  *entered-in-error*.
- **FR-021**: Cada condición DEBE mostrar su nombre y, si existe, la fecha de inicio ("Since …").
- **FR-022**: El sistema DEBE clasificar cada condición como enfermedad o hallazgo según la etiqueta
  semántica de SNOMED CT del nombre (`(disorder)`, `(finding)`, etc.), con una lista de excepciones
  mantenida en el proyecto. Lo que no pueda clasificarse DEBE tratarse como enfermedad. La
  clasificación DEBE ser una regla pura con tests.
- **FR-023**: Las enfermedades DEBEN mostrarse primero. Los hallazgos DEBEN agruparse en un bloque
  colapsado por defecto titulado "Findings (n) · not diseases" (DS30).
- **FR-024**: Sin condiciones activas, la sección DEBE decir "No active conditions recorded."; si
  solo hay hallazgos, la lista principal DEBE indicar que no hay enfermedades activas y mantener el
  bloque de hallazgos.

**Medicamentos activos (D10)**

- **FR-025**: La sección DEBE unir en una sola lista las prescripciones activas y las declaraciones
  de uso activas del paciente.
- **FR-026**: Cada medicamento DEBE mostrar nombre, dosis (instrucción en texto o "No dosage
  recorded"), fecha ("Since …" con la fecha de prescripción o del período de uso) y, como dato
  secundario, el origen: "Prescription (MedicationRequest)" o "Reported (MedicationStatement)"
  (DS30).
- **FR-027**: La lista DEBE ordenarse de la fecha más reciente a la más antigua.
- **FR-028**: Sin medicamentos activos, la sección DEBE decir "No active medications recorded."
- **FR-029**: Si una de las dos consultas de medicamentos falla, la sección DEBE mostrar el estado de
  error con *Retry* (no una lista parcial presentada como completa).

**Calidad**

- **FR-030**: Las reglas de signos vitales (último valor por concepto, extracción de PA, cálculo de
  IMC, antigüedad de la medición, formato de unidades), la clasificación de condiciones y la unión
  de medicamentos DEBEN implementarse como funciones puras con tests table-driven, incluidos los
  bordes (exactamente 12 meses, mismo día vs. día distinto).
- **FR-031**: Los textos de la interfaz DEBEN estar en inglés, coincidir con las pantallas
  `PatientChart*.dc.html` y no asumir el género del paciente.
- **FR-032**: Los indicadores y el historial DEBEN ser operables con teclado y tener nombres
  accesibles (WCAG 2.1 AA, recomendado por la constitución).

### Key Entities *(include if feature involves data)*

- **Medición de signo vital**: un valor observado de un concepto (SpO₂, PA, FC, FR, T°, peso, talla,
  IMC) para el paciente, con unidad, fecha y hora y estado. La PA tiene dos componentes (sistólica y
  diastólica). Se identifica por un conjunto de códigos LOINC equivalentes.
- **Resumen de signo vital** (derivado, no se guarda): el último valor de un concepto con su fecha,
  la marca de antigüedad y, en el IMC, si fue calculado.
- **Condición**: un problema de salud del paciente con estado clínico, estado de verificación, fecha
  de inicio y un código (SNOMED CT en los datos Synthea). Se clasifica, al mostrarse, como
  enfermedad o hallazgo.
- **Medicamento activo** (derivado, no se guarda): la unión de una prescripción o una declaración de
  uso, con nombre, dosis en texto, fecha y origen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Al abrir cualquiera de los pacientes de ejemplo del servidor, se ven las cuatro
  partes (encabezado, signos vitales, condiciones y medicamentos); las que no tienen datos muestran
  su estado vacío y ninguna queda en blanco.
- **SC-002**: El encabezado demográfico aparece en menos de 2 s, sin esperar a las secciones
  clínicas.
- **SC-003**: Con una sección forzada a fallar, las otras dos muestran sus datos y el reintento
  recupera la sección fallida sin recargar la página.
- **SC-004**: En los pacientes de ejemplo, ningún hallazgo social (empleo, estrés, nivel educativo,
  situación de vivienda, etc.) aparece en la lista principal de enfermedades.
- **SC-005**: Al menos un medicamento activo prescrito de un paciente Synthea aparece en la lista
  con su origen.
- **SC-006**: La PA se muestra como `120/80 mmHg` (formato sistólica/diastólica) en el 100 % de los
  pacientes que tienen PA.
- **SC-007**: Al volver a una ficha ya visitada, los datos se ven en menos de 1 s.
- **SC-008**: Un clínico encuentra el último valor de SpO₂ o PA y su fecha en menos de 10 s desde que
  la sección termina de cargar.

## Assumptions

- La ficha usa los datos tal como están en el servidor (Synthea y los creados por la app); no se
  agregan datos de ejemplo en esta spec (el seed es la Fase 8).
- El historial se presenta como una lista de valores con fecha. Un gráfico de tendencias queda para
  la pestaña *Surveillance* del Hito B, donde las tendencias son parte del alcance (IA §3).
- El historial muestra todas las mediciones del concepto; si un paciente tuviera cientos, se
  aceptará paginarlo o limitarlo en el plan, siempre que se indique que hay más.
- El texto de un indicador sin datos es "Not recorded" (componente VitalTile), que prevalece sobre
  el "No data" genérico del PLAN.
- La clasificación enfermedad/hallazgo se basa en la etiqueta semántica del nombre SNOMED, que es lo
  que traen los datos Synthea; la lista de excepciones se ajusta durante la implementación con los
  pacientes de ejemplo.
- El aviso de antigüedad usa el umbral de 12 meses del componente VitalTile; no es una regla
  clínica de vigencia de exámenes (esa es del Hito B).
- No se marcan valores fuera de rango (p. ej. PA > 139/89): esas marcas dependen del motor de reglas
  del Hito B (Fase 6) y del semáforo, que no forma parte de esta spec.
- El tiempo de las secciones clínicas depende del servidor (10–40 s); los criterios de éxito miden
  lo que controla la app (encabezado inmediato, independencia de secciones, caché), no la latencia
  del servidor.
- Dependencias: proxy y cliente FHIR (spec 001), catálogo de códigos validado (spec 001) y página del
  paciente con encabezado y estado archivado (spec 002).
