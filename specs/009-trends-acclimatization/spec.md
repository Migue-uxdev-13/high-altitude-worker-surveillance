# Feature Specification: Tendencias y pestaña Acclimatization

**Feature Branch**: `009-trends-acclimatization`

**Created**: 2026-12-02

**Status**: Draft

**Hito / Fase**: Hito B · segunda parte de la Fase 7 de [`docs/PLAN.md`](../../docs/PLAN.md) (vista
de vigilancia). Sigue a la spec 008 (pestaña *Surveillance*, en producción). Usa las evaluaciones de
la spec 005 (incluidos los tipos de aclimatación) y los trabajadores de prueba del seed de la 008.

**Input**: User description: "Spec 009 (decisión del responsable de dividir la Fase 7): tendencias
(Hb con las líneas de corte según sexo, PA, IMC y SpO₂) y vista de aclimatación separada del
semáforo: controles de llegada, 24 h y 48 h con SpO₂, PA y Lake Louise, más la alerta '3 puntos en
un síntoma o suma > 6 → descenso o tratamiento'. Aceptación del PLAN: el trabajador con policitemia
muestra su tendencia de Hb cruzando el corte; el caso de Lake Louise 7 aparece en la vista de
aclimatación, no en el semáforo. Mismo flujo: spec → clarify → Claude Design → plan → tareas →
implementación."

## Clarifications

### Session 2026-12-02

- Q: ¿Para qué pacientes se muestra la pestaña *Acclimatization*? → A: Solo para inscritos en vigilancia; los no inscritos ven un estado vacío con *Enroll in surveillance* (o su motivo si no es elegible), igual que *Surveillance*.
- Q: ¿Cuántas mediciones muestra cada tendencia? → A: Las 20 más recientes de cada concepto, con la nota "Last 20 measurements" cuando hay más.
- Q: ¿La alerta "Descend or treat" se ve también fuera de la pestaña *Acclimatization*? → A: Sí, como un indicador rojo en la pestaña *Acclimatization* cuando el último control de la subida más reciente tiene la alerta (con texto oculto para lectores de pantalla); no se muestra en *Overview* ni en *Surveillance*.

## User Scenarios & Testing *(mandatory)*

> **Actor:** el clínico de policlínico de faena o de mutualidad. Un solo rol, sin login. Textos de
> la interfaz en inglés, sin asumir el género del paciente. Tendencias y aclimatación son
> **información**, no decisiones: no cambian el semáforo (D13) ni se guardan como resultado.

### User Story 1 - Tendencia de hemoglobina con los cortes (Priority: P1)

En la pestaña *Surveillance* de un paciente inscrito, el clínico ve un gráfico con la evolución de
la hemoglobina en el tiempo y las líneas de corte de su sexo (policitemia y anemia), para ver si se
acerca o cruzó un límite.

**Why this priority**: la vigilancia de salud del brief se basa en la hemoglobina repetida en el
tiempo (§3.1); es el valor que la vista longitudinal agrega sobre el semáforo puntual, y es parte de
la aceptación del PLAN.

**Independent Test**: abrir *Surveillance* de Rodrigo Muñoz (seed), ver la fila *Hemoglobin* con
"18.9 g/dL" y "Above 18.5", abrirla y ver los tres puntos 17,2 → 18,0 → 18,9 g/dL con la línea de
18,5 g/dL, el último por encima.

**Acceptance Scenarios**:

1. **Given** un hombre con hemoglobinas 17,2, 18,0 y 18,9 g/dL en tres fechas, **When** abre la
   tendencia, **Then** ve los tres puntos en orden cronológico, la línea "Polycythemia 18.5 g/dL" y
   la línea "Anemia 12 g/dL", y el punto 18,9 marcado como fuera de rango.
2. **Given** una mujer, **When** abre la tendencia, **Then** las líneas son 17,5 y 11 g/dL.
3. **Given** sexo no evaluable, **When** abre la tendencia, **Then** ve los puntos sin líneas de
   corte y la nota "Cut-offs depend on sex".
4. **Given** un solo valor, **When** abre la tendencia, **Then** ve ese punto con su fecha en los
   mismos ejes de línea y la nota "One measurement: no trend yet"; **Given** ninguno, la fila dice
   "No hemoglobin recorded" y no se puede abrir.
5. **Given** un punto, **When** el clínico lo enfoca o pasa el cursor, **Then** ve valor, unidad,
   fecha y fuente (evaluación de la app o dato de ejemplo).

---

### User Story 2 - Tendencias de PA, IMC y SpO₂ (Priority: P2)

Junto a la hemoglobina, el clínico ve las tendencias de presión arterial (sistólica y diastólica,
con la línea 139/89), IMC (con las líneas 30 y 35) y SpO₂.

**Why this priority**: completan la vista longitudinal pedida por el PLAN; la hemoglobina es la más
importante para la vigilancia.

