# Feature Specification: Datos ocupacionales e inscripción en vigilancia

**Feature Branch**: `006-occupational-enrollment`

**Created**: 2026-12-01

**Status**: Draft

**Hito / Fase**: Hito B · Fase 5 de [`docs/PLAN.md`](../../docs/PLAN.md) (datos ocupacionales e
inscripción). Depende de la Fase 4 (spec 005), ya en producción.

**Input**: User description: "006-occupational-enrollment — Hito B, Fase 5 de docs/PLAN.md (datos
ocupacionales e inscripción). Alcance: (1) seed `npm run seed:worksites` con empresas mandantes y
contratistas (Organization) y faenas (Location con position.altitude en metros,
managingOrganization = mandante), ficticias, con la etiqueta seed; al menos una faena ≥ 5.500 m;
(2) pantallas de solo lectura /worksites y /worksites/:id; (3) 'Enroll in surveillance' solo para
pacientes activos de 18 años o más; exige RUT (si falta, se pide en el diálogo con DV validado y se
guarda en el Patient con If-Match); diálogo con empleador, faena, turno, tipo de exposición
(crónica o esporádica; extrema se deriva de altitud ≥ 5.500 m), cargo/ocupación opcional y fecha
de inicio; aviso 'Verify SEREMI authorization (MINSAL responsibility)' si la faena tiene ≥ 5.500 m;
crea la Observation estilo ODH en una transacción con la actualización del Patient; (4) 'Change
worksite' cierra la asignación vigente y crea una nueva (queda historial); (5) 'End exposure'
cierra la asignación vigente sin crear otra; (6) encabezado con badge 'Enrolled · <faena> ·
<altitud> m' y sección 'Occupational exposure' en Overview; (7) columna Surveillance en la lista de
pacientes. Decisiones del responsable: seed + solo lectura de faenas; sin pestaña Surveillance
(Fase 6); End exposure incluido; mismo flujo que la Fase 4. Modelado en
docs/fhir-modeling-decisions.md §B. Aceptación del plan: inscribir un paciente adulto lo muestra
con faena y altitud en la lista; no se puede inscribir a un menor de 18 años."

## Clarifications

### Session 2026-12-01

- Q: ¿Con qué recurso se registra la asignación laboral (trabajador ↔ faena ↔ empleador ↔ periodo)? → A: Observation estilo ODH, con la faena en `focus` (buscable por faena) y además en la extensión local; un recurso por asignación. Se descartan EpisodeOfCare (sin campos para faena, turno y altitud, que irían en extensiones no buscables) y la combinación EpisodeOfCare + Observation (dos recursos por asignación).
- Q: ¿Cómo se elige el empleador respecto de la faena? → A: Lista única con todas las empresas del seed (mandantes y contratistas), sin relación con la faena; si el trabajador es de la mandante, se elige la mandante.

## User Scenarios & Testing *(mandatory)*

> **Actor:** el clínico (médico o enfermera de policlínico de faena o de mutualidad). Un solo rol,
> sin login. Textos de la interfaz en inglés, sin asumir el género del paciente. La **inscripción**
> declara que el trabajador está expuesto a gran altitud en una faena concreta; es el dato que la
> Fase 6 usará para el semáforo. Esta spec **no** calcula aptitud ni vigencia de exámenes.

### User Story 1 - Inscribir a un trabajador en vigilancia (Priority: P1)

Como clínico, quiero inscribir a un trabajador adulto en el programa de vigilancia indicando su
empleador, la faena donde trabaja, el turno y el tipo de exposición, para que la app sepa a qué
altitud está expuesto y desde cuándo.

**Why this priority**: es el corazón de la Fase 5 y el insumo del motor de reglas (Fase 6). Sin
inscripción, la app no distingue a un trabajador expuesto de un paciente cualquiera.

**Independent Test**: en un paciente activo de 38 años con RUT, *Enroll in surveillance* → empleador
"Servicios Andinos", faena "Cerro Alto (4.200 m)", turno 7x7, exposición crónica, inicio hoy →
*Enroll* → el encabezado dice "Enrolled · Cerro Alto · 4,200 m" y la sección *Occupational
exposure* muestra la asignación vigente.

**Acceptance Scenarios**:

1. **Given** un paciente activo de 18 años o más, **When** el clínico abre la ficha, **Then** ve la
   acción *Enroll in surveillance* en la sección *Occupational exposure* y en el encabezado.
2. **Given** un paciente menor de 18 años, **When** se muestra la ficha, **Then** *Enroll in
   surveillance* aparece deshabilitado con el aviso "Only adults (18 or older) can be enrolled".
3. **Given** un paciente sin RUT, **When** el clínico abre el diálogo de inscripción, **Then** el
   diálogo pide el RUT con validación del dígito verificador, y al inscribir el RUT queda guardado en
   el paciente junto con la inscripción.
4. **Given** el diálogo, **When** el clínico elige una faena, **Then** ve su altitud y su empresa
   mandante; si la altitud es de 5.500 m o más, ve el aviso "Verify SEREMI authorization (MINSAL
   responsibility)" y la marca *Extreme altitude*, y puede inscribir igual.
5. **Given** el diálogo completo (empleador, faena, turno, tipo de exposición y fecha de inicio),
   **When** el clínico pulsa *Enroll*, **Then** la inscripción (y el RUT, si se ingresó) se guarda en
   una sola operación todo o nada, se muestra "Enrolled in surveillance" y el encabezado y la sección
   se actualizan sin recargar.
6. **Given** que el guardado falla o que el paciente cambió desde que se cargó, **When** el clínico
   inscribe, **Then** no se guarda nada, se informa el error (o el conflicto, con *Reload*) y el
   diálogo conserva lo ingresado.

---

### User Story 2 - Ver en la lista de pacientes quién está inscrito y dónde (Priority: P2)

Como clínico, quiero ver en la lista de pacientes la faena y la altitud de cada trabajador inscrito,
o "Not enrolled", para saber de un vistazo quiénes están en vigilancia.

**Why this priority**: es el criterio de aceptación de la Fase 5 en el plan y reemplaza el "Not
enrolled" fijo del Hito A.

**Independent Test**: tras inscribir al paciente de US1, la lista muestra en la columna
*Surveillance* "Cerro Alto · 4,200 m"; los demás siguen "Not enrolled".

**Acceptance Scenarios**:

1. **Given** la lista de pacientes, **When** se carga una página, **Then** la columna *Surveillance*
   de cada fila muestra la faena y la altitud de su asignación vigente o "Not enrolled".
2. **Given** que el estado de inscripción tarda en cargar, **When** se muestra la lista, **Then** las
   filas aparecen de inmediato con su estado de carga en la columna, sin esperar a la inscripción
   (constitución VII).
3. **Given** una faena de 5.500 m o más, **When** se muestra en la columna, **Then** lleva la marca
   *Extreme altitude*.
4. **Given** que la consulta del estado falla, **When** se muestra la lista, **Then** la columna dice
   "Unavailable" con la opción de reintentar, sin afectar al resto de la lista.

---

### User Story 3 - Cambiar de faena y terminar la exposición (Priority: P3)

Como clínico, quiero registrar que el trabajador cambió de faena o que dejó de estar expuesto, para
que el historial muestre dónde estuvo y en qué periodo.

**Why this priority**: mantiene el dato vigente correcto en el tiempo; depende de US1.

**Independent Test**: en el paciente inscrito de US1, *Change worksite* → faena "Pampa Norte
(3.100 m)", turno 4x3, desde el 1 de enero → la sección muestra Pampa Norte como vigente y Cerro Alto
en el historial con su periodo cerrado; luego *End exposure* al 31 de marzo → el paciente vuelve a
"Not enrolled" y el historial conserva ambas asignaciones.

**Acceptance Scenarios**:

1. **Given** un paciente inscrito, **When** el clínico elige *Change worksite* con nueva faena,
   turno, tipo de exposición y fecha, **Then** en una sola operación se cierra la asignación vigente
   en esa fecha y se crea la nueva desde esa fecha; el historial muestra ambas.
2. **Given** un paciente inscrito, **When** el clínico elige *End exposure* con una fecha y confirma,
   **Then** se cierra la asignación vigente en esa fecha, el paciente vuelve a "Not enrolled" y el
   historial la conserva.
3. **Given** una fecha de cambio o de término anterior al inicio de la asignación vigente, o futura,
   **When** el clínico confirma, **Then** el campo indica el error y no se guarda nada.
