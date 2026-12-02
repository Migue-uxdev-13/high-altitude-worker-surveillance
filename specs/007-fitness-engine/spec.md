# Feature Specification: Motor de reglas: semáforo de aptitud y vigencia

**Feature Branch**: `007-fitness-engine`

**Created**: 2026-12-01

**Status**: Draft

**Hito / Fase**: Hito B · Fase 6 de [`docs/PLAN.md`](../../docs/PLAN.md) (motor de reglas).
Depende de las Fases 4 (spec 005, datos clínicos) y 5 (spec 006, exposición ocupacional), ya en
producción. La Fase 7 (panel del semáforo, tendencias, aclimatación, tabla de exámenes y
resultado de aptitud) usará este motor.

**Input**: User description: "007-fitness-engine — Hito B, Fase 6 de docs/PLAN.md (motor de
reglas: semáforo y vigencia). Alcance decidido por el responsable: SOLO motor, sin pantallas; sin
paso de Claude Design. (1) semáforo: recibe un resumen del paciente y devuelve color y razones
(regla, valor, fecha, fuente, transitoria o absoluta), con las reglas de rojo, amarillo y verde
del brief §3.2 y §6.2 y del PLAN Fase 6; Lake Louise no entra (D13). (2) vigencia según el tipo de
la última evaluación y la edad (< 40 → 3 años, 40–55 → 2, > 55 → 1; Rx de tórax cada 5 años;
preocupacional, esporádica y extrema → 1 año), calculada al mostrar (D15). (3) Cockcroft-Gault
desde edad, peso, sexo y creatinina. (4) armado del resumen desde los datos que la app ya lee.
(5) mensaje 'evaluated on recorded conditions' y disclaimer; el semáforo no se guarda. (6) script
`npm run fitness:report` de solo lectura con el color y las razones de cada paciente. Aceptación:
tests con tabla de casos y bordes (Hb 18,5 vs 18,6 en hombre); cada caso de la sección 8 del brief
produce el color esperado."

## Clarifications

### Session 2026-12-01

- Q: ¿Cómo se clasifican las condiciones que contraindican el trabajo en altura? → A: Transitorias: embarazo, apnea del sueño, antecedente de edema de altura (HAPE/HACE) y policitemia. Absoluta: insuficiencia cardíaca. Arritmia y epilepsia quedan rojas como "requires specialist assessment", sin clasificar, porque la app no registra su gravedad ni la fecha de la última crisis.
- Q: ¿Qué color da una faena de extrema altitud (≥ 5.500 m) si el trabajador no tiene un test de esfuerzo en el último año? → A: Rojo (transitoria) hasta que haya un test de esfuerzo **normal** dentro de 1 año; el aviso SEREMI sigue como nota sin cambiar el color.
- Q: ¿Las reglas usan el último valor registrado aunque sea antiguo, o solo valores recientes? → A: El último valor, cualquiera sea su fecha; si un dato necesario tiene más de 12 meses se agrega una razón amarilla "Outdated <dato> (<fecha>)", y las reglas rojas igual se evalúan con ese valor.

## User Scenarios & Testing *(mandatory)*

> **Actores:** el clínico (médico o enfermera de policlínico de faena o de mutualidad), que verá el
> resultado en la Fase 7, y el equipo del proyecto, que en esta fase lo comprueba con tests y con
> un reporte de solo lectura. No hay pantallas nuevas. El semáforo es **apoyo a la decisión**: no
> reemplaza el juicio médico, no se guarda y se recalcula cada vez desde los datos registrados.
> Textos que verá el usuario (razones, mensajes) en inglés, sin asumir el género del paciente.

### User Story 1 - Semáforo de aptitud con sus razones (Priority: P1)

Dado lo registrado de un trabajador (sexo, edad, últimos valores de cada medición, condiciones,
medicamentos activos, estudios y exposición vigente), la app obtiene un color (verde, amarillo o
rojo) y la lista de razones que lo explican. Cada razón dice qué regla se cumplió, con qué valor,
de qué fecha y de dónde viene el dato (evaluación de la app o dato de ejemplo), y si una
contraindicación es **transitoria** (estudio o tratamiento y reevaluación) o **absoluta**
(reubicación bajo 3.000 m).

