# Feature Specification: Fundaciones (acceso seguro al servidor FHIR, calidad y despliegue)

**Feature Branch**: `001-foundations`

**Created**: 2026-11-30

**Status**: Draft

**Hito / Fase**: Hito A · Fase 0 de [`docs/PLAN.md`](../../docs/PLAN.md)

**Input**: User description: "001-foundations (Hito A, Fase 0 de docs/PLAN.md). Fundaciones técnicas para que la app pueda hablar de forma segura con el servidor FHIR del challenge y desplegarse: intermediario del lado del servidor que agrega la credencial; cliente de datos FHIR reutilizable; página técnica de verificación; despliegue automático (preview por PR y producción desde main); integración continua; script de validación de códigos clínicos; spike de eliminación; re-medición de tiempos de respuesta; .env.example y README mínimo."

## User Scenarios & Testing *(mandatory)*

> En esta funcionalidad los actores son el **equipo de desarrollo** (quien construye y despliega)
> y, de forma indirecta, el **clínico**, que necesitará en las siguientes specs una app que hable
> con el servidor sin exponer credenciales.

### User Story 1 - Acceso seguro al servidor FHIR (Priority: P1)

Como desarrollador, quiero que la app lea y escriba datos en el servidor FHIR del challenge a
través de un intermediario del lado del servidor, para que el navegador nunca reciba ni vea la
credencial de acceso y la dirección base del servidor no quede expuesta.

**Why this priority**: todas las pantallas del Hito A (lista, formulario y ficha de pacientes)
dependen de este acceso. Sin él no hay app; con una credencial expuesta, el repositorio y el
despliegue públicos quedarían comprometidos (Constitución, principio III).

**Independent Test**: abrir la página técnica de verificación en local y en el despliegue de
prueba: debe mostrar el total de pacientes del servidor. Inspeccionar el tráfico y los archivos
públicos de la app: la credencial y la dirección base real no deben aparecer.

**Acceptance Scenarios**:

1. **Given** la app corriendo en local con la credencial configurada solo del lado del servidor,
   **When** se abre la página de verificación, **Then** se muestra el total de pacientes del
   servidor (10 o más) y el tiempo que tardó la consulta.
2. **Given** una búsqueda con más resultados que una página, **When** se pide la página
   siguiente, **Then** el enlace de paginación apunta al intermediario de la app y no a la
   dirección real del servidor.
3. **Given** un recurso existente, **When** se actualiza enviando una versión desactualizada,
   **Then** el servidor rechaza el cambio y la app recibe un error de conflicto identificable.
4. **Given** una operación que el servidor rechaza por datos inválidos, **When** la app recibe
   la respuesta, **Then** obtiene un error tipado con el mensaje legible del servidor.
5. **Given** los archivos públicos generados para producción, **When** se buscan la credencial y
   la dirección base real, **Then** no aparece ninguna coincidencia.

---

### User Story 2 - Calidad automática y despliegue continuo (Priority: P2)

Como desarrollador, quiero que cada propuesta de cambio se verifique automáticamente (tipos,
estilo y tests) y genere un despliegue de prueba, y que la rama principal se publique en
producción, para integrar cambios con confianza y revisar cada uno en un entorno real.

**Why this priority**: la constitución exige que la rama principal permanezca desplegable y que
los controles pasen antes de integrar. Es necesario antes de empezar las specs 002 y 003, pero
no bloquea el acceso al servidor en local.

**Independent Test**: abrir una propuesta de cambio con un error de tipos intencional: los
controles deben fallar. Corregirlo: deben pasar y debe aparecer un enlace al despliegue de
prueba que muestra la página de verificación funcionando.

**Acceptance Scenarios**:

1. **Given** una propuesta de cambio abierta, **When** se suben commits, **Then** se ejecutan
   los controles de tipos, estilo y tests, y su resultado queda visible en la propuesta.
2. **Given** una propuesta de cambio, **When** termina el despliegue de prueba, **Then** existe
   una URL donde la página de verificación muestra el total de pacientes.