**Independent Test**: en un paciente de Synthea con muchas mediciones, las cuatro filas de resumen
se muestran sin pedir ninguna serie; al abrir cada una, su gráfico aparece con sus líneas de
referencia y sin bloquear la pestaña.

**Acceptance Scenarios**:

1. **Given** varias mediciones de PA, **When** abre la tendencia, **Then** ve dos series
   (sistólica y diastólica) con las líneas 139 y 89 mm Hg.
2. **Given** mediciones de IMC, **When** abre la tendencia, **Then** ve la serie con las líneas 30
   y 35.
3. **Given** mediciones de SpO₂ (incluidas las de aclimatación), **When** abre la tendencia, **Then**
   ve la serie en %, sin líneas de corte de aptitud (la guía no fija una).
4. **Given** que la serie de una fila abierta tarda o falla, **When** el clínico abre esa fila,
   **Then** ese gráfico tiene su propio estado de carga o error con reintento; las demás filas y el
   resto de la pestaña no esperan.

---

### User Story 3 - Pestaña Acclimatization (Priority: P1)

El clínico abre la pestaña *Acclimatization* y ve los controles de aclimatación del trabajador
(llegada, 24 h y 48 h) en una tabla compacta por subida, con SpO₂, PA y el Lake Louise por síntoma
y total.
Si un control tiene 3 puntos en un síntoma o suma más de 6, ve la alerta "Descend or treat", aparte
del semáforo.

**Why this priority**: es la otra mitad de la aceptación del PLAN y separa la aclimatación del
semáforo de aptitud (D13, constitución V).

**Independent Test**: en Valentina Díaz (seed), el control de 24 h muestra Lake Louise 7 con la
alerta "Descend or treat", mientras su semáforo en *Surveillance* no cambia.

**Acceptance Scenarios**:

1. **Given** controles de llegada, 24 h y 48 h, **When** abre *Acclimatization*, **Then** los ve como
   columnas *Arrival* · *24 h* · *48 h* de una tabla compacta, cada una con fecha y hora, y filas
   para SpO₂, PA, cada síntoma de Lake Louise (0–3), el total, el puntaje funcional y quién lo
   registró.
2. **Given** un control con 3 puntos en dolor de cabeza o con total 7, **When** abre la pestaña,
   **Then** ese control muestra la alerta "Descend or treat" con el motivo ("3 points in headache" /
   "Total 7 above 6").
3. **Given** un control con total 6 y ningún síntoma en 3, **When** abre la pestaña, **Then** no hay
   alerta.
4. **Given** controles de varias subidas a faena (por ejemplo, dos llegadas en meses distintos),
   **When** abre la pestaña, **Then** se agrupan por subida (cada llegada con sus 24 h y 48 h
   siguientes), la más reciente aparece primero y abierta, y las anteriores colapsadas.
5. **Given** que no hay controles, **When** abre la pestaña, **Then** ve "No acclimatization
   controls recorded." con *New acclimatization control*.
6. **Given** el clínico elige *New acclimatization control*, **When** lo usa, **Then** se abre el
   asistente de evaluación con el tipo de aclimatación que corresponde ya elegido (llegada, o 24 h /
   48 h si la subida en curso ya tiene la anterior).
7. **Given** un control con Lake Louise incompleto (faltan síntomas), **When** abre la pestaña,
   **Then** el total dice "Incomplete" y la alerta solo se evalúa con los síntomas registrados en 3.
8. **Given** un paciente **no inscrito**, **When** abre *Acclimatization*, **Then** ve un estado
   vacío que explica que la aclimatación aplica a inscritos, con *Enroll in surveillance* si es
   elegible (como en *Surveillance*).
9. **Given** que el último control de la subida más reciente tiene la alerta, **When** el clínico
   abre cualquier pestaña de la ficha, **Then** la pestaña *Acclimatization* muestra un indicador
   rojo ("Descend or treat" para lectores de pantalla); con la alerta solo en subidas anteriores,
   no hay indicador.

---

### Edge Cases

- **Paciente no inscrito:** ni las tendencias (en *Surveillance*) ni *Acclimatization* se muestran;
  ambas pestañas ofrecen *Enroll in surveillance* (aclaración 1).
- **Paciente archivado:** todo de solo lectura; sin *New acclimatization control*.
- **Mediciones anuladas:** no aparecen en tendencias ni en la aclimatación.
- **Muchas mediciones** (Synthea tiene decenas de PA e IMC por paciente): las tendencias muestran un
  máximo acotado de puntos recientes y lo dicen ("Last 20 measurements").