**Why this priority**: es el núcleo del challenge y de la app: convertir datos dispersos en una
señal clínica explicable. Sin esto no hay Fase 7.

**Independent Test**: con una tabla de casos (un resumen de paciente por fila y el color y las
razones esperadas) se comprueba cada regla y sus bordes, sin servidor.

**Acceptance Scenarios**:

1. **Given** un hombre con hemoglobina 18,6 g/dL, **When** se calcula el semáforo, **Then** es
   rojo con la razón "Hemoglobin above 18.5 g/dL" (valor, fecha y fuente); con 18,5 g/dL esa regla
   no se cumple.
2. **Given** una mujer con hemoglobina 10,9 g/dL, **When** se calcula, **Then** es rojo por
   anemia (corte < 11 en mujeres); con 11,0 no se cumple.
3. **Given** un trabajador con PA 145/92 sin diagnóstico de hipertensión, **When** se calcula,
   **Then** es amarillo con la razón "Blood pressure above 139/89 without a hypertension
   diagnosis: requires study".
4. **Given** un trabajador con hipertensión activa, sin antihipertensivo activo, **When** se
   calcula, **Then** es rojo ("Untreated hypertension"); con antihipertensivo y PA 150/95 también
   es rojo ("Uncontrolled hypertension"); con antihipertensivo y PA 130/85 esa regla no se cumple.
5. **Given** IMC 36, **When** se calcula, **Then** es rojo; con IMC 32 y Framingham 7 % es
   amarillo ("Exercise stress test required"); con IMC 32 y Framingham 3 % esa regla no se cumple.
6. **Given** Framingham 12 % sin test de esfuerzo normal ni tratamiento hipolipemiante, **When**
   se calcula, **Then** es rojo; con un test de esfuerzo normal vigente o con hipolipemiante activo
   esa regla no se cumple.
7. **Given** un diabético con HbA1c 7,0 %, **When** se calcula, **Then** es rojo; con 6,9 % no.
8. **Given** triglicéridos 520 mg/dL sin hipolipemiante, **When** se calcula, **Then** es rojo;
   con hipolipemiante activo no.
9. **Given** clearance de Cockcroft-Gault 58 ml/min, **When** se calcula, **Then** es rojo, y la
   razón muestra el valor calculado y los datos usados (edad, peso, sexo, creatinina y sus fechas).
10. **Given** una condición activa y confirmada de la lista de contraindicaciones (por ejemplo
    insuficiencia cardíaca), **When** se calcula, **Then** es rojo e indica si es transitoria o
    absoluta; si la misma condición está registrada como **no confirmada**, es amarillo
    ("Unconfirmed condition: confirm or rule out").
11. **Given** un trabajador sin ninguna regla cumplida y con todos los datos necesarios, **When**
    se calcula, **Then** es verde, con el mensaje "Evaluated on recorded conditions" y el
    disclaimer de apoyo a la decisión.
12. **Given** varias reglas cumplidas, **When** se calcula, **Then** el color es el más grave y se
    listan **todas** las razones, las rojas primero.

---

### User Story 2 - Vigencia del examen ocupacional (Priority: P1)

La app calcula si el último examen ocupacional del trabajador está vigente, por vencer (dentro de
30 días) o vencido, según el tipo de esa evaluación y la edad, y si la radiografía de tórax tiene
más de 5 años. Un examen vencido o por vencer vuelve amarillo el semáforo. La vigencia se calcula
al mostrar y no se guarda.

**Why this priority**: el brief la exige ("examen vencido o por vencer") y es uno de los casos de
ejemplo; además la tabla de exámenes de la Fase 7 la necesita.

**Independent Test**: tabla de casos con tipo de evaluación, fecha y edad, comparando estado y
fecha de vencimiento esperados para una fecha de hoy fija.

**Acceptance Scenarios**:

1. **Given** un trabajador de 52 años cuyo último examen periódico fue hace 2 años y 2 meses,
   **When** se calcula, **Then** el examen está vencido (intervalo de 2 años) y el semáforo es
   amarillo ("Occupational exam expired on <fecha>").
