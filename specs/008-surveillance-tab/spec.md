# Feature Specification: Pestaña Surveillance: semáforo, exámenes y decisión de aptitud

**Feature Branch**: `008-surveillance-tab`

**Created**: 2026-12-02

**Status**: Draft

**Hito / Fase**: Hito B · primera parte de la Fase 7 de [`docs/PLAN.md`](../../docs/PLAN.md) (vista
de vigilancia). Usa el motor de la spec 007 y la exposición de la spec 006. La segunda parte
(tendencias y pestaña *Acclimatization*) será la spec 009.

**Input**: User description: "Fase 7 dividida en dos specs (decisión del responsable): la 008 trae
la pestaña Surveillance (semáforo con razones, exposición, tabla de exámenes con vigencia y
registrar la decisión de aptitud); la 009, tendencias y Acclimatization. Datos de prueba: adelantar
un seed mínimo de la Fase 8 con 2–3 trabajadores ficticios (policitemia con Hb que cruza el corte,
Lake Louise 7 y un caso verde), idempotente y con la etiqueta del proyecto. Mismo flujo que la
Fase 5: spec → Claude Design → plan → tareas → implementación."

## Clarifications

### Session 2026-12-02

- Q: ¿La decisión de aptitud tiene una fecha de vencimiento propia? → A: Sí, la del examen ocupacional vigente: al decidir *Fit* o *Fit with restrictions* se calcula y guarda "valid until <vencimiento del examen>" (spec 007). Las decisiones de no aptitud no tienen vencimiento. Sin examen vigente, la decisión se guarda sin vencimiento y muestra "No valid occupational exam".
- Q: ¿Cómo se registran las restricciones de "Fit with restrictions"? → A: Casillas con restricciones frecuentes ("No work above 5,500 m", "No night shifts", "Requires follow-up in 3 months", "Other") más las notas; al menos una casilla; "Other" exige notas.
- Q: ¿Qué filas lleva la tabla de exámenes? → A: Examen ocupacional, Rx de tórax, test de esfuerzo y ECG, más hemoglobina y sueño (Pittsburgh, PSQI) con su último valor y fecha, sin vencimiento calculado.

## User Scenarios & Testing *(mandatory)*

> **Actor:** el clínico (médico o enfermera de policlínico de faena o de mutualidad). Un solo rol,
> sin login. Textos de la interfaz en inglés, sin asumir el género del paciente. El semáforo es
> **apoyo a la decisión**: se calcula al mostrarlo, no se guarda, y la aptitud la decide y registra
> el médico. La vigilancia aplica a pacientes **inscritos** (spec 006).

### User Story 1 - Ver el semáforo con sus razones (Priority: P1)

Al abrir la pestaña *Surveillance* de un paciente inscrito, el clínico ve el color del semáforo
(verde, amarillo o rojo) y la lista de razones. Cada razón muestra el dato que la causó, su valor,
el corte, la fecha, si es dato de la app o de ejemplo, y si una contraindicación es transitoria,
absoluta o requiere especialista. Siempre ve el aviso "Decision support. Fitness for work is signed
by a physician." y el mensaje "Evaluated on recorded conditions".

**Why this priority**: es el objetivo central del challenge y de la app: ver de un vistazo si un
trabajador puede subir y por qué.

**Independent Test**: abrir la pestaña de un trabajador del seed con policitemia y comprobar que
el semáforo es rojo con la razón "Hemoglobin … above 18.5 (male)", su fecha y su fuente.

**Acceptance Scenarios**:

1. **Given** un paciente inscrito con hemoglobina 18,9 g/dL, **When** el clínico abre
   *Surveillance*, **Then** ve el semáforo rojo con la razón de policitemia, el valor, la fecha y
   la fuente, marcada como transitoria.
2. **Given** un paciente inscrito sin contraindicaciones y con todos los datos al día, **When**
   abre la pestaña, **Then** ve el semáforo verde con "No contraindications found" y el mensaje
   "Evaluated on recorded conditions".
