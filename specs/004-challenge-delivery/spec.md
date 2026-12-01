# Feature Specification: Entrega del challenge

**Feature Branch**: `004-challenge-delivery`

**Created**: 2026-12-01

**Status**: Draft

**Hito / Fase**: Hito A · Fase 3 de [`docs/PLAN.md`](../../docs/PLAN.md) (entrega del challenge). Es la
última spec del Hito A: después de ella puede empezar el Hito B (constitución I).

**Input**: User description: "Entrega del challenge: (1) README.md en inglés para terceros
(excepción explícita a la regla de idioma de la constitución, decidida por el responsable el
2026-12-01): qué hace la app, URL de producción, cómo correrla en local, scripts, arquitectura
(proxy que guarda el token, cliente FHIR, búsqueda por posición D23, peticiones duplicadas),
decisiones clave con enlace a docs/PLAN.md, modelo FHIR, limitaciones del servidor, datos sintéticos
y capturas. (2) Página About completa según About.dc.html y DS34/DS37. (3) Prueba manual completa en
producción contra los 10 pacientes de ejemplo y revisión de los estados transversales de IA §3,
registrada en la spec. (4) Tag v0.1.0-challenge tras el merge. Aceptación del PLAN: la URL de
producción cumple todos los puntos del challenge y el README permite a un tercero correr la app en
local."

## User Scenarios & Testing *(mandatory)*

> **Actores:**
> - **Evaluador del challenge**: abre la URL de producción y el repositorio; lee en inglés.
> - **Desarrollador externo**: clona el repositorio y quiere correr la app en su equipo.
> - **Clínico**: usuario de la app (médico o enfermera); lee la página About.
> - **Responsable del proyecto**: publica la versión de entrega.

### User Story 1 - Verificar que producción cumple el challenge (Priority: P1)

Como evaluador del challenge, quiero abrir la URL de producción y comprobar cada requisito de las
semanas 1 y 2 con los pacientes de ejemplo, para confirmar que la app cumple lo pedido.

**Why this priority**: es el criterio de aceptación principal del challenge. Sin una verificación
completa y registrada, no se puede afirmar que el Hito A está entregado.

**Independent Test**: seguir la lista de verificación de la spec en producción con los 10 pacientes
de ejemplo y marcar cada requisito como cumplido, con la evidencia registrada.

**Acceptance Scenarios**:

1. **Given** la URL de producción, **When** el evaluador abre la app, **Then** ve la lista de
   pacientes, puede buscar por nombre, crear un paciente con validación y editarlo (semana 1).
2. **Given** cualquiera de los 10 pacientes de ejemplo, **When** abre su ficha, **Then** ve los
   datos demográficos, los 8 signos vitales (con valor o "Not recorded"), las condiciones activas y
   los medicamentos activos (semana 2).
3. **Given** la verificación terminada, **When** se revisa la spec, **Then** cada requisito del
   challenge y cada estado transversal (cargando, vacío, error con *Retry*, guardando, confirmación)
   tiene un resultado y su evidencia.
4. **Given** que la verificación encuentra un defecto, **When** se registra, **Then** se corrige
   dentro de esta spec si bloquea un requisito del challenge, o queda anotado como pendiente con su
   motivo si no lo bloquea.

---

### User Story 2 - Correr la app en local con el README (Priority: P2)

Como desarrollador externo, quiero un README en inglés que me explique qué hace la app y cómo
correrla en mi equipo, para evaluarla o continuarla sin ayuda del autor.

**Why this priority**: es el segundo criterio de aceptación del PLAN y lo primero que lee un
evaluador en el repositorio.

**Independent Test**: una persona que no participó del proyecto sigue solo el README, con sus propias
credenciales del servidor FHIR, y deja la app corriendo en local con la lista de pacientes visible.

**Acceptance Scenarios**:

1. **Given** el repositorio recién clonado, **When** el desarrollador sigue la sección de
   instalación del README, **Then** la app corre en local y muestra los pacientes del servidor.
2. **Given** el README, **When** el desarrollador busca cómo configurar el acceso al servidor,
   **Then** encuentra qué variables definir y dónde, sin que el README muestre ningún valor real
   de credencial ni la URL del servidor del challenge.
3. **Given** el README, **When** el lector quiere entender el diseño, **Then** encuentra qué hace la
   app, la URL de producción, la arquitectura, las decisiones clave con enlace al plan, los recursos
   FHIR usados, las limitaciones conocidas del servidor y capturas de las pantallas principales.
4. **Given** el README, **When** el lector busca un comando de desarrollo, **Then** encuentra la lista
   de scripts disponibles con una línea que explica cada uno.

---

### User Story 3 - Entender la app desde la página About (Priority: P3)