2. **Given** un trabajador de 35 años con un examen periódico de hace 2 años y 11 meses y 20 días,
   **When** se calcula, **Then** está por vencer (vence en menos de 30 días) y el semáforo es
   amarillo.
3. **Given** una última evaluación preocupacional, esporádica o de extrema altitud de hace 13
   meses, **When** se calcula, **Then** está vencida (1 año), sin importar la edad.
4. **Given** un trabajador de 58 años con examen periódico de hace 11 meses, **When** se calcula,
   **Then** está por vencer o vigente según los días que falten (intervalo de 1 año).
5. **Given** una radiografía de tórax de hace 5 años y 1 mes, **When** se calcula, **Then** hay
   una razón amarilla "Chest X-ray older than 5 years".
6. **Given** un trabajador sin ningún examen ocupacional registrado, **When** se calcula, **Then**
   el semáforo es amarillo ("No occupational exam recorded").

---

### User Story 3 - Resumen del paciente armado desde los datos registrados (Priority: P2)

La app reúne lo que ya registra y lee (signos vitales, laboratorio, condiciones, medicamentos,
estudios y puntajes de las evaluaciones, asignación ocupacional vigente) en el resumen que usa el
semáforo, tomando el último valor válido de cada concepto, sin datos anulados, y marcando la
fuente de cada uno. Los datos que faltan quedan identificados para que el semáforo los informe.

**Why this priority**: sin el resumen el motor solo funciona con datos inventados; con él, la
Fase 7 y el reporte usan los datos reales del servidor.

**Independent Test**: con recursos de ejemplo guardados (fixtures de pacientes de Synthea y de la
app) se comprueba que el resumen toma el último valor de cada concepto, ignora lo anulado y
detecta la clase de cada medicamento.

**Acceptance Scenarios**:

1. **Given** tres valores de hemoglobina en fechas distintas, uno de ellos anulado, **When** se
   arma el resumen, **Then** usa el más reciente no anulado e informa su fecha y fuente.
2. **Given** un medicamento activo con código del catálogo de la app, **When** se arma el resumen,
   **Then** queda en su clase (antihipertensivo, hipolipemiante, hipoglicemiante); **Given** un
   medicamento activo **solo con texto**, sin código reconocible, **Then** queda como "unknown
   class" y el semáforo lo informa en amarillo.
3. **Given** un paciente sin creatinina registrada, **When** se arma el resumen, **Then** el
   clearance no se calcula y figura como dato faltante.
4. **Given** un paciente inscrito en una faena de 5.520 m, **When** se arma el resumen, **Then** la
   exposición vigente queda marcada como extrema altitud.

---

### User Story 4 - Reporte de solo lectura con datos reales (Priority: P3)

El equipo ejecuta un comando que lee los pacientes activos del servidor y muestra, para cada uno,
el color, las razones y el estado de vigencia, sin crear ni modificar nada. Sirve para comprobar
el motor con los datos reales antes de que exista el panel de la Fase 7.

**Why this priority**: da confianza en el motor con datos de verdad, pero el motor ya es válido
con los tests de las historias 1 a 3.

**Independent Test**: ejecutar el comando y verificar que lista todos los pacientes activos con
su color y sus razones, y que el servidor no registra escrituras.

**Acceptance Scenarios**:

1. **Given** el servidor del challenge, **When** se ejecuta el reporte, **Then** muestra una
   línea por paciente activo con nombre, edad, inscripción, color y razones, y un resumen con el
   número de pacientes por color.
2. **Given** que el servidor falla para un paciente, **When** se ejecuta el reporte, **Then** ese
   paciente figura como "not evaluated" con el motivo y el reporte sigue con los demás.
3. **Given** la ejecución del reporte, **When** termina, **Then** no creó, modificó ni borró
   ningún recurso.

---

### Edge Cases

- **Sexo no evaluable** (otro o desconocido): las reglas con cortes por sexo (hemoglobina,
  Cockcroft-Gault) no se aplican y hay una razón amarilla "Sex not evaluable for sex-specific
  cut-offs".
- **Edad sin fecha de nacimiento:** no se calcula el clearance ni la vigencia por edad; razón
  amarilla por dato faltante.
