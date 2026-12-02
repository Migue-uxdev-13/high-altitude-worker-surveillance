# Feature Specification: Seed completo de datos de prueba

**Feature Branch**: `010-full-seed`

**Created**: 2026-12-02

**Status**: Draft

**Hito / Fase**: Hito B · Fase 8 de [`docs/PLAN.md`](../../docs/PLAN.md) (datos de prueba). Cierra el
Hito B. Reúne los seeds de las specs 006 (empresas y faenas) y 008 (3 trabajadores) en un solo
comando y agrega los casos que faltan de la sección 8 del brief.

**Input**: User description: "Fase 8: seed de 6 a 10 trabajadores ficticios con RUT válidos que
cubren los casos de la sección 8 del brief (verde, policitemia progresiva, PA 145/92, IMC 36,
examen vencido, faena a 5.600 m y Lake Louise 7), idempotente y con la etiqueta del proyecto.
Decisiones del responsable: un solo `npm run seed`, con `--reset` limitado a los trabajadores del
seed (ver *Clarifications*)."

## Clarifications

### Session 2026-12-02

- Q: ¿Los trabajadores nuevos de PA e IMC deben tener varias mediciones en el tiempo o basta con una sola evaluación? → A: Tres evaluaciones cada uno, que suben hasta el valor del caso y cruzan el corte solo en la última (PA 134/84 → 138/88 → 145/92; IMC 33,5 → 34,8 → 36), para que las tendencias de la spec 009 se vean en la demo.
- Q: ¿Qué pasa con `seed:worksites` y `seed:surveillance`? → A: Como pedía el PLAN originalmente: un solo comando de terminal, `npm run seed`; los otros dos se retiran. Es una herramienta solo para desarrolladores y no aparece en la app.
- Q: ¿Se incluye `--reset` y qué borra? → A: Sí, como en el PLAN, limitado a los 7 trabajadores del seed y sus datos (las empresas, las faenas y lo creado desde la app no se tocan). Debe existir la posibilidad, pero no se usa: el responsable no quiere que se borren, así que no se ejecuta en la verificación y exige confirmación explícita.
- Q: ¿El motor debe exigir Framingham solo entre 35 y 74 años? → A: No: en trabajo en altura se exige a todo trabajador, sin importar la edad (decisión del responsable). La tabla chilena solo sugiere entre 35 y 74; fuera de ese rango el clínico escribe el valor. Camila (32 años) y Valentina (29), sin Framingham, reciben en el seed una evaluación con Framingham para seguir verdes.
- Q: ¿Qué pasa con los demás pacientes activos sin Framingham? → A: El seed agrega un Framingham (etiqueta `seed`) a todos los pacientes activos que no lo tienen, salvo 2 que quedan sin él: los menores de 18 años, que no pueden inscribirse y a los que la vigilancia no aplica (hoy, 2 pacientes de Synthea de 17 años).

## User Scenarios & Testing *(mandatory)*

> **Actor:** quien prepara una demostración o prueba la app (el responsable, un evaluador del
> challenge). No hay pantallas nuevas: es un comando que carga datos ficticios en el servidor del
> challenge, y la app los muestra con las pantallas existentes.

### User Story 1 - Cargar todos los casos con un comando (Priority: P1)

Quien prepara la demo corre `npm run seed` y el servidor queda con las empresas, las faenas y siete
trabajadores inscritos, uno por cada caso del brief, listos para abrir en la app.

**Why this priority**: es el objetivo de la fase; sin estos datos la demo del Hito B depende de
pacientes de Synthea que no cubren los casos de altura.

**Independent Test**: en un servidor con los seeds anteriores ya cargados, correr `npm run seed` y
ver en la lista de pacientes los 7 trabajadores con su faena; abrir cada uno y ver el semáforo
esperado.

**Acceptance Scenarios**:

1. **Given** un servidor sin datos del seed, **When** se corre `npm run seed`, **Then** quedan
   creadas las empresas y faenas (incluida una de 5.600 m) y los 7 trabajadores con su
   inscripción y sus evaluaciones, y el comando termina con código 0.
2. **Given** que el seed ya se corrió, **When** se vuelve a correr, **Then** no se crea nada nuevo
   (cada elemento se informa como "already existed") y termina con código 0.