3. **Given** varias razones, **When** abre la pestaña, **Then** las rojas aparecen primero y cada
   razón se puede expandir para ver los datos usados; cuando el dato viene de una evaluación de la
   app, hay un enlace a esa evaluación.
4. **Given** que los datos tardan en llegar, **When** abre la pestaña, **Then** ve un estado de
   carga del semáforo ("Computing fitness light…") mientras el resto de la pestaña ya muestra lo que
   tiene; el semáforo nunca se muestra con datos parciales.
5. **Given** que una de las búsquedas falla, **When** abre la pestaña, **Then** el semáforo muestra
   "Could not compute the fitness light" con *Retry*, sin color.
6. **Given** un paciente inscrito en una faena de extrema altitud, **When** abre la pestaña,
   **Then** ve la nota "Verify SEREMI authorization (MINSAL responsibility)" junto al semáforo.
7. **Given** un paciente **no inscrito**, **When** abre la pestaña, **Then** ve un estado vacío que
   explica que la vigilancia aplica a inscritos, con *Enroll in surveillance* si es elegible, y no
   se calcula el semáforo.

---

### User Story 2 - Registrar la decisión de aptitud (Priority: P1)

Tras revisar el semáforo, el médico registra la decisión: apto, apto con restricciones, no apto
transitorio o no apto absoluto, con notas (obligatorias si hay restricciones o no aptitud) y la
fecha. La decisión se muestra junto al semáforo, sin reemplazarlo, con su fecha y su vigencia.

**Why this priority**: el brief y la constitución separan la sugerencia (semáforo) de la decisión
(médico); sin registrar la decisión, el flujo de vigilancia queda incompleto.

**Independent Test**: registrar "Temporarily unfit" con notas para el trabajador con policitemia y
comprobar que aparece como "Last fitness decision" con fecha, y que sigue visible tras recargar.

**Acceptance Scenarios**:

1. **Given** el semáforo de un paciente inscrito y activo, **When** el clínico elige *Record
   fitness decision*, marca "Fit" y guarda, **Then** la decisión aparece como "Last fitness
   decision: Fit · <fecha> · valid until <vencimiento del examen vigente>" junto al semáforo, sin
   cambiarlo.
2. **Given** el diálogo, **When** elige "Fit with restrictions", **Then** ve las casillas "No work
   above 5,500 m", "No night shifts", "Requires follow-up in 3 months" y "Other"; sin marcar ninguna
   no puede guardar ("Select at least one restriction"), y con "Other" debe escribir notas.
   **When** elige "Temporarily unfit" o "Permanently unfit" sin notas, **Then** no puede guardar y
   ve "Describe the reason".
3. **Given** que la decisión difiere del semáforo (por ejemplo "Fit" con semáforo rojo), **When**
   guarda, **Then** se guarda igual (decide el médico) y la decisión muestra la nota "Differs from
   the fitness light at the time of the decision".
4. **Given** una decisión registrada por error, **When** el clínico usa *Mark as entered in error*
   con un motivo, **Then** desaparece de la pestaña, se conserva en el servidor y queda auditada
   (mismo mecanismo de la spec 005).
5. **Given** un paciente archivado, **When** abre la pestaña, **Then** ve la última decisión pero
   no puede registrar otra.

---

### User Story 3 - Tabla de exámenes con vigencia (Priority: P2)

La pestaña muestra una tabla con el último registro de cada tipo de examen: examen ocupacional
(con su tipo), radiografía de tórax, test de esfuerzo, electrocardiograma, hemoglobina y sueño
(Pittsburgh), con fecha, resultado o valor,
fecha de vencimiento calculada y estado (vigente, por vencer o vencido) cuando la regla de
vigencia aplica.

**Why this priority**: la vigencia ya influye en el semáforo; la tabla explica qué examen falta o
vence sin tener que leer las razones una por una.

**Independent Test**: para un trabajador de 52 años con examen periódico de hace 2 años y 2 meses,
la fila del examen ocupacional dice "Expired" con la fecha de vencimiento.