- **Valores en otra unidad** (por ejemplo hemoglobina en g/L o creatinina en µmol/L): se
  convierten si la unidad es reconocible; si no, el valor se ignora y figura como dato faltante.
- **Valores fuera de rango fisiológico** (por ejemplo hemoglobina 0 o 60): se ignoran como dato
  no confiable y figuran como faltantes.
- **Dos valores con la misma fecha:** se usa el que el servidor entrega primero al ordenar por
  fecha descendente (la búsqueda trae un solo resultado).
- **PA con solo sistólica o solo diastólica:** se evalúa con la que exista (> 139 o > 89).
- **Framingham registrado por el clínico** distinto del sugerido: manda el registrado (D27).
- **Condición resuelta o inactiva:** no cuenta. **Condición anulada** (entered in error): no cuenta.
- **Paciente no inscrito:** el semáforo se calcula igual (el reporte lo marca "Not enrolled"); la
  Fase 7 decide mostrarlo solo a inscritos.
- **Lake Louise alto** (por ejemplo suma 7 a las 24 h): **no** cambia el color; es aclimatación y
  se mostrará aparte (D13).
- **Faena de extrema altitud:** el aviso SEREMI se informa como nota, no como color (D18); sin test
  de esfuerzo normal en el último año el semáforo es rojo (FR-009).
- **Paciente archivado:** el reporte no lo incluye.

## Requirements *(mandatory)*

### Functional Requirements

**Semáforo**

- **FR-001**: El sistema MUST calcular, desde el resumen de un paciente, un color (verde, amarillo
  o rojo) y una lista de razones; el color es el más grave de las razones y, sin razones, verde.
- **FR-002**: Cada razón MUST incluir: la regla (identificador estable y texto en inglés para el
  usuario), el color, el valor o valores usados con su unidad, la fecha de cada dato, la fuente
  (evaluación de la app o dato de ejemplo) y, si es roja, su clasificación: **transitoria**,
  **absoluta** o **sin clasificar** ("requires specialist assessment", cuando los datos no
  permiten decidir).
- **FR-003**: Reglas **rojas** con valores numéricos (bordes exactos):
  hemoglobina > 18,5 g/dL en hombres o > 17,5 en mujeres (policitemia); hemoglobina < 12 g/dL en
  hombres o < 11 en mujeres (anemia); IMC > 35; Framingham ≥ 10 % sin test de esfuerzo normal
  vigente ni hipolipemiante activo; HbA1c ≥ 7 % con diabetes activa; clearance de Cockcroft-Gault
  < 60 ml/min; triglicéridos > 500 mg/dL sin hipolipemiante activo; hipertensión activa sin
  antihipertensivo activo, o hipertensión activa con PA > 139/89 (sistólica > 139 o diastólica > 89).
- **FR-004**: Regla **roja** por condición: una condición activa y confirmada de la lista de
  contraindicaciones produce una razón roja con su clasificación (ver FR-005).
- **FR-005**: La lista de contraindicaciones por condición MUST ser cerrada, con su
  clasificación, y quedar documentada:

  | Condición | Clasificación |
  |---|---|
  | Embarazo | Transitoria |
  | Apnea del sueño (cualquiera) | Transitoria ("verify treatment") |
  | Antecedente de edema pulmonar o cerebral de altura | Transitoria ("requires study") |
  | Policitemia / eritrocitosis diagnosticada | Transitoria |
  | Insuficiencia cardíaca | Absoluta |
  | Arritmia cardíaca | Sin clasificar ("requires specialist assessment") |
  | Epilepsia | Sin clasificar ("requires specialist assessment") |