4. **Given** un paciente que no está inscrito, **When** se muestra la sección, **Then** se ofrece
   *Enroll in surveillance* (no *Change worksite* ni *End exposure*) y se muestra el historial si
   existe.

---

### User Story 4 - Consultar las faenas y sus trabajadores inscritos (Priority: P4)

Como clínico, quiero ver la lista de faenas con su altitud, empresa mandante y cantidad de
trabajadores inscritos, y abrir una faena para ver quiénes están inscritos en ella.

**Why this priority**: da contexto operativo (cuánta gente expuesta hay en cada faena), pero no es
necesario para inscribir.

**Independent Test**: abrir *Worksites* en el menú → aparecen las faenas cargadas por el seed con su
altitud y mandante, la de 5.500 m o más marcada; abrir "Cerro Alto" → aparece el paciente de US1 con
enlace a su ficha.

**Acceptance Scenarios**:

1. **Given** las faenas cargadas, **When** el clínico abre *Worksites*, **Then** ve cada faena con
   nombre, altitud, empresa mandante, número de trabajadores con asignación vigente y la marca
   *Extreme altitude · Verify SEREMI authorization* cuando corresponde.
2. **Given** una faena, **When** el clínico la abre, **Then** ve sus datos (altitud, mandante,
   ubicación si existe) y la lista de trabajadores con asignación vigente (nombre, RUT, empleador,
   turno, desde), cada uno con enlace a su ficha.
3. **Given** que no hay faenas cargadas, **When** se abre *Worksites*, **Then** se explica que deben
   cargarse con el seed del proyecto.
4. **Given** el seed, **When** se corre dos veces, **Then** no crea faenas ni empresas duplicadas.

---

### Edge Cases

- **Sin fecha de nacimiento**: no se puede calcular la edad; *Enroll* aparece deshabilitado con
  "Add the birth date to enroll" y un enlace a *Edit*.
- **Cumple 18 años después**: la edad se calcula a la fecha de inicio de la inscripción; una fecha
  de inicio en la que el paciente aún no tenía 18 años se rechaza.
- **RUT de otro paciente**: si el RUT ingresado en el diálogo ya pertenece a otro paciente, no se
  inscribe y se avisa "This RUT belongs to another patient" con enlace a esa ficha.
- **Paciente archivado**: no se ofrecen *Enroll*, *Change worksite* ni *End exposure*; la sección se
  ve de solo lectura.
- **Más de una asignación abierta** (datos inconsistentes): se toma como vigente la de inicio más
  reciente; las demás se muestran en el historial con la nota "Open period".
- **Faena sin altitud o referencia rota**: la asignación se muestra con el nombre guardado y
  "Altitude unknown"; no se marca como extrema.
- **Fecha de inicio futura**: se rechaza; se permiten fechas pasadas (inscripción tardía).
- **Cambio de faena a la misma faena**: se permite (p. ej., cambio de turno o de empleador) y queda
  como una asignación nueva en el historial.
- **Eliminar un paciente** (spec 002): sus asignaciones se eliminan con el resto de sus recursos.
- **Seed sobre un servidor con faenas de otros**: el seed solo crea las suyas (etiqueta del proyecto)
  y no modifica recursos ajenos.

## Requirements *(mandatory)*

### Functional Requirements

**Seed de empresas y faenas**

- **FR-001**: El proyecto DEBE incluir un seed que cargue empresas mandantes y contratistas y faenas
  ficticias con altitud en metros, cada faena vinculada a su empresa mandante, con al menos 4 faenas
  entre 3.000 y 5.600 m y al menos una de 5.500 m o más.
- **FR-002**: El seed DEBE ser idempotente (sin duplicados al repetirse), etiquetar todo lo que crea
  con la etiqueta de seed del proyecto (D20) y no modificar recursos ajenos.

**Inscripción (US1)**

- **FR-003**: La ficha de un paciente activo DEBE ofrecer *Enroll in surveillance* cuando el paciente
  no tiene una asignación vigente. DEBE estar deshabilitado, con el motivo, si el paciente es menor
  de 18 años o no tiene fecha de nacimiento.