- **Unidades:** la hemoglobina en g/L se convierte a g/dL como en el motor (spec 007).
- **Evaluación de aclimatación sin Lake Louise** (solo SpO₂ y PA): se muestra sin total ni alerta.
- **Control de 24 h sin llegada previa:** se muestra en su propia subida, con la nota "No arrival
  control". Lo mismo si llega más de 7 días después del primer control de la subida: nunca se junta
  con una llegada de otra atención (por ejemplo, de un año antes).
- **Valores de un control:** SpO₂, PA y Lake Louise de un control son siempre los de esa misma
  evaluación; no se completan con mediciones de otras fechas.
- **Accesibilidad:** cada gráfico tiene un resumen en texto (último valor, fecha, cantidad de
  puntos, si cruzó un corte) y una tabla alternativa con los mismos datos.

## Requirements *(mandatory)*

### Functional Requirements

**Tendencias (en *Surveillance*)**

- **FR-001**: La pestaña *Surveillance* MUST incluir una sección *Trends* que parte **colapsada**,
  con una fila de resumen por tema: *Hemoglobin*, *Blood pressure*, *BMI* y *SpO₂*. Cada fila
  muestra el último valor con su unidad, la fecha, la cantidad de mediciones y, si corresponde, la
  marca de corte (por ejemplo, "Above 18.5"). Al abrir una fila, su gráfico de línea se despliega
  bajo ella y **solo entonces** se pide esa serie al servidor; las filas cerradas no piden su serie.
  Un tema sin mediciones se muestra como fila no abrible ("No hemoglobin recorded"). Cada gráfico
  abierto tiene su propio estado de carga y de error con reintento. No hay gráfico de barras: con
  una o dos mediciones se usan los mismos ejes de línea, y con un solo punto se agrega la nota
  "One measurement: no trend yet".
- **FR-002**: El gráfico de hemoglobina MUST mostrar las líneas de corte según el sexo (policitemia
  > 18,5 H / > 17,5 M; anemia < 12 H / < 11 M, spec 007) y marcar los puntos fuera de rango; con
  sexo no evaluable, sin líneas y con la nota correspondiente.
- **FR-003**: El gráfico de PA MUST mostrar sistólica y diastólica con las líneas 139 y 89 mm Hg;
  el de IMC, las líneas 30 y 35; el de SpO₂, sin líneas de aptitud.
- **FR-004**: Los gráficos MUST usar poca tinta: líneas de corte punteadas con su etiqueta al final
  de la línea, sin leyenda (con dos series, cada línea lleva su nombre al final) y sin animación.
  Cada punto MUST mostrar valor, unidad, fecha y fuente en un tooltip al enfocarlo o pasar el
  cursor. Cada gráfico MUST tener un resumen en texto visible (último valor, fecha, cantidad de
  puntos y si cruzó un corte) y, tras "Show data table", una tabla con los mismos datos. Un punto
  fuera de rango se marca con forma y texto, no solo con color.
- **FR-005**: Las tendencias MUST excluir mediciones anuladas, convertir unidades reconocibles y
  mostrar como máximo las 20 mediciones más recientes de cada concepto, indicándolo.
- **FR-006**: Las tendencias MUST NOT modificar el semáforo ni guardarse.

**Aclimatación**

- **FR-007**: La ficha MUST tener la pestaña *Acclimatization* (`/patients/:id/acclimatization`)
  con los controles de aclimatación del paciente (evaluaciones de tipo llegada, 24 h y 48 h). Solo
  para inscritos; un no inscrito ve un estado vacío con *Enroll in surveillance* o su motivo.
- **FR-008**: Cada subida MUST mostrarse como una **tabla compacta** con una columna por control
  (*Arrival* · *24 h* · *48 h*, cada una con su fecha y hora) y filas para SpO₂, PA, los cuatro
  síntomas de Lake Louise (0–3), el total (o "Incomplete"), el puntaje funcional (si existe; no suma
  al total) y *Recorded by*. Un control que falta (por ejemplo, sin llegada) se ve como columna con
  la nota correspondiente ("No arrival control").
- **FR-009**: Un control con algún síntoma en 3 o con total mayor que 6 MUST mostrar la alerta
  "Descend or treat" con el motivo; la regla es una función pura con tests en sus bordes (total 6
  vs 7; síntoma 2 vs 3).
- **FR-010**: Los controles MUST agruparse por subida a faena: una llegada y los controles de 24 h y
  48 h posteriores hasta la siguiente llegada y **dentro de los 7 días** desde el primer control de
  la subida (un control posterior abre su propia subida, con la nota "No arrival control"); las subidas en orden de la más reciente a la más
  antigua y, dentro de cada una, llegada → 24 h → 48 h (también en mobile, donde cada control es
  una tarjeta). Solo la subida más reciente va abierta; las
  anteriores se muestran colapsadas (faena, altitud, fecha de inicio y cantidad de controles). Cada
  subida muestra **como máximo una** alerta "Descend or treat", en la columna del control que la
  dispara; si más de un control de la subida cumple la regla de FR-009, la alerta va en el más
  reciente de ellos, y los demás conservan solo la marca de sus valores fuera de rango.
