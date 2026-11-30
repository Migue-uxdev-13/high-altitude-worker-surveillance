# Feature Specification: Gestión de pacientes

**Feature Branch**: `002-patient-management`

**Created**: 2026-11-30

**Status**: Draft

**Hito / Fase**: Hito A · Fase 1 de [`docs/PLAN.md`](../../docs/PLAN.md) (semana 1 del challenge)

**Input**: User description: "Gestión de pacientes para el clínico: lista paginada con archivados ocultos, búsqueda por nombre tolerante a un servidor lento, crear y editar con validación (sin perder datos ajenos y con control de concurrencia), página mínima del paciente, archivar/restaurar y eliminar definitivamente con requisitos y auditoría. Según docs/INFORMATION-ARCHITECTURE.md §3, §5.1–5.4, §6 y docs/design/screens (DS21–DS28, DS31–DS33, DS35)."

## User Scenarios & Testing *(mandatory)*

> **Actor:** el clínico (médico o enfermera de policlínico de faena o de mutualidad). Un solo rol,
> sin login. Los textos de la interfaz están en inglés (constitución) y no asumen el género del
> paciente.

### User Story 1 - Ver y buscar pacientes (Priority: P1)

Como clínico, quiero ver la lista de pacientes del servidor y buscarlos por nombre, para encontrar
rápidamente a la persona que voy a atender.

**Why this priority**: es el primer requisito del challenge y la puerta de entrada a todo lo demás
(crear, editar, ficha). Sin lista no hay app.

**Independent Test**: abrir la app → aparece la lista con los 10 pacientes de ejemplo. Escribir
"Tremblay" → quedan los 2 pacientes con ese apellido.

**Acceptance Scenarios**:

1. **Given** el servidor con los 10 pacientes de ejemplo, **When** el clínico abre la app, **Then**
   ve una lista con nombre, RUT (o "No RUT"), género, fecha de nacimiento con edad y la columna
   *Surveillance* con "Not enrolled", más un resumen con la cantidad de pacientes activos.
2. **Given** la lista abierta, **When** escribe "Tremblay" en la búsqueda, **Then** la lista muestra
   solo los 2 pacientes con un nombre o apellido que empieza por ese término.
3. **Given** una búsqueda en curso que tarda, **When** el servidor todavía no responde, **Then** se
   muestra un indicador de progreso y los resultados anteriores siguen visibles.
4. **Given** una búsqueda sin coincidencias, **When** termina, **Then** se muestra un mensaje con el
   término buscado y la opción *New patient*.
5. **Given** un error del servidor, **When** falla la búsqueda o la carga, **Then** se muestra el
   error con la opción *Retry*, sin perder lo que ya estaba en pantalla.
6. **Given** más de 20 pacientes, **When** el clínico avanza o retrocede de página, **Then** ve los
   siguientes o anteriores 20 y el rango mostrado ("Showing 21–40").
7. **Given** pacientes archivados, **When** la lista se abre, **Then** no aparecen; **When** activa
   *Show archived*, **Then** aparecen marcados como archivados.

---

### User Story 2 - Registrar un paciente nuevo (Priority: P2)

Como clínico, quiero registrar un paciente nuevo con datos validados, para incorporarlo al
seguimiento sin errores de tipeo ni duplicados.

**Why this priority**: segundo requisito del challenge; sin alta no se pueden incorporar
trabajadores.

**Independent Test**: completar el formulario con una fecha de nacimiento futura → el formulario
no se envía y muestra el error en el campo. Corregirla y guardar → el paciente aparece en la lista
sin recargar la página.

**Acceptance Scenarios**:

1. **Given** el formulario *New patient*, **When** se intenta guardar sin nombre, apellido, género o
   fecha de nacimiento, **Then** cada campo faltante muestra su error y no se guarda nada.
2. **Given** una fecha de nacimiento futura o que implica más de 120 años, **When** se intenta
   guardar, **Then** el campo muestra el error correspondiente.
3. **Given** un RUT con dígito verificador incorrecto, **When** se intenta guardar, **Then** el campo
   RUT muestra el error. **Given** un RUT válido escrito con puntos, **Then** se guarda normalizado
   sin puntos y con guion (p. ej. `15236327-3`).
