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
Decisiones del responsable: un solo `npm run seed`; sin `--reset` por ahora (opción A)."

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
| 1 | Verde: 32 años, exámenes vigentes y normales (Camila Rojas, ya existe) | Verde |
| 2 | Policitemia: hombre con Hb 17,2 → 18,0 → 18,9 en tres controles (Rodrigo Muñoz, ya existe) | Rojo por hemoglobina |
| 3 | Lake Louise 7 en el control de 24 h (Valentina Díaz, ya existe) | Alerta "Descend or treat" en *Acclimatization*; el semáforo no cambia |
| 4 | PA 145/92 sin diagnóstico de HTA (nuevo) | Amarillo por presión arterial |
| 5 | IMC 36 (nuevo) | Rojo por IMC |
| 6 | 52 años, último examen ocupacional hace 2 años y 2 meses (nuevo) | Amarillo por examen vencido |
| 7 | Faena a 5.600 m sin test de esfuerzo normal en el último año (nuevo) | Rojo por altitud extrema, con la nota SEREMI |

1. **Given** cada trabajador nuevo, **When** se abre *Surveillance*, **Then** el color y la razón
   principal son los de la tabla, y ninguna otra razón cambia el color esperado.
2. **Given** el trabajador 6, **When** se abre *Surveillance*, **Then** la tabla de exámenes
   muestra el examen ocupacional como *Expired*.
3. **Given** el trabajador 7, **When** se abre *Surveillance*, **Then** el semáforo es rojo y se ve
   la nota SEREMI de faena sobre 5.500 m.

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

### Edge Cases

- **Faenas no cargadas:** el comando las crea antes que los trabajadores; si fallan, no intenta
  crear trabajadores y termina con error.
- **Trabajador ya existente con datos cambiados** (por ejemplo, evaluaciones anuladas desde la app):
  el seed no lo repara; solo crea lo que falta. Restaurar la demo queda fuera de alcance (sin
  `--reset`, decisión del responsable).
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
- **FR-008**: El comando MUST informar por elemento "created" / "already existed" o el error, y
  terminar con código distinto de 0 si algo falló; nunca imprime el token ni la URL base.
- **FR-009**: Los comandos `seed:worksites` y `seed:surveillance` MUST dejar de ser necesarios: se
  reemplazan por `npm run seed` y la documentación (`CLAUDE.md`, `docs/HANDOFF.md`) lo refleja.
- **FR-010**: El README MUST tener una sección de datos de prueba con la tabla de los 7
  trabajadores (nombre, faena, caso, resultado esperado) y el comando para cargarlos.
- **FR-011**: El seed MUST NOT borrar ni modificar recursos existentes (sin `--reset`).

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

## Assumptions

- **Sin `--reset`:** decisión del responsable (2026-12-02, opción A). Si la demo se daña, se
  arregla desde la app; un reset de los trabajadores del seed puede agregarse más adelante.
- **Autorización SEREMI:** no se modela (roadmap: `DocumentReference`). El caso "faena a 5.600 m
  sin autorización registrada" se representa como trabajador en faena extrema sin test de esfuerzo
  normal en el último año, que el motor marca rojo (aclaración 2 de la spec 007), con la nota SEREMI
  que la pestaña muestra siempre en faena extrema.
- **Builders de la app:** el seed usa los mismos builders que la app (pacientes, inscripción,
  evaluaciones), como en la spec 008; no hay modelado FHIR nuevo ni códigos nuevos.
- **Valores normales de referencia:** los del verde de la spec 008 (PA 118/76, Hb normal según
  sexo, laboratorio normal, Rx de tórax normal), ajustados por edad y sexo.
- **Sin pantallas nuevas:** no pasa por Claude Design.