- **FR-004**: El diálogo de inscripción DEBE pedir: empleador (obligatorio; lista de empresas del
  seed), faena (obligatoria; lista de faenas con altitud y mandante), turno (obligatorio: 7x7, 4x3,
  14x14, 10x10, 5x2, Other), tipo de exposición (obligatorio: *Chronic intermittent* o *Sporadic*),
  cargo u ocupación (opcional, hasta 100 caracteres) y fecha de inicio (obligatoria, por defecto hoy,
  no futura, con el paciente de 18 años o más en esa fecha).
- **FR-005**: Si el paciente no tiene RUT, el diálogo DEBE pedirlo con validación del dígito
  verificador y guardarlo en el paciente en la misma operación que la inscripción, sin perder
  ninguno de sus otros datos y fallando si el paciente cambió desde que se cargó. Un RUT que ya
  pertenece a otro paciente DEBE bloquear la inscripción.
- **FR-006**: Si la faena tiene 5.500 m o más, el diálogo DEBE mostrar el aviso "Verify SEREMI
  authorization (MINSAL responsibility)" y la exposición DEBE quedar marcada como extrema (derivada
  de la altitud, D18). El aviso no bloquea.
- **FR-007**: Inscribir DEBE crear una asignación laboral con empleador, faena, altitud de la faena,
  turno, tipo de exposición, cargo y periodo (inicio, sin fin), y DEBE guardarse en una sola
  operación todo o nada junto con el RUT cuando corresponda.
- **FR-008**: Tras inscribir, el encabezado, la sección *Occupational exposure* y la columna de la
  lista DEBEN actualizarse con la respuesta del servidor, sin volver a buscar (constitución VII), y
  mostrar "Enrolled in surveillance".

**Estado en la ficha y en la lista (US1, US2)**

- **FR-009**: El encabezado del paciente DEBE mostrar "Enrolled · <faena> · <altitud> m" (con la
  marca *Extreme altitude* si corresponde) en lugar de "Not enrolled" cuando hay una asignación
  vigente.
- **FR-010**: *Overview* DEBE incluir una sección *Occupational exposure* con la asignación vigente
  (empleador, faena, altitud, mandante, turno, tipo de exposición, cargo y desde), el historial de
  asignaciones (faena, altitud y periodo, de la más reciente a la más antigua) y las acciones
  permitidas. Con estados propios de carga, vacío y error con *Retry*.
- **FR-011**: La columna *Surveillance* de la lista de pacientes DEBE mostrar la faena y la altitud
  de la asignación vigente de cada fila, o "Not enrolled", cargándose por su cuenta sin retrasar las
  filas, con "Unavailable" y reintento si falla.

**Cambio y término (US3)**

- **FR-012**: *Change worksite* DEBE pedir faena, empleador, turno, tipo de exposición, cargo y fecha
  del cambio (obligatoria, no futura, no anterior al inicio de la asignación vigente), y DEBE cerrar
  la asignación vigente en esa fecha y crear la nueva desde esa fecha en una sola operación todo o
  nada.
- **FR-013**: *End exposure* DEBE pedir la fecha de término (obligatoria, no futura, no anterior al
  inicio) y una confirmación, y DEBE cerrar la asignación vigente en esa fecha sin crear otra.
- **FR-014**: Cerrar una asignación DEBE modificar el registro original conservando todos sus demás
  elementos y fallar sin cambios si fue modificado desde que se cargó (constitución II).

**Faenas (US4)**

- **FR-015**: El menú principal DEBE incluir *Worksites*. La lista DEBE mostrar cada faena con
  nombre, altitud, empresa mandante, número de trabajadores con asignación vigente y la marca de
  altitud extrema con el aviso SEREMI cuando corresponda.
- **FR-016**: El detalle de una faena DEBE mostrar sus datos y los trabajadores con asignación
  vigente en ella (nombre, RUT, empleador, turno, desde), con enlace a cada ficha. Las pantallas de
  faenas son de solo lectura.

**Codificación y calidad**

- **FR-017**: La asignación laboral DEBE seguir el modelado de `docs/fhir-modeling-decisions.md` §B
  (patrón ODH *Past or Present Job*, sin declarar conformidad), con la faena referenciada en `focus`
  para poder buscar las asignaciones por faena (además de la extensión local), con códigos validados en el catálogo
  (`validate-codes`) y CodeSystems/extensiones locales con URL canónica documentados en
  `docs/fhir-profiles.md` (constitución II).