3. **Given** que el servidor ya tiene los 3 trabajadores de la spec 008 y las faenas de la 006,
   **When** se corre `npm run seed`, **Then** solo se crean la faena nueva y los 4 trabajadores
   nuevos, sin duplicar lo existente.
4. **Given** un error del servidor al crear un trabajador, **When** el comando sigue con los demás,
   **Then** al final informa cuál falló y termina con código distinto de 0.
5. **Given** cualquier corrida, **When** el comando imprime su avance, **Then** muestra solo
   nombres y estados ("created" / "already existed" / error), nunca el token ni la URL base.

---

### User Story 2 - Cada caso del brief da el resultado esperado (Priority: P1)

Al abrir cada trabajador en la app, el semáforo (o la aclimatación) muestra el resultado del caso
que representa, con la razón correcta.

**Why this priority**: los casos son la evidencia de que el motor de reglas funciona con datos
reales del servidor; es la aceptación de la Fase 8.

**Independent Test**: tests del seed que pasan el resumen esperado de cada trabajador por el motor
y comparan color y regla; y `npm run fitness:report` después del seed.

**Acceptance Scenarios**:

| # | Trabajador (caso del brief) | Resultado esperado |
|---|---|---|
| 1 | Verde: 32 años, exámenes vigentes y normales (Camila Rojas, ya existe; recibe una evaluación con Framingham) | Verde |
| 2 | Policitemia: hombre con Hb 17,2 → 18,0 → 18,9 en tres controles (Rodrigo Muñoz, ya existe) | Rojo por hemoglobina |
| 3 | Lake Louise 7 en el control de 24 h (Valentina Díaz, ya existe; recibe una evaluación con Framingham) | Alerta "Descend or treat" en *Acclimatization*; el semáforo no cambia |
| 4 | PA 145/92 sin diagnóstico de HTA (nuevo; tres controles 134/84 → 138/88 → 145/92) | Amarillo por presión arterial; tendencia de PA que cruza 139/89 en el último control |
| 5 | IMC 36 (nuevo; tres controles 33,5 → 34,8 → 36) | Rojo por IMC; tendencia de IMC que cruza 35 en el último control |
| 6 | 52 años, último examen ocupacional hace 2 años y 2 meses (nuevo) | Amarillo por examen vencido |
| 7 | Faena a 5.600 m sin test de esfuerzo normal en el último año (nuevo) | Rojo por altitud extrema, con la nota SEREMI |

1. **Given** cada trabajador nuevo, **When** se abre *Surveillance*, **Then** el color y la razón
   principal son los de la tabla, y ninguna otra razón cambia el color esperado.
2. **Given** el trabajador 6, **When** se abre *Surveillance*, **Then** la tabla de exámenes
   muestra el examen ocupacional como *Expired*.
3. **Given** el trabajador 7, **When** se abre *Surveillance*, **Then** el semáforo es rojo y se ve
   la nota SEREMI de faena sobre 5.500 m.
4. **Given** los trabajadores 4 y 5, **When** se abre la tendencia de PA o de IMC en *Trends*,
   **Then** se ven tres puntos y solo el último cruza el corte (139/89 o 35).

---

### User Story 3 - Saber qué trabajador muestra cada caso (Priority: P2)

Un evaluador que abre la app sin contexto encuentra en el README la lista de trabajadores de
prueba, su caso y qué debería ver.

**Why this priority**: facilita la evaluación del challenge, pero la app funciona sin ello.

**Independent Test**: leer la sección del README y encontrar cada trabajador por su nombre en la
lista de pacientes.

**Acceptance Scenarios**:

1. **Given** el README, **When** el evaluador busca los datos de prueba, **Then** encuentra una
   tabla con nombre, faena, caso y resultado esperado de los 7 trabajadores, y el comando para
   cargarlos.

---

### User Story 4 - Poder dejar la demo limpia (Priority: P3)

Un desarrollador que encuentra la demo dañada (por ejemplo, una hemoglobina de Rodrigo anulada desde
la app) puede borrar los trabajadores del seed y volver a cargarlos. Es una posibilidad para el
futuro: el responsable no quiere que se use ahora.

**Why this priority**: es una herramienta de mantenimiento; la demo no la necesita mientras nadie la
dañe.