Como clínico, quiero una página About que explique el propósito de la app, sus límites y su base
normativa, para usarla con el criterio correcto.

**Why this priority**: refuerza los mensajes de seguridad clínica (apoyo a la decisión, datos
ficticios) y completa la pantalla prevista en el diseño, pero no bloquea los requisitos del
challenge.

**Independent Test**: abrir *About* desde la navegación y comparar su contenido con la pantalla
`About.dc.html`.

**Acceptance Scenarios**:

1. **Given** la navegación principal, **When** el clínico abre *About*, **Then** ve el propósito,
   *Decision support only*, *Synthetic data only*, *What this version does*, *Regulatory references*
   y *Server and performance*, con los textos de la pantalla de diseño.
2. **Given** la página About, **When** se revisa todo su contenido, **Then** no aparece la URL del
   servidor FHIR ni ninguna credencial (DS37).
3. **Given** una versión publicada, **When** el clínico mira el pie de la página, **Then** ve el
   número de versión de esa publicación, "FHIR R4 (4.0.1)" y "HAPI FHIR server via the app proxy".
4. **Given** la sección *What this version does*, **When** se compara con la app, **Then** describe
   lo que la versión realmente hace (incluida la ficha con historial de signos vitales).

---

### User Story 4 - Publicar la versión de entrega (Priority: P4)

Como responsable del proyecto, quiero marcar la versión entregada con una etiqueta en el
repositorio, para que el evaluador pueda revisar exactamente lo que se entregó.

**Why this priority**: cierra formalmente la entrega; depende de que las historias 1 a 3 estén
integradas.

**Independent Test**: después del merge, el repositorio tiene la etiqueta `v0.1.0-challenge` sobre el
commit desplegado en producción, y la versión mostrada en About coincide.

**Acceptance Scenarios**:

1. **Given** las historias 1 a 3 integradas en la rama principal, **When** se publica la entrega,
   **Then** existe la etiqueta `v0.1.0-challenge` sobre ese commit.
2. **Given** la etiqueta publicada, **When** se abre About en producción, **Then** la versión del pie
   es `0.1.0`.

---

### Edge Cases

- **Paciente de ejemplo con datos incompletos** (sin SpO₂, sin temperatura, sin medicamentos): la
  verificación lo registra como cumplido si la ficha muestra "Not recorded" o el estado vacío, no
  como defecto.
- **Pacientes creados durante pruebas** (tag del proyecto): no cuentan entre los 10 de ejemplo; la
  prueba de alta crea uno nuevo y lo archiva y elimina al final para dejar el servidor como estaba.
- **El servidor del challenge está lento o caído durante la verificación**: se registra la fecha y el
  síntoma, y la prueba se repite; no se marca como defecto de la app lo que es indisponibilidad del
  servidor.
- **Capturas con datos**: solo muestran pacientes sintéticos; nunca credenciales, URL del servidor ni
  herramientas de desarrollo con encabezados.
- **README en inglés frente a la regla de idioma**: el README es la única excepción; el resto de la
  documentación sigue en español.
- **Versión en desarrollo local**: el pie de About muestra la versión del proyecto aunque no haya
  etiqueta.

## Requirements *(mandatory)*

### Functional Requirements

**Verificación en producción**

- **FR-001**: La spec DEBE incluir una lista de verificación con cada requisito del challenge
  (semana 1: listar, crear con validación, editar y buscar por nombre; semana 2: ficha con
  demográficos, PA, FC, T°, FR, SpO₂, talla, peso, IMC, condiciones activas y medicamentos activos).
- **FR-002**: La verificación DEBE ejecutarse en la URL de producción y abrir la ficha de los 10
  pacientes de ejemplo, registrando para cada uno qué secciones tienen datos.
- **FR-003**: La verificación DEBE revisar los estados transversales de
  `docs/INFORMATION-ARCHITECTURE.md` §3 (cargando por sección, vacío, error con *Retry*, guardando y
  confirmación) en al menos una pantalla cada uno.
- **FR-004**: Los defectos que impidan cumplir un requisito del challenge DEBEN corregirse dentro de
  esta spec; los demás DEBEN quedar registrados como pendientes con su motivo.
- **FR-005**: La prueba de alta y edición DEBE dejar el servidor como estaba (el paciente creado se
  archiva y se elimina al terminar).

**README**

- **FR-006**: El README del repositorio DEBE estar en inglés y reemplazar al actual.
- **FR-007**: El README DEBE explicar qué hace la app, a quién está dirigida, y que es apoyo a la
  decisión que usa solo datos sintéticos.
- **FR-008**: El README DEBE incluir la URL de producción.
- **FR-009**: El README DEBE explicar cómo correr la app en local: requisitos, instalación, cómo
  configurar las variables de acceso al servidor (nombres y dónde ponerlas, sin valores reales) y
  cómo arrancarla.