3. **Given** un cambio integrado en la rama principal, **When** termina el despliegue, **Then**
   la URL de producción refleja ese cambio.
4. **Given** cualquier control fallido, **When** se intenta integrar, **Then** el resultado
   fallido es visible y bloquea la integración.

---

### User Story 3 - Validación de códigos clínicos (Priority: P3)

Como desarrollador, quiero ejecutar un comando que valide todos los códigos clínicos del
proyecto (signos vitales, laboratorio, condiciones y medicamentos) contra un servidor de
terminología público, para no construir formularios ni reglas sobre códigos inexistentes o mal
escritos (Constitución, principio II).

**Why this priority**: evita retrabajo en las specs 002 a 007, pero el Hito A puede avanzar con
los códigos de signos vitales ya verificados por el agente FHIR.

**Independent Test**: ejecutar el comando: el reporte lista cada código con su sistema, su
nombre oficial y el resultado (válido, inválido o no verificable). Introducir un código
inventado: debe aparecer como inválido y el comando debe terminar con estado de error.

**Acceptance Scenarios**:

1. **Given** el catálogo de códigos del proyecto, **When** se ejecuta la validación, **Then**
   cada código aparece con su resultado y su nombre oficial, si existe.
2. **Given** un código inválido en el catálogo, **When** se ejecuta la validación, **Then** el
   reporte lo marca como inválido y el comando termina con estado de error.
3. **Given** el servidor de terminología no disponible o un sistema que no puede verificar,
   **When** se ejecuta la validación, **Then** esos códigos se marcan como "no verificable",
   distinto de "inválido".

---

### User Story 4 - Decisiones técnicas basadas en evidencia (Priority: P4)

Como equipo, queremos documentar cómo se comporta realmente el servidor del challenge al
eliminar datos y cuánto tardan sus búsquedas, para diseñar la eliminación de pacientes (spec
002) y la experiencia ante lentitud (specs 002 y 003) sobre hechos y no sobre supuestos.

**Why this priority**: informa decisiones de las specs siguientes; no entrega funcionalidad
visible.

**Independent Test**: leer el documento de resultados: responde cada pregunta del spike con
evidencia (petición, respuesta y conclusión) y contiene una tabla de tiempos medidos.

**Acceptance Scenarios**:

1. **Given** un paciente de prueba marcado con la etiqueta del proyecto y con un dato clínico
   asociado, **When** se ejecutan los experimentos de eliminación, **Then** el documento
   responde: (a) si eliminar un paciente con datos asociados falla; (b) si la eliminación en
   cascada está disponible; (c) si una transacción con eliminaciones explícitas de todos sus
   recursos funciona; (d) si la purga del historial está disponible; y (e) si las versiones
   históricas siguen accesibles después de eliminar.
2. **Given** los experimentos terminados, **When** se revisa el servidor, **Then** no queda
   ningún recurso de prueba del spike.
3. **Given** cinco tipos de consulta representativos, **When** se miden tres veces cada uno,
   **Then** el documento registra mediana y máximo, y concluye si el tiempo límite del
   intermediario es suficiente o qué valor se necesita.

---

### Edge Cases

- **Servidor más lento que el tiempo límite del intermediario:** la app recibe un error de
  "tiempo de espera agotado" identificable (no un fallo genérico) para poder ofrecer reintento.
- **Credencial ausente, inválida o expirada:** el intermediario responde con un error claro de
  configuración del servidor, sin revelar la credencial ni la dirección base.
- **Ruta o método no permitido:** el intermediario rechaza métodos fuera de la lista
  (lectura, búsqueda, creación, actualización, parche, transacción, eliminación) y NO DEBE
  reenviar peticiones a un destino distinto del servidor configurado.
- **Respuesta sin cuerpo o no JSON** (p. ej. una eliminación exitosa): se reenvía el código de
  estado sin intentar reescribir el cuerpo.
- **Cabeceras de concurrencia y ubicación** (versión, ubicación del recurso creado): se
  conservan de ida y vuelta.