**Acceptance Scenarios**:

1. **Given** un examen periódico de hace 2 años y 2 meses en una persona de 52 años, **When** se
   abre la pestaña, **Then** la fila muestra "Periodic · <fecha> · expired on <fecha>" con el estado
   *Expired*.
2. **Given** una radiografía de tórax de hace 6 años, **When** se abre la pestaña, **Then** su fila
   muestra *Expired* (vigencia de 5 años).
3. **Given** que no hay test de esfuerzo, **When** se abre la pestaña, **Then** la fila dice "Not
   recorded"; si la faena es de extrema altitud, se marca como requerido.
4. **Given** un electrocardiograma, **When** se abre la pestaña, **Then** su fila muestra fecha y
   resultado, sin vencimiento (la guía no le fija uno).
5. **Given** hemoglobina y un puntaje de Pittsburgh registrados, **When** se abre la pestaña,
   **Then** sus filas muestran el último valor (con unidad o puntaje) y la fecha, sin vencimiento.

---

### User Story 4 - Semáforo compacto en Overview (Priority: P3)

En la pestaña *Overview* de un paciente inscrito aparece un semáforo compacto (color y número de
razones) con un enlace a *Surveillance*, como pide la jerarquía de la ficha.

**Why this priority**: acelera la lectura de la ficha, pero el detalle ya está en *Surveillance*.

**Independent Test**: en *Overview* del trabajador con policitemia aparece "Fitness light: red · 1
reason · View surveillance".

**Acceptance Scenarios**:

1. **Given** un paciente inscrito, **When** abre *Overview*, **Then** ve el semáforo compacto
   arriba de *Occupational exposure*, con enlace a *Surveillance*.
2. **Given** un paciente no inscrito, **When** abre *Overview*, **Then** no aparece el semáforo
   compacto.

---

### User Story 5 - Trabajadores de prueba (Priority: P3)

Un comando de carga crea un número pequeño de trabajadores ficticios, inscritos, que cubren los
casos de aceptación: verde, policitemia progresiva (hemoglobina 17,2 → 18,0 → 18,9 en tres
controles) y Lake Louise 7 en el control de 24 h (este último para la spec 009). Se puede correr
varias veces sin duplicar.

**Why this priority**: sin estos datos no se pueden comprobar los criterios de aceptación de la
Fase 7 en el servidor del challenge.

**Independent Test**: correr la carga dos veces; la segunda no crea nada y los tres trabajadores
aparecen en la lista con su faena.

**Acceptance Scenarios**:

1. **Given** el servidor sin los trabajadores de prueba, **When** se corre la carga, **Then** se
   crean 3 pacientes ficticios con RUT válido, inscritos en faenas del seed de la spec 006, con sus
   evaluaciones y la etiqueta del proyecto.
2. **Given** que ya existen, **When** se corre de nuevo, **Then** no se crea ningún duplicado.
3. **Given** el trabajador con policitemia, **When** se abre su *Surveillance*, **Then** el
   semáforo es rojo por hemoglobina; **Given** el trabajador verde, **Then** el semáforo es verde.

---

### Edge Cases

- **Paciente archivado e inscrito:** la pestaña es de solo lectura (sin *Record fitness decision*
  ni *Change worksite*).
- **Inscrito sin ningún dato clínico:** el semáforo es amarillo con las razones de datos faltantes;
  la tabla de exámenes muestra "Not recorded" en cada fila.
- **Decisión anterior al último examen:** se muestra con la nota "Before the last evaluation".
- **Decisión de otra fuente** (sin la etiqueta del proyecto o sin el código de la app): no se
  considera decisión de aptitud.
- **Varias decisiones:** se muestra la más reciente no anulada; las anteriores en un historial
  colapsable.
- **Conflicto al guardar** (otra pestaña cambió algo): crear la decisión no edita recursos
  existentes, por lo que no hay conflicto; anularla usa la versión vigente como en la spec 005.