**Independent Test**: `npm run seed -- --reset` sin confirmar muestra la lista de lo que borraría y
no borra nada; los tests del plan de borrado comprueban que solo incluye recursos de los
trabajadores del seed con la etiqueta `seed`.

**Acceptance Scenarios**:

1. **Given** el seed cargado, **When** se corre `npm run seed -- --reset` sin `--yes`, **Then**
   muestra cuántos recursos de cada trabajador borraría y termina sin borrar nada.
2. **Given** el seed cargado, **When** se corre `npm run seed -- --reset --yes`, **Then** borra los
   7 trabajadores del seed y todos sus recursos con la etiqueta `seed` y los vuelve a crear, sin
   tocar empresas, faenas ni recursos con la etiqueta `app`.
3. **Given** un recurso de un trabajador del seed creado desde la app (etiqueta `app`, por ejemplo
   una evaluación registrada a Camila), **When** se corre el reset, **Then** ese recurso no se
   borra y el comando avisa que el paciente no pudo borrarse por tener datos de la app.

---

### Edge Cases

- **Faenas no cargadas:** el comando las crea antes que los trabajadores; si fallan, no intenta
  crear trabajadores y termina con error.
- **Trabajador ya existente con datos cambiados** (por ejemplo, evaluaciones anuladas desde la app):
  `npm run seed` no lo repara; solo crea lo que falta. Para restaurarlo existe `--reset --yes`
  (US4), que el responsable no quiere usar por ahora.
- **Pacientes que no son del seed:** el seed solo les agrega un Framingham si les falta (FR-017);
  el reset nunca los toca.
- **Trabajador sin inscripción vigente** (por ejemplo, se terminó su exposición desde la app): el
  seed vuelve a inscribirlo, como en la spec 008.
- **Fechas relativas:** las evaluaciones se fechan relativas al día de la primera corrida, así que
  los casos que dependen del tiempo (examen vencido, vigencia del verde) se mantienen durante el
  tiempo de evaluación del challenge; con el paso de los meses el verde puede pasar a amarillo.
- **RUT ya usado por otro paciente:** la creación condicional por RUT devuelve el existente; el
  seed usa RUT ficticios que no deben coincidir con pacientes reales.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Un único comando `npm run seed` MUST cargar, en orden, las empresas y faenas y luego
  los 7 trabajadores con su inscripción y evaluaciones.
- **FR-002**: El seed MUST ser idempotente: empresas y faenas por su identificador, pacientes por
  RUT, inscripción solo si no hay una vigente y cada evaluación solo si su identificador fijo no
  existe en el servidor.
- **FR-003**: Todo recurso creado MUST llevar la etiqueta `seed` del proyecto y ser ficticio
  (nombres inventados, RUT con dígito verificador válido).
- **FR-004**: El seed MUST agregar una faena ficticia a 5.600 m para el caso de altitud extrema.
- **FR-005**: El seed MUST agregar los 4 trabajadores que faltan (PA 145/92 sin HTA, IMC 36, examen
  vencido a los 52 años, faena a 5.600 m sin test de esfuerzo) y mantener los 3 de la spec 008 sin
  cambios.
- **FR-006**: Cada trabajador MUST declarar el resultado esperado, y los tests MUST comprobar que
  el motor de la spec 007 lo produce con los datos que el seed carga (color y regla principal; para
  Lake Louise, la regla de descenso de la spec 009).
- **FR-007**: Los datos de cada trabajador nuevo MUST ser normales salvo el hallazgo de su caso,
  para que el color se deba solo a ese hallazgo.
- **FR-012**: Los trabajadores de PA e IMC MUST tener tres evaluaciones fechadas en el tiempo cuyos
  valores suben hasta el del caso y cruzan el corte solo en la última (PA 134/84 → 138/88 →
  145/92; IMC 33,5 → 34,8 → 36); los otros dos trabajadores nuevos tienen una sola evaluación.
- **FR-008**: El comando MUST informar por elemento "created" / "already existed" o el error, y
  terminar con código distinto de 0 si algo falló; nunca imprime el token ni la URL base.
- **FR-009**: Los comandos `seed:worksites` y `seed:surveillance` MUST retirarse (aclaración 2):
  `npm run seed` es el único comando, y la documentación (`CLAUDE.md`, `docs/HANDOFF.md`) lo
  refleja.