- **FR-006**: Reglas **amarillas**: PA > 139/89 sin hipertensión diagnosticada; IMC entre 30 y 35
  (ambos incluidos) con Framingham entre 6 y 9 % (ambos incluidos) y sin test de esfuerzo normal
  dentro de 1 año → "Exercise stress test required"; examen ocupacional vencido o por vencer (FR-011); radiografía de tórax con más de 5
  años o ninguna registrada (FR-012); dato necesario faltante (FR-008); sexo no evaluable; condición de la lista
  registrada como no confirmada (provisional, diferencial o no confirmada); medicamento activo sin
  código reconocible; dato necesario con más de 12 meses de antigüedad ("Outdated <dato>
  (<fecha>)", FR-008).
- **FR-007**: El cuestionario de Lake Louise y la saturación de las evaluaciones de aclimatación
  MUST NOT influir en el color (D13).
- **FR-008**: Datos necesarios: hemoglobina, presión arterial, peso y talla (o IMC), creatinina,
  triglicéridos y Framingham (este último solo entre 35 y 74 años, el rango de la tabla chilena;
  fuera de ese rango no se exige y las reglas que lo usan no se aplican). Cada uno que falte produce una razón amarilla "Missing <dato>"; una
  regla que no se puede evaluar por falta de datos no se da por cumplida ni por descartada. Cada
  dato necesario cuyo último valor tiene **más de 12 meses** a la fecha de hoy produce una razón
  amarilla "Outdated <dato> (<fecha>)"; las demás reglas se evalúan igual con ese valor (una Hb
  de 19 de hace 2 años sigue siendo roja, con su fecha a la vista).
- **FR-009**: Si la exposición vigente es de **extrema altitud** (faena ≥ 5.500 m) y no hay un test
  de esfuerzo **normal** registrado dentro de 1 año (ninguno, vencido o anormal), MUST producir una
  razón **roja transitoria** "Exercise stress test required for extreme altitude". El aviso "Verify SEREMI authorization
  (MINSAL responsibility)" se entrega como nota informativa, sin cambiar el color.
- **FR-010**: El resultado MUST incluir el mensaje "Evaluated on recorded conditions" y el
  disclaimer de apoyo a la decisión, y MUST NOT guardarse en el servidor.

**Vigencia**

- **FR-011**: El sistema MUST calcular la vigencia del **último examen ocupacional** (tipos
  preocupacional, periódico, esporádico y extrema altitud): preocupacional, esporádico y extrema
  altitud → 1 año; periódico → 3 años si la persona tenía menos de 40 años a la fecha del examen,
  2 años entre 40 y 55 (ambos incluidos) y 1 año sobre 55. Estados: vigente, por vencer (vence
  dentro de 30 días, incluido el día 30) y vencido (la fecha de vencimiento ya pasó). Solo se
  revisa el último examen. Las evaluaciones de vigilancia, pre-egreso y aclimatación no renuevan
  la vigencia.
- **FR-012**: El sistema MUST indicar si la última radiografía de tórax tiene más de 5 años, o si
  no hay ninguna.
- **FR-013**: La vigencia MUST calcularse al pedirla, con la fecha de hoy como dato de entrada, y
  no guardarse (D15).

**Cockcroft-Gault**

- **FR-014**: El sistema MUST calcular el clearance de creatinina de Cockcroft-Gault como
  ((140 − edad) × peso en kg) / (72 × creatinina en mg/dL), × 0,85 en mujeres, y entregar los datos
  usados con sus fechas. Sin alguno de los datos o con sexo no evaluable, no se calcula.

**Resumen del paciente**

- **FR-015**: El sistema MUST armar el resumen del paciente desde los datos que ya lee (signos
  vitales, laboratorio, condiciones, medicamentos activos, estudios, puntajes y evaluaciones de
  la app, asignación ocupacional vigente), usando el **último valor válido** de cada concepto y
  excluyendo lo anulado.
- **FR-016**: El resumen MUST clasificar los medicamentos activos en antihipertensivos,
  hipolipemiantes, hipoglicemiantes u "otros" por su código (catálogo de la app y clase ATC); un
  medicamento solo con texto queda como "clase desconocida".
- **FR-017**: El resumen MUST distinguir condiciones activas confirmadas de no confirmadas, y
  excluir las resueltas, inactivas y anuladas.
- **FR-018**: Las consultas para armar el resumen MUST ser acotadas (por paciente y por código o
  categoría) y reutilizar las que la ficha ya hace, para no agregar esperas notorias.

**Reporte**

- **FR-019**: Un comando de solo lectura MUST listar los pacientes activos con nombre, edad,
  estado de inscripción, color, razones y vigencia, más un resumen con el número de pacientes por
  color; un paciente que no se pudo leer figura como "not evaluated" con el motivo.
- **FR-020**: El reporte MUST NOT crear, modificar ni borrar recursos, ni imprimir credenciales.

### Key Entities *(include if feature involves data)*

- **Resumen del paciente**: sexo, edad (y fecha de nacimiento), últimos valores por concepto
  (hemoglobina, PA, peso, talla, IMC, creatinina, HbA1c, triglicéridos, Framingham) con fecha y
  fuente, condiciones (activas confirmadas y no confirmadas), clases de medicamentos activos,
  estudios (test de esfuerzo y radiografía de tórax con fecha y resultado), últimas evaluaciones
  ocupacionales (tipo y fecha) y exposición vigente (faena, altitud, extrema). Se arma en memoria.
- **Resultado del semáforo**: color, razones, notas (como el aviso SEREMI), mensaje y disclaimer.
  No se guarda.
- **Razón**: regla, color, valores, fechas, fuente y, si es roja, transitoria, absoluta o sin
  clasificar.
- **Vigencia**: tipo y fecha del último examen, intervalo aplicado, fecha de vencimiento, estado
  y estado de la radiografía de tórax.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las reglas de FR-003 a FR-012 tiene al menos un caso que la cumple y uno
  en su borde que no la cumple (por ejemplo hemoglobina 18,5 vs 18,6 en hombre).
- **SC-002**: Los 7 casos de la sección 8 del brief producen el color esperado: verde (32 años,
  todo vigente y normal); rojo por policitemia (Hb 17,2 → 18,9); amarillo por PA 145/92 sin HTA;
  rojo por IMC 36; amarillo por examen vencido (52 años, 2 años y 2 meses); faena a 5.600 m sin
  test de esfuerzo → rojo (transitoria) con la nota SEREMI; Lake Louise 7 a las 24 h → el color no cambia.
- **SC-003**: El mismo resumen y la misma fecha de hoy producen siempre el mismo resultado
  (color, razones y su orden).
- **SC-004**: Cada razón roja o amarilla permite a un clínico identificar, sin abrir otros
  registros, qué dato la causó, su valor, su fecha y su fuente (revisión de los textos de todas
  las razones).
- **SC-005**: El reporte evalúa todos los pacientes activos del servidor del challenge y termina
  en menos de 5 minutos, sin ninguna escritura.

## Assumptions

- **Fuente de los cortes:** brief §3.2 (Guía Técnica MINSAL, sección 8.6) y §6.2. Los bordes son
  estrictos tal como están escritos ("> 18,5" no incluye 18,5; "≥ 10 %" sí incluye 10).
- **Antigüedad de los datos:** las reglas usan el último valor registrado de cada concepto,
  cualquiera sea su fecha; un dato necesario de más de 12 meses se informa como desactualizado
  (FR-008). Los 12 meses se cuentan hasta la fecha de hoy, incluido el día 365.
- **"Tratamiento" de Framingham ≥ 10 %:** hipolipemiante activo; el test de esfuerzo cuenta si es
  normal y está dentro de 1 año. Un test de esfuerzo anormal no exime.
- **Hipertensión diagnosticada:** condición activa de hipertensión (cualquier código de
  hipertensión del catálogo).
- **Diabetes:** condición activa de diabetes (tipo 2 o diabetes mellitus); HbA1c ≥ 7 sin diabetes
  diagnosticada no tiene regla propia en el brief y no se agrega.
- **Edad para el intervalo periódico:** la edad a la fecha del examen.
- **Medicamentos con código fuera del catálogo** (RxNorm sin clase conocida): cuentan como
  "otros", no como "clase desconocida"; solo los medicamentos sin ningún código se informan.
- **Framingham:** lo ingresa el clínico (D14, D27); la app no lo recalcula para el semáforo.
- **Fuente:** "app" si el recurso lleva la etiqueta del proyecto; si no, "sample data".
- **Sin pantallas:** el panel, las tendencias, la vista de aclimatación, la tabla de exámenes y el
  resultado de aptitud son de la Fase 7.
- **El semáforo se calcula en el navegador** con los datos de la ficha; el reporte usa el mismo
  motor desde un comando.