- **Servidor de terminología con límite de peticiones o caído:** la validación no marca los
  códigos como inválidos; los reporta como "no verificable".
- **Spike interrumpido a mitad de camino:** el procedimiento incluye un paso de limpieza por la
  etiqueta del proyecto para no dejar datos de prueba.

## Requirements *(mandatory)*

### Functional Requirements

**Intermediario de acceso al servidor**

- **FR-001**: La app DEBE acceder al servidor FHIR exclusivamente a través de un intermediario
  que se ejecuta del lado del servidor y agrega la credencial a cada petición.
- **FR-002**: La credencial y la dirección base del servidor DEBEN configurarse solo como
  secretos del lado del servidor, nunca en el código del navegador ni en el repositorio.
- **FR-003**: El intermediario DEBE reenviar lecturas, búsquedas, creaciones, actualizaciones,
  parches, transacciones y eliminaciones, incluyendo parámetros de consulta y cuerpo.
- **FR-004**: El intermediario DEBE conservar en ambos sentidos las cabeceras de tipo de
  contenido, control de concurrencia (versión esperada), creación condicional, preferencia de
  respuesta, versión del recurso y ubicación del recurso creado.
- **FR-005**: El intermediario DEBE reemplazar en las respuestas toda dirección absoluta del
  servidor (p. ej. enlaces de paginación) por la ruta equivalente del intermediario.
- **FR-006**: El intermediario DEBE rechazar métodos no permitidos y NO DEBE permitir dirigir
  peticiones a un destino distinto del servidor configurado.
- **FR-007**: El intermediario DEBE devolver errores distinguibles para: tiempo de espera
  agotado, credencial inválida o ausente, y servidor no disponible, sin exponer secretos.
- **FR-008**: El tiempo límite del intermediario DEBE fijarse según la medición de la User
  Story 4, con un margen sobre el máximo observado.

**Cliente de datos reutilizable**

- **FR-009**: El proyecto DEBE ofrecer un cliente de datos reutilizable con operaciones de
  lectura por identificador, búsqueda con paginación (seguir la página siguiente), creación
  (incluida la condicional), actualización con versión esperada, transacción y eliminación.
- **FR-010**: El cliente DEBE convertir las respuestas de error del servidor en errores tipados
  que distingan al menos: no encontrado, conflicto de versión, datos inválidos (con el mensaje
  legible del servidor), tiempo agotado y error genérico.
- **FR-011**: El cliente DEBE tener tests automatizados que cubran cada operación y cada tipo
  de error sin depender del servidor real.

**Página técnica de verificación**

- **FR-012**: La app DEBE incluir una página técnica que muestre el total de pacientes leído a
  través del intermediario, el tiempo de la consulta y, ante error, su tipo y un botón de
  reintento. Esta página es temporal y será reemplazada por la lista de pacientes (spec 002).

**Despliegue y calidad**

- **FR-013**: Cada propuesta de cambio DEBE generar un despliegue de prueba con URL propia, y
  cada integración en la rama principal DEBE desplegarse en producción.
- **FR-014**: Los secretos DEBEN estar configurados en los entornos de prueba y producción de
  la plataforma de despliegue, solo del lado del servidor.
- **FR-015**: Cada propuesta de cambio DEBE ejecutar automáticamente los controles de tipos,
  estilo y tests, con resultado visible en la propuesta.
- **FR-016**: El proceso de construcción DEBE incluir una verificación automática que falle si
  la credencial o la dirección base real aparecen en los archivos públicos generados.

**Validación de códigos clínicos**

- **FR-017**: El proyecto DEBE mantener un catálogo único de códigos clínicos (signos vitales,
  laboratorio, condiciones y medicamentos) con su sistema, código y conjunto de equivalentes.
- **FR-018**: Un comando DEBE validar cada código del catálogo contra un servidor de
  terminología público y producir un reporte con: sistema, código, nombre oficial y resultado
  (válido / inválido / no verificable).
- **FR-019**: El comando DEBE terminar con estado de error si hay al menos un código inválido,
  y NO DEBE fallar solo por códigos no verificables.