4. **Given** un teléfono o email con formato inválido, **When** se intenta guardar, **Then** el campo
   muestra el error. Ambos son opcionales.
5. **Given** datos válidos, **When** se guarda, **Then** se abre la página del nuevo paciente y el
   paciente aparece en la lista sin recargar.
6. **Given** un RUT que ya existe en el servidor, **When** se guarda, **Then** no se crea un
   duplicado y se ofrece abrir el registro existente.
7. **Given** el campo género, **When** se elige, **Then** solo se puede elegir *Male* o *Female*.

---

### User Story 3 - Corregir los datos de un paciente (Priority: P3)

Como clínico, quiero editar los datos de un paciente, para corregir errores sin perder información
que vino de otros sistemas ni pisar cambios de otra persona.

**Why this priority**: tercer requisito del challenge. Depende de que exista el paciente (US1/US2).

**Independent Test**: editar el teléfono de un paciente de ejemplo → se guarda; volver a leerlo
desde el servidor muestra el cambio y conserva intactos sus identificadores y datos originales.

**Acceptance Scenarios**:

1. **Given** un paciente, **When** el clínico abre *Edit*, **Then** ve el mismo formulario de alta
   precargado y una sección *Record* con el identificador del registro, de solo lectura.
2. **Given** un paciente de ejemplo con datos que la app no muestra, **When** se guarda un cambio,
   **Then** esos datos (identificadores, extensiones y otros campos) se conservan sin cambios.
3. **Given** que otra persona modificó el paciente después de abrir el formulario, **When** se
   guarda, **Then** no se sobrescribe; se avisa "Someone else changed this patient" y se ofrece
   *Reload latest version*.
4. **Given** un paciente con género *other* o *unknown* (creado por otro sistema), **When** se
   abre *Edit*, **Then** se avisa que debe elegirse *Male* o *Female* para poder guardar.
5. **Given** un paciente archivado, **When** se intenta editar, **Then** la edición no está
   disponible hasta restaurarlo.

---

### User Story 4 - Página del paciente, archivar y restaurar (Priority: P4)

Como clínico, quiero abrir la página de un paciente y archivarlo cuando ya no corresponde
seguirlo, pudiendo restaurarlo después, para mantener la lista limpia sin perder información.

**Why this priority**: mejora la gestión más allá del mínimo del challenge (D21). La página del
paciente es además la base que la spec 003 completará con la ficha clínica.

**Independent Test**: archivar un paciente → desaparece de la lista; con *Show archived* aparece,
su página está en solo lectura con fecha y motivo; *Restore patient* lo devuelve a la lista.

**Acceptance Scenarios**:

1. **Given** la lista, **When** el clínico abre un paciente, **Then** ve su página con encabezado
   (nombre, género, edad y fecha de nacimiento, RUT, estado) y las acciones *Edit*, *Archive
   patient* y *Delete permanently* (esta última deshabilitada con la explicación "Archive the
   patient first.").
2. **Given** un paciente activo, **When** lo archiva (con motivo opcional) desde su página o desde
   el menú de la fila, **Then** queda archivado, desaparece de la lista por defecto y se registra
   la acción en la auditoría.
3. **Given** un paciente archivado, **When** se abre su página, **Then** se ve en solo lectura con
   el aviso "This patient is archived", la fecha, la hora y el motivo, y las acciones *Restore
   patient* y *Delete permanently*.
4. **Given** un paciente archivado, **When** se restaura, **Then** vuelve a la lista activa y se
   registra la acción en la auditoría.

---

### User Story 5 - Eliminar definitivamente un paciente (Priority: P5)

Como clínico, quiero eliminar definitivamente un paciente creado por error o duplicado, con
salvaguardas que eviten borrados accidentales, para que no quede información que no debería
existir.

**Why this priority**: acción destructiva y poco frecuente; va al final y exige las salvaguardas
de la constitución (principio VI, D21).

**Independent Test**: con un paciente de prueba archivado que tiene registros clínicos asociados,
eliminarlo escribiendo su nombre exacto y un motivo → el paciente y sus registros ya no existen y
queda un registro de auditoría sin nombre ni datos clínicos.

**Acceptance Scenarios**:

1. **Given** un paciente activo, **When** se busca la acción *Delete permanently*, **Then** está
   deshabilitada con la explicación "Archive the patient first.".
2. **Given** un paciente archivado, **When** se abre el diálogo de eliminación, **Then** se informa
   "This cannot be undone", qué se borra (el paciente y todos sus registros asociados) y qué queda
   (un registro de auditoría sin datos clínicos ni nombre), y que el servidor conserva versiones
   históricas.
3. **Given** el diálogo, **When** el nombre escrito no coincide exactamente o falta el motivo
   (*Duplicate record*, *Created in error*, *Data subject request* u *Other* con detalle), **Then**
   el botón de confirmación está deshabilitado.
4. **Given** nombre y motivo correctos, **When** se confirma, **Then** se eliminan el paciente y
   todos sus registros clínicos asociados, se registra la auditoría y se vuelve a la lista con un
   aviso de éxito.
5. **Given** un fallo durante la eliminación, **When** ocurre, **Then** no queda nada borrado a
   medias (o todo o nada) y se informa el error.

---

### Edge Cases

- **Paciente sin nombre** (registro externo): se muestra como "Unnamed patient" y se puede abrir y
  editar; al editar, el nombre pasa a ser obligatorio.
- **Varios nombres o apellidos**: se muestra el nombre oficial (o el primero disponible); al editar
  se conservan los demás nombres que la app no maneja.
- **Género other/unknown** en la lista: se muestra como "Other" o "Unknown" (D6).
- **Búsqueda con espacios o mayúsculas**: se ignoran espacios al inicio y final; la búsqueda no
  distingue mayúsculas. Una búsqueda vacía vuelve a la lista completa.
- **Escritura rápida en la búsqueda**: solo cuenta el último término; una respuesta vieja no
  reemplaza a una más nueva.
- **Paciente eliminado o inexistente** al abrir su página por enlace: mensaje "Patient not found" con
  vuelta a la lista.
- **Doble clic en Guardar**: se guarda una sola vez.
- **Servidor lento al guardar**: el botón queda en estado "Saving…" y el formulario conserva los
  datos si falla.
- **Paciente archivado que aparece en una búsqueda** con *Show archived* apagado: no aparece.
- **Eliminación de un paciente sin registros asociados**: se elimina igual, con la misma auditoría.
- **Paciente con muchos registros asociados** (cientos): la eliminación sigue siendo de todo o nada
  y muestra progreso mientras localiza los registros. **Con 1.000 o más registros asociados**, la
  app no elimina nada e informa "Too many linked records to delete safely" (límite del servidor
  para listar los registros de un paciente en una sola consulta).
- **Fecha de nacimiento ambigua** (p. ej. "03/04/1988"): el formato pedido es día, mes y año con el
  mes escrito o el formato del selector, para evitar confusiones entre día y mes.

## Requirements *(mandatory)*

### Functional Requirements

**Lista y búsqueda**

- **FR-001**: La app DEBE mostrar los pacientes del servidor con: nombre (enlace a su página), RUT o
  "No RUT", género, fecha de nacimiento con edad, columna *Surveillance* ("Not enrolled" en el
  Hito A) y un menú de acciones por fila.
- **FR-002**: La lista DEBE paginarse de a 20 pacientes, con *Previous* / *Next* y el rango
  mostrado.
- **FR-003**: Los pacientes archivados DEBEN ocultarse por defecto; el control *Show archived* DEBE
  incluirlos, marcados como archivados.
- **FR-004**: La app DEBE permitir buscar por nombre (coincidencia con el inicio de cualquier
  nombre o apellido, sin distinguir mayúsculas; el servidor no admite búsqueda por contenido), esperando a que el clínico deje de escribir antes de consultar y descartando
  respuestas de búsquedas anteriores.
- **FR-005**: Mientras una consulta está en curso, la app DEBE mostrar un indicador de progreso sin
  ocultar los resultados ya mostrados (constitución VII).
- **FR-006**: La app DEBE mostrar estados distintos para: sin resultados (con el término y *New
  patient*), error (con su mensaje y *Retry*) y lista vacía.
- **FR-007**: El encabezado de la lista DEBE mostrar un resumen con la cantidad de pacientes
  activos y el botón *New patient*. La navegación global DEBE mostrar *Patients* y *About* (About se
  implementa en una spec posterior).

**Alta y edición**

- **FR-008**: El formulario de paciente DEBE pedir: nombre(s) y apellido(s) (obligatorios, no solo
  espacios), género (obligatorio, solo *Male* / *Female*), fecha de nacimiento (obligatoria, no
  futura, edad ≤ 120 años), RUT (opcional), teléfono (opcional) y email (opcional).
- **FR-009**: Cada campo inválido DEBE mostrar su propio mensaje de error junto al campo, y el
  formulario NO DEBE enviarse mientras haya errores.
- **FR-010**: El RUT DEBE validarse con su dígito verificador y guardarse normalizado (sin puntos,
  con guion, dígito verificador en mayúscula), como identificador oficial chileno inspirado en CL
  Core.
- **FR-011**: Al crear, si ya existe un paciente con el mismo RUT, la app NO DEBE crear un duplicado
  y DEBE ofrecer abrir el registro existente.
- **FR-012**: Tras crear o editar, el paciente DEBE reflejarse en la lista y en su página sin
  recargar la app.
- **FR-013**: La edición DEBE aplicar los cambios sobre el registro original, conservando todo dato
  que la app no maneja (identificadores, extensiones, nombres adicionales y demás campos)
  (constitución II).
- **FR-014**: La edición DEBE detectar si otra persona modificó el paciente desde que se abrió el
  formulario; en ese caso NO DEBE sobrescribir y DEBE ofrecer recargar la última versión.
- **FR-015**: Si el género guardado es *other* o *unknown*, el formulario de edición DEBE avisarlo
  y exigir elegir *Male* o *Female* antes de guardar.
- **FR-016**: El formulario de edición DEBE mostrar el identificador del registro en solo lectura
  y una nota de que se conservan los datos que la app no maneja.
- **FR-017**: Los botones de guardar DEBEN impedir envíos dobles y mostrar el estado de guardado; si
  el guardado falla, el formulario DEBE conservar los datos ingresados y mostrar el error.

**Página del paciente, archivo y restauración**

- **FR-018**: La app DEBE ofrecer una página por paciente con encabezado demográfico (nombre,
  género, edad, fecha de nacimiento, RUT, estado) y las acciones *Edit*, *Archive patient*,
  *Restore patient* y *Delete permanently* según su estado. La spec 003 agregará la ficha clínica.
- **FR-019**: Archivar DEBE ser reversible, aceptar un motivo opcional y guardar la fecha, la hora y
  el motivo para mostrarlos después.
- **FR-020**: Un paciente archivado DEBE mostrarse en solo lectura, con el aviso de archivo y las
  acciones *Restore patient* y *Delete permanently*; *Edit* NO DEBE estar disponible.
- **FR-021**: Restaurar DEBE devolver al paciente a la lista activa.

**Eliminación definitiva**

- **FR-022**: *Delete permanently* DEBE estar disponible solo para pacientes archivados.
- **FR-023**: El diálogo de eliminación DEBE exigir escribir el nombre completo exacto del paciente
  y elegir un motivo obligatorio (*Duplicate record*, *Created in error*, *Data subject request*,
  *Other* con detalle obligatorio); sin ambos, la confirmación DEBE estar deshabilitada.
- **FR-024**: La eliminación DEBE borrar el paciente y todos sus registros clínicos asociados de
  forma atómica (todo o nada). Como el servidor no protege referencias, ignora el borrado en
  cascada y no permite listar todos los registros de un paciente, la app DEBE localizar por su
  cuenta los registros asociados de cada tipo clínico conocido.
- **FR-025**: El diálogo DEBE informar qué se borra, qué queda y que el servidor conserva versiones
  históricas (no permite purgarlas).
- **FR-026**: Tras eliminar, la app DEBE volver a la lista con un aviso de éxito y el paciente NO
  DEBE aparecer en ninguna vista.

**Auditoría**

- **FR-027**: Cada archivo, restauración y eliminación DEBE dejar un registro de auditoría con la
  acción, la fecha, el identificador del paciente y el motivo, sin datos clínicos ni nombre
  (constitución VI).
- **FR-028**: El registro de auditoría de una eliminación DEBE persistir después de eliminar al
  paciente.
- **FR-029**: Todo registro creado por la app DEBE llevar la etiqueta del proyecto (constitución
  VI).

### Key Entities *(include if feature involves data)*

- **Paciente**: persona en seguimiento. Atributos que maneja la app: nombre(s), apellido(s), género
  administrativo, fecha de nacimiento, RUT, teléfono, email, estado activo/archivado, fecha y motivo
  de archivo. Puede traer otros datos de sistemas externos que DEBEN conservarse.
- **RUT**: identificador oficial chileno (número + dígito verificador), normalizado y único por
  paciente para esta app.
- **Registro clínico asociado**: cualquier registro que referencia al paciente (observaciones,
  condiciones, medicamentos, encuentros, informes, procedimientos, vacunas, etc.). Solo importa en
  esta spec para la eliminación definitiva.
- **Registro de auditoría**: acción (archivar, restaurar, eliminar), fecha y hora, identificador del
  paciente, motivo. Sin nombre ni datos clínicos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con los datos de ejemplo, el clínico ve los 10 pacientes y encuentra a uno por su
  apellido escribiendo como máximo su apellido completo (p. ej. "Tremblay" → 2 resultados).
- **SC-002**: El 100 % de los casos inválidos definidos (campos obligatorios vacíos, fecha futura,
  edad > 120, RUT con dígito incorrecto, email y teléfono mal formados, género fuera de Male/Female)
  son rechazados antes de enviar, con el mensaje en el campo correspondiente.
- **SC-003**: Un paciente creado o editado se ve actualizado en la lista y en su página en menos de
  2 segundos desde que el servidor confirma, sin recargar la app.
- **SC-004**: Editar un paciente de ejemplo conserva el 100 % de sus identificadores y datos no
  manejados por la app (verificado comparando el registro antes y después).
- **SC-005**: 0 sobrescrituras silenciosas: toda edición concurrente detectada termina en el aviso
  de conflicto.
- **SC-006**: 0 eliminaciones posibles sobre pacientes activos o sin nombre exacto y motivo; tras
  una eliminación, 0 registros del paciente quedan accesibles y existe 1 registro de auditoría sin
  nombre ni datos clínicos.
- **SC-007**: Ninguna espera del servidor deja la pantalla en blanco: el clínico siempre ve un
  indicador de progreso o los datos anteriores.
- **SC-008**: Un clínico nuevo completa el alta de un paciente válido en menos de 2 minutos en su
  primer intento.

## Assumptions

- El servidor es el del challenge, con los 10 pacientes Synthea cargados; el acceso pasa por el
  proxy de la spec 001 y su cliente de datos, con errores tipados y control de versión.
- El servidor no protege referencias, ignora el borrado en cascada y bloquea listar todos los
  registros de un paciente y purgar historial (`docs/spikes/001-delete-and-latency.md`). Si una
  transacción de eliminaciones explícitas no funcionara con el token del challenge, se definirá una
  alternativa en el plan, manteniendo el requisito de todo o nada.
- Las búsquedas de pacientes responden en torno a 0,1 s, pero el servidor puede tardar más
  ocasionalmente; los estados de espera se diseñan igual (constitución VII).
- Archivar = marcar al paciente como inactivo; los datos de archivo (fecha, motivo) quedan junto
  al paciente para mostrarlos.
- Se permite archivar y eliminar también pacientes de ejemplo (se pueden recargar desde Medblocks).
- La eliminación definitiva admite hasta 999 registros asociados por paciente; por encima, se
  rechaza sin borrar nada (los pacientes de ejemplo tienen del orden de cientos). Localizar los
  registros de un paciente de ejemplo (~500) toma de 2 a 3 minutos en este servidor; la app muestra
  el progreso (research R5).
- Para que el enlace *About* no quede roto, esta spec incluye una página *About* mínima (propósito
  y avisos); su contenido completo (DS34) llega en una spec posterior.
- El formato de fecha de nacimiento es día-mes-año con el mes escrito (DS27), para evitar
  ambigüedades.
- El diseño visual sigue `docs/DESIGN-SYSTEM.md` y las pantallas de `docs/design/screens/`.
- Fuera de alcance: ficha clínica (spec 003), inscripción en vigilancia y *Worksites* (Hito B),
  página *About* (spec posterior), autenticación de usuarios, borrado individual de registros
  clínicos (Hito B, como `entered-in-error`).