- **Latencia:** el semáforo espera a todas sus lecturas (~13–18 s la primera vez, menos si la ficha
  ya cargó sus secciones); el resto de la pestaña no espera al semáforo.
- **Recarga después de guardar:** la decisión aparece sin volver a pedir todo, con la respuesta del
  servidor.

## Requirements *(mandatory)*

### Functional Requirements

**Pestaña y semáforo**

- **FR-001**: La ficha MUST tener la pestaña *Surveillance* (`/patients/:id/surveillance`) junto a
  *Overview* y *Evaluations*.
- **FR-002**: Para pacientes inscritos, la pestaña MUST mostrar el semáforo calculado con el motor
  de la spec 007 sobre los datos actuales del servidor: color, razones ordenadas (rojas primero),
  notas, el mensaje "Evaluated on recorded conditions" y el aviso "Decision support. Fitness for
  work is signed by a physician.".
- **FR-003**: Cada razón MUST poder expandirse para ver los datos usados (valor, unidad, fecha,
  fuente) y la clasificación si es roja; si el dato pertenece a una evaluación de la app, MUST
  enlazar a su detalle.
- **FR-004**: El semáforo MUST mostrarse solo cuando todas sus lecturas terminaron; mientras tanto,
  estado de carga; si alguna falla, error con reintento y sin color (constitución V y VII).
- **FR-005**: El semáforo MUST NOT guardarse en el servidor.
- **FR-006**: Para pacientes no inscritos, la pestaña MUST mostrar un estado vacío con la
  explicación y *Enroll in surveillance* (si es elegible), sin calcular el semáforo.
- **FR-007**: La pestaña MUST mostrar la exposición vigente (faena, altitud, empleador, turno,
  tipo) en forma compacta, con *Change worksite* para pacientes activos.

**Decisión de aptitud**

- **FR-008**: El clínico MUST poder registrar una decisión de aptitud para un paciente inscrito y
  activo: *Fit*, *Fit with restrictions*, *Temporarily unfit* o *Permanently unfit*, con fecha (hoy
  por defecto, no futura) y notas (hasta 500 caracteres). *Fit with restrictions* exige marcar al
  menos una restricción de una lista cerrada ("No work above 5,500 m", "No night shifts",
  "Requires follow-up in 3 months", "Other"); "Other" y las decisiones de no aptitud exigen notas.
  *Recorded by* es obligatorio y se prellena con el último profesional usado en el navegador
  (DS73). Para *Fit* y
  *Fit with restrictions*, el diálogo muestra y guarda la vigencia "valid until <vencimiento del
  examen ocupacional vigente>" (spec 007); sin examen vigente, avisa "No valid occupational exam"
  y guarda sin vencimiento. Las decisiones de no aptitud no tienen vencimiento.
- **FR-009**: La decisión MUST guardarse como un registro clínico propio, con la etiqueta del
  proyecto, vinculado al paciente y a la última evaluación cuando exista, y con el color del
  semáforo al momento de decidir.
- **FR-010**: La pestaña MUST mostrar la última decisión no anulada junto al semáforo (resultado,
  fecha, notas, nota de diferencia con el semáforo y "Before the last evaluation" si corresponde) y
  las anteriores en un historial colapsable; las restricciones se muestran como etiquetas. Una
  decisión de aptitud cuya vigencia ya pasó se
  muestra como "Expired on <fecha>".
- **FR-011**: La decisión MUST poder anularse con *Mark as entered in error* y motivo, con
  auditoría, igual que los demás datos clínicos (spec 005).
- **FR-012**: Tras guardar o anular, la pestaña MUST actualizarse con la respuesta del servidor,
  sin volver a pedir todas las lecturas.

**Exámenes**

- **FR-013**: La pestaña MUST mostrar una tabla con el último examen ocupacional (tipo y fecha),
  la última radiografía de tórax, el último test de esfuerzo, el último electrocardiograma, la
  última hemoglobina y el último puntaje de Pittsburgh (PSQI), con fecha, resultado o valor y,
  cuando aplica (examen ocupacional y Rx de tórax), vencimiento y estado (*Valid*, *Due soon*, *Expired*) según la
  vigencia de la spec 007; sin registro, "Not recorded".