- **FR-011**: *New acclimatization control* MUST abrir el asistente de evaluación (spec 005) con el
  tipo de aclimatación sugerido (siguiente control de la subida en curso o llegada).
- **FR-012**: La aclimatación MUST NOT influir en el semáforo (D13); la pestaña *Surveillance* no
  muestra la alerta de descenso.
- **FR-014**: La pestaña *Acclimatization* MUST mostrar un indicador rojo con ícono además del color
  (DS4), con texto oculto "Descend or treat", cuando el último control de la subida más reciente
  cumple la regla de FR-009
  (aclaración 3); la regla de "subida más reciente" es la de FR-010.
- **FR-013**: El seed de la spec 008 MUST bastar para la aceptación: Rodrigo Muñoz (tendencia de Hb)
  y Valentina Díaz (Lake Louise 7 a las 24 h).

### Key Entities *(include if feature involves data)*

- **Serie de tendencia**: concepto, puntos (valor, unidad, fecha, fuente), líneas de referencia,
  si hay más puntos que los mostrados. Se calcula al mostrar.
- **Control de aclimatación**: evaluación de tipo llegada, 24 h o 48 h con SpO₂, PA, síntomas de
  Lake Louise, total, funcional, profesional y fecha.
- **Subida a faena**: grupo de controles de una misma estadía, normalmente desde una llegada y
  dentro de los 7 días siguientes; puede no tener llegada ("No arrival control").
- **Alerta de descenso**: resultado de la regla de Lake Louise para un control (sí/no y motivo). No
  se guarda.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El trabajador con policitemia del seed muestra su tendencia de Hb cruzando el corte
  de 18,5 g/dL (aceptación del PLAN).
- **SC-002**: El caso de Lake Louise 7 (Valentina Díaz) aparece en *Acclimatization* con la alerta
  "Descend or treat", y su semáforo en *Surveillance* no cambia (aceptación del PLAN).
- **SC-003**: La regla de descenso tiene tests en sus bordes (total 6 → sin alerta, 7 → alerta;
  síntoma 2 → sin alerta, 3 → alerta) y en la agrupación por subidas.
- **SC-004**: Con la sección *Trends* colapsada no se pide ninguna serie al servidor. Al abrir una
  fila, su gráfico aparece en menos de 10 segundos en los pacientes del seed, y ninguna fila abierta
  bloquea el resto de la pestaña.
- **SC-005**: Un lector de pantalla obtiene el último valor y si se cruzó un corte de cada tendencia
  sin interactuar con el gráfico.

## Assumptions

- **Dónde van las tendencias:** dentro de *Surveillance*, como dice la arquitectura de información
  (`/patients/:id/surveillance`: "Tendencias"); solo para inscritos, igual que el resto de la
  pestaña.
- **Aclimatación solo para inscritos** (aclaración 1): como *Surveillance*; los controles
  registrados antes de inscribir aparecen al inscribir.
- **Registro de controles:** con el asistente de evaluación existente (spec 005), que ya tiene los
  tipos de aclimatación; esta spec no agrega formularios nuevos.
- **Librería de gráficos:** el PLAN nombra Recharts; la elección concreta (y su justificación como
  dependencia nueva, constitución VIII) va en el plan.
- **Máximo de puntos:** 20 por concepto, para acotar las búsquedas en el servidor del challenge
  (≈ 1 s por resultado, D23).
- **Carga diferida de las series:** la sección *Trends* parte colapsada y cada serie (hasta 20
  puntos) se pide solo al abrir su fila. La fila de resumen se arma con lo que la pestaña ya leyó
  para el semáforo y la tabla de exámenes (spec 008); si el último valor o la cantidad de
  mediciones de algún tema exige otra consulta, el plan la define y debe ser liviana (sin traer la
  serie).
- **Textos:** mandan los de la app sobre los de Claude Design. La fuente de un dato es *Recorded in
  this app* o *Sample data* (spec 008); los mensajes de carga y error son clínicos y no nombran el
  servidor FHIR (por ejemplo "Could not load this trend"). Solo la subida en curso ofrece *New
  acclimatization control*.
- **Un solo tipo de gráfico:** línea para los cuatro temas, también con una o dos mediciones; no se
  usa gráfico de barras.
- **Diseño:** las pantallas pasaron por Claude Design (canvas "HAWS · Hito A screens", sección
  *Phase 7b*). Esta spec recoge lo acordado: *Trends* colapsada con filas de resumen y gráfico de
  línea de poca tinta; *Acclimatization* como tabla compacta por subida, con solo la más reciente
  abierta y como máximo una alerta por subida; indicador rojo de la pestaña con ícono (DS4).