- **FR-020**: El catálogo inicial DEBE incluir al menos los códigos de signos vitales y
  laboratorio del Hito A y los encontrados en los datos de ejemplo (p. ej. creatinina
  38483-4, glicemia 2339-0, LDL 18262-6, SpO₂ 2708-6 y 59408-5).

**Experimentos técnicos (spikes)**

- **FR-021**: Los experimentos de eliminación DEBEN usar solo recursos creados para el
  experimento, marcados con la etiqueta del proyecto, y DEBEN eliminarlos al terminar.
- **FR-022**: Los resultados de los experimentos de eliminación y de la medición de tiempos
  DEBEN documentarse en `docs/` con la evidencia de cada respuesta y la decisión resultante.

**Documentación del entorno**

- **FR-023**: El repositorio DEBE incluir un archivo de ejemplo de variables de entorno sin
  valores secretos y un README mínimo con: propósito, cómo ejecutar en local, cómo correr los
  controles, cómo validar códigos y enlace al plan.

### Key Entities *(include if feature involves data)*

- **Petición intermediada**: método, ruta relativa del recurso FHIR, parámetros, cuerpo y
  cabeceras permitidas; destino siempre igual al servidor configurado.
- **Error tipado**: tipo (no encontrado, conflicto, inválido, tiempo agotado, configuración,
  genérico), código de estado y mensaje legible derivado de la respuesta del servidor.
- **Entrada del catálogo de códigos**: concepto clínico, sistema de codificación, código
  principal, códigos equivalentes, unidad esperada.
- **Resultado de validación**: entrada del catálogo, nombre oficial, estado (válido / inválido /
  no verificable) y detalle.
- **Registro de experimento**: pregunta, petición realizada, respuesta observada y conclusión.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: La página de verificación muestra el total de pacientes del servidor en local, en
  el despliegue de prueba y en producción (3 de 3 entornos).
- **SC-002**: 0 apariciones de la credencial o de la dirección base real en los archivos
  públicos de la app y en el tráfico visible desde el navegador.
- **SC-003**: El 100 % de las propuestas de cambio muestran el resultado de los controles y un
  despliegue de prueba en menos de 10 minutos tras subir un commit.
- **SC-004**: El reporte de validación cubre el 100 % de los códigos del catálogo y no deja
  ningún código del Hito A en estado "inválido".
- **SC-005**: El documento de experimentos responde las 5 preguntas de eliminación y registra
  tiempos (mediana y máximo) de 5 tipos de consulta, con 0 recursos de prueba restantes.
- **SC-006**: Una persona nueva en el proyecto puede ejecutar la app en local siguiendo solo el
  README en menos de 15 minutos.
- **SC-007**: El 100 % de las operaciones del cliente de datos y de sus tipos de error tienen
  al menos un test automatizado.

## Assumptions

- El servidor es el del Medblocks FHIR App Challenge (R4 4.0.1), con los 10 pacientes de
  ejemplo ya cargados; su CORS abierto no se usa, porque todo pasa por el intermediario.
- La plataforma de despliegue y el repositorio son los definidos en la constitución; el
  repositorio ya está vinculado a la cuenta del responsable del proyecto, y la vinculación con
  la plataforma de despliegue la realiza el responsable (requiere su cuenta).
- El servidor de terminología público es `tx.fhir.org`; puede no soportar todos los sistemas
  (p. ej. ATC o RxNorm), en cuyo caso esos códigos quedan "no verificables" y se documentan.
- Los tiempos medidos el 2026-11-30 (búsquedas de 10 a 40 s) pueden variar; la nueva medición
  manda sobre la anterior.
- No hay autenticación de usuarios en esta fase; cualquier persona con la URL puede usar la
  app (riesgo aceptado en el plan: datos ficticios).
- La página de verificación no requiere diseño final; usa el tema base hasta que exista el
  sistema de diseño de Claude Design.
- Fuera de alcance: pantallas de pacientes (spec 002), ficha (spec 003), protección del
  despliegue con contraseña y monitoreo.