- **FR-018**: La construcción de la asignación, el cierre de periodos, la elección de la asignación
  vigente, la edad mínima a una fecha y la regla de altitud extrema DEBEN ser funciones puras con
  tests (constitución IV).
- **FR-019**: Esta spec NO DEBE degradar el Hito A ni la Fase 4: la lista y la ficha conservan sus
  tiempos (`e2e:patients` sigue pasando).
- **FR-020**: Textos en inglés, coincidentes con las pantallas de Claude Design de esta spec;
  formularios y diálogos operables con teclado y con nombres accesibles.

### Key Entities *(include if feature involves data)*

- **Empresa**: mandante o contratista, con nombre y RUT de empresa (ficticio). Las mandantes
  administran faenas.
- **Faena**: lugar de trabajo con nombre, altitud en metros, empresa mandante y, opcionalmente,
  coordenadas. Es extrema si la altitud es de 5.500 m o más.
- **Asignación laboral** (inscripción): vínculo de un paciente con una faena y un empleador durante
  un periodo, con turno, tipo de exposición, cargo y la altitud de la faena. Vigente si el periodo no
  tiene fin. El historial es el conjunto de asignaciones del paciente.
- **Estado de vigilancia** (derivado, no se guarda): *Enrolled* (con faena y altitud) o *Not
  enrolled*, según haya una asignación vigente.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Inscribir un paciente de ejemplo adulto lo muestra con su faena y altitud en la lista
  de pacientes y en el encabezado de la ficha (criterio del plan).
- **SC-002**: En el 100 % de los intentos, un paciente menor de 18 años (o sin fecha de nacimiento)
  no puede inscribirse (criterio del plan).
- **SC-003**: Un clínico completa una inscripción en menos de 1 minuto.
- **SC-004**: Tras un cambio de faena, el historial muestra las dos asignaciones con periodos
  contiguos (el fin de la anterior es el inicio de la nueva) y solo una vigente.
- **SC-005**: La lista de pacientes muestra sus filas en el mismo tiempo que antes de esta spec; la
  columna *Surveillance* completa su contenido por separado.
- **SC-006**: *Worksites* muestra todas las faenas del seed con su altitud y su número de inscritos,
  y la faena de 5.500 m o más aparece marcada.
- **SC-007**: Correr el seed dos veces deja el mismo número de empresas y faenas.

## Assumptions

- **Sin pestaña Surveillance**: la exposición se ve en el encabezado y en *Overview*; la pestaña
  *Surveillance* (semáforo, tendencias) llega con la Fase 6 (decisión del responsable, 2026-12-01).
- **Faenas de solo lectura**: empresas y faenas se cargan con el seed; la app no las crea ni edita
  (decisión del responsable). Editar la altitud de una faena no está en alcance, por lo que la
  altitud copiada en la asignación no necesita sincronizarse en esta spec.
- **Tipo de exposición**: el clínico elige crónica intermitente o esporádica; "extrema" no se elige,
  se deriva de la altitud (D18, `fhir-modeling-decisions.md` §B).
- **Empleador**: lista única de empresas del seed (mandantes y contratistas); si el trabajador es de
  la mandante, se elige la mandante.
- **Sin auditoría**: inscribir, cambiar de faena o terminar la exposición no son acciones de
  archivar, restaurar, anular o eliminar (constitución VI); el historial queda en las propias
  asignaciones.
- **Datos ficticios**: nombres de empresas y faenas inventados, con RUT de empresa ficticio; el
  sistema de identificador de RUT de empresa no está verificado (riesgo de §B).
- **Rendimiento**: el número de inscritos por faena y la columna de la lista requieren consultas
  extra; el plan define cómo acotarlas (patrón D23). La búsqueda por faena usa `focus` (aclaración
  2026-12-01).
- **Diseño**: las pantallas (diálogo de inscripción, cambio de faena, término, sección *Occupational
  exposure*, badge, columna, *Worksites* y su detalle) se diseñan en Claude Design antes de
  `/speckit-plan`. Los textos de esta spec son provisionales hasta entonces.
- **Dependencias**: proxy, cliente y transacciones (specs 001–002, 005), validación de RUT (spec
  002), ficha con secciones (spec 003) y `searchByOffset` (D23).