- **FR-010**: El README DEBE listar los scripts disponibles con una descripción de una línea.
- **FR-011**: El README DEBE explicar la arquitectura: la credencial vive solo en el servidor
  intermedio, el navegador nunca la ve, y cómo la app compensa la lentitud del servidor (búsqueda
  por posición y peticiones duplicadas).
- **FR-012**: El README DEBE resumir las decisiones clave y enlazar a `docs/PLAN.md` y a los demás
  documentos de diseño.
- **FR-013**: El README DEBE listar los recursos FHIR y los sistemas de códigos usados.
- **FR-014**: El README DEBE describir las limitaciones conocidas del servidor del challenge que
  afectan a la app (latencia, operaciones no disponibles, conservación del historial).
- **FR-015**: El README DEBE incluir capturas de al menos la lista de pacientes, la ficha y un
  formulario, solo con datos sintéticos.
- **FR-016**: El README NO DEBE contener la URL del servidor FHIR del challenge, el identificador
  del tenant ni ninguna credencial.

**Página About**

- **FR-017**: La página About DEBE mostrar las secciones y textos de `About.dc.html` (DS34):
  propósito, *Decision support only*, *Synthetic data only*, *What this version does*,
  *Regulatory references* y *Server and performance*.
- **FR-018**: *What this version does* DEBE reflejar las funciones reales de la versión, incluido el
  historial de signos vitales de la ficha.
- **FR-019**: El pie DEBE decir "Version {versión} · FHIR R4 (4.0.1) · HAPI FHIR server via the app
  proxy", con la versión de la publicación (DS37).
- **FR-020**: La página About NO DEBE mostrar la URL del servidor FHIR ni credenciales (DS37,
  constitución III).

**Publicación**

- **FR-021**: La versión del proyecto DEBE ser `0.1.0` en esta entrega.
- **FR-022**: Tras el merge, el repositorio DEBE tener la etiqueta `v0.1.0-challenge` sobre el commit
  desplegado en producción.

**Documentación**

- **FR-023**: La excepción de idioma del README DEBE quedar registrada como decisión (en el plan de
  la spec y en `docs/PLAN.md`), con su fecha y motivo.
- **FR-024**: `docs/PLAN.md` (aceptación de la Fase 3) y `docs/HANDOFF.md` DEBEN actualizarse al
  cerrar la spec.

### Key Entities

- **Requisito del challenge**: una funcionalidad obligatoria de la semana 1 o 2, con su resultado
  (cumple / no cumple / pendiente) y la evidencia (paciente, pantalla, fecha).
- **Estado transversal**: un comportamiento común de las pantallas (cargando, vacío, error con
  reintento, guardando, confirmación) con su resultado y la pantalla donde se verificó.
- **Versión de entrega**: número de versión (`0.1.0`) y etiqueta del repositorio
  (`v0.1.0-challenge`), visibles en About y en el repositorio.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de los requisitos del challenge (semanas 1 y 2) queda verificado como
  cumplido en producción, con evidencia registrada.
- **SC-002**: Los 10 pacientes de ejemplo abren su ficha completa en producción, sin pantallas en
  blanco ni errores no recuperables.
- **SC-003**: Una persona que no participó del proyecto deja la app corriendo en local en menos de
  15 minutos siguiendo solo el README.
- **SC-004**: El README y la página About no contienen ninguna credencial ni la URL del servidor del
  challenge (0 coincidencias en una búsqueda de esos valores).
- **SC-005**: La versión mostrada en About en producción coincide con la etiqueta publicada.
- **SC-006**: Los 5 estados transversales de IA §3 quedan verificados en al menos una pantalla cada
  uno.

## Assumptions

- La excepción de idioma aplica solo al `README.md`; las specs, planes y `docs/` siguen en español
  (decisión del responsable del 2026-12-01).
- Los "10 pacientes de ejemplo" son los pacientes Synthea del servidor del challenge (sin el tag del
  proyecto); los creados por la app en pruebas no cuentan.
- El README describe las credenciales por nombre de variable y formato de ejemplo genérico; quien lo
  siga obtiene sus propias credenciales del challenge.
- La verificación con "un tercero" (SC-003) puede hacerla una persona del entorno del responsable; si
  no es posible antes de la entrega, se registra como pendiente sin bloquear el tag.
- Las capturas se toman en producción o en local con datos sintéticos y se guardan en el repositorio.
- La etiqueta la crea quien tenga permiso de escritura en el repositorio, tras el merge del PR.
- El contenido de *Regulatory references* y *Server and performance* se toma de la pantalla de
  diseño sin cambios de fondo.
- Dependencias: specs 001, 002 y 003 integradas y desplegadas en producción.