- **FR-014**: El test de esfuerzo MUST marcarse como requerido cuando la faena es de extrema
  altitud y no hay uno normal del último año.

**Overview**

- **FR-015**: *Overview* MUST mostrar, solo para inscritos, un semáforo compacto (color y número de
  razones) con enlace a *Surveillance*.

**Trabajadores de prueba**

- **FR-016**: Un comando de carga idempotente MUST crear 3 trabajadores ficticios con RUT válido e
  inscritos en faenas del seed: verde (todos los datos al día y normales), policitemia progresiva
  (hemoglobina 17,2 → 18,0 → 18,9 en tres evaluaciones) y Lake Louise 7 en el control de
  aclimatación de 24 h. Todo con la etiqueta del proyecto; una segunda corrida no duplica.

### Key Entities *(include if feature involves data)*

- **Decisión de aptitud**: paciente, evaluación vinculada (opcional), resultado (uno de cuatro),
  fecha, vigencia (hasta el vencimiento del examen ocupacional, solo en aptitud), restricciones
  (lista cerrada, solo en *Fit with restrictions*), notas, color del
  semáforo al decidir, estado (vigente o anulada). Es el único dato nuevo
  que se guarda.
- **Semáforo** (spec 007): se calcula al mostrar; no se guarda.
- **Fila de examen**: tipo (examen ocupacional, Rx de tórax, test de esfuerzo, ECG, hemoglobina,
  Pittsburgh), fecha, resultado o valor, y vencimiento y estado cuando aplica; se calcula al mostrar.
- **Trabajador de prueba**: paciente ficticio con RUT, asignación a faena y evaluaciones.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El trabajador con policitemia del seed muestra el semáforo rojo con la razón de
  hemoglobina, su valor y su fecha (aceptación del PLAN, parte de semáforo).
- **SC-002**: Un clínico identifica en menos de 30 segundos, desde que el semáforo aparece, qué
  dato causa cada razón y de cuándo es (revisión con los trabajadores del seed).
- **SC-003**: Registrar una decisión de aptitud toma menos de 1 minuto y queda visible tras
  recargar la página.
- **SC-004**: El semáforo nunca se muestra con datos parciales ni en verde cuando falta un dato
  necesario (comprobado con un paciente inscrito sin datos y simulando una lectura fallida).
- **SC-005**: Las secciones de la pestaña que no dependen del semáforo (exposición, decisión,
  exámenes) aparecen sin esperar al semáforo.
- **SC-006**: La carga de trabajadores de prueba corrida dos veces deja exactamente 3 trabajadores
  de prueba.

## Assumptions

- **Modelo de la decisión:** `DiagnosticReport` con `conclusionCode` de un CodeSystem local
  (*fit*, *fit-with-restrictions*, *temporarily-unfit*, *permanently-unfit*), como en
  `docs/fhir-modeling-decisions.md` (D17), con los códigos en inglés y la base canónica del
  proyecto; se detalla en el plan.
- **Vigencia de la decisión:** la de aptitud vence con el examen ocupacional vigente al decidir
  (aclaración 1); se calcula con la vigencia de la spec 007 y se guarda en la decisión.
- **Solo un rol:** cualquier clínico puede registrar la decisión (sin firma ni login; la firma
  médica está en el roadmap).
- **Datos del semáforo:** las mismas 18 lecturas de la spec 007, reutilizando las cachés de la
  ficha cuando ya están cargadas.
- **Seed:** usa las faenas y empresas del seed de la spec 006; el trabajador de Lake Louise sirve a
  la spec 009 y su semáforo no se ve afectado (D13). El seed completo (6–10 trabajadores, `--reset`)
  sigue en la Fase 8.
- **Diseño:** las pantallas nuevas (pestaña, diálogo, semáforo compacto) pasan por Claude Design
  antes del plan, como en la Fase 5.