- **FR-010**: El README MUST tener una sección de datos de prueba con la tabla de los 7
  trabajadores (nombre, faena, caso, resultado esperado) y el comando para cargarlos.
- **FR-011**: `npm run seed` sin `--reset` MUST NOT borrar ni modificar recursos existentes.
- **FR-013**: `npm run seed -- --reset` MUST limitarse a los 7 trabajadores del seed (por RUT) y a
  sus recursos con la etiqueta `seed`; nunca borra empresas, faenas ni recursos con la etiqueta
  `app`. Sin `--yes` solo muestra lo que borraría; con `--yes` borra (registrando el borrado como
  la app, spec 002) y vuelve a cargar el seed.
- **FR-015**: El motor de reglas (spec 007) MUST considerar el Framingham un dato necesario para
  todo trabajador, sin límite de edad: sin Framingham registrado, razón amarilla "Missing
  Framingham score". Las reglas que usan su valor (≥ 10 %, 6–9 % con IMC 30–35) no cambian, y la
  sugerencia del asistente sigue limitada a 35–74 años (fuera de ese rango el clínico escribe el
  valor).
- **FR-016**: Todos los trabajadores del seed MUST tener Framingham registrado; Camila y Valentina
  lo reciben en una evaluación nueva de vigilancia (identificador fijo), sin tocar las existentes.
- **FR-017**: `npm run seed` MUST agregar un Framingham a cada paciente activo de 18 años o más
  que no tenga uno, como una medición suelta con la etiqueta `seed`, sin modificar sus datos
  (por ejemplo, los de Synthea). Valor bajo según la edad (1 % bajo 35 años, 4 % de 35 a 74, 5 %
  desde 75), para no cambiar el color por otra regla; idempotente por un identificador por
  paciente. Los menores de 18 quedan sin Framingham.
- **FR-014**: El reset MUST NOT ejecutarse contra el servidor durante la implementación ni la
  verificación (decisión del responsable); se verifica con tests del plan de borrado y con la
  corrida sin `--yes`.

### Key Entities *(include if feature involves data)*

- **Trabajador de prueba**: paciente ficticio con RUT, faena, empleador, turno, tipo de exposición,
  evaluaciones y resultado esperado.
- **Faena de prueba**: lugar ficticio con altitud y empresa mandante; se agrega una de 5.600 m.
- **Evaluación de prueba**: evaluación con identificador fijo y fecha relativa al día de la primera
  corrida.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Tras `npm run seed`, los 7 trabajadores aparecen en la lista de pacientes con su
  faena, y cada uno muestra en la app el resultado de la tabla de US2.
- **SC-002**: Una segunda corrida no crea ningún recurso (el conteo de recursos con la etiqueta
  `seed` no cambia) y termina con código 0.
- **SC-003**: Los tests del seed comprueban el resultado esperado de los 7 trabajadores.
- **SC-004**: `npm run fitness:report` después del seed muestra los colores esperados de los 7.
- **SC-005**: Un evaluador encuentra en el README qué trabajador abrir para cada caso.
- **SC-006**: `npm run seed -- --reset` sin `--yes` no borra nada (el conteo de recursos con la
  etiqueta `seed` no cambia) y lista lo que borraría.

## Assumptions

- **`--reset`:** existe como posibilidad (aclaración 3) pero no se usa; protegido con `--yes` y
  limitado a los trabajadores del seed.
- **Autorización SEREMI:** no se modela (roadmap: `DocumentReference`). El caso "faena a 5.600 m
  sin autorización registrada" se representa como trabajador en faena extrema sin test de esfuerzo
  normal en el último año, que el motor marca rojo (aclaración 2 de la spec 007), con la nota SEREMI
  que la pestaña muestra siempre en faena extrema.
- **Builders de la app:** el seed usa los mismos builders que la app (pacientes, inscripción,
  evaluaciones), como en la spec 008; no hay modelado FHIR nuevo ni códigos nuevos.
- **Valores normales de referencia:** los del verde de la spec 008 (PA 118/76, Hb normal según
  sexo, laboratorio normal, Rx de tórax normal), ajustados por edad y sexo.
- **Sin pantallas nuevas:** no pasa por Claude Design.
