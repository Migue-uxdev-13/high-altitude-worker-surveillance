# Feature Specification: Registro de datos clínicos

**Feature Branch**: `005-clinical-data-entry`

**Created**: 2026-12-01

**Status**: Draft

**Hito / Fase**: Hito B · Fase 4 de [`docs/PLAN.md`](../../docs/PLAN.md) (registro de datos clínicos).
Es la primera spec del Hito B; el Hito A está entregado (etiqueta `v0.1.0-challenge`), como exige la
constitución I.

**Input**: User description: "005-clinical-data-entry — Hito B, Fase 4 de docs/PLAN.md (registro de
datos clínicos), en una sola spec. Alcance: (1) asistente 'New evaluation' (IA §5.7) con Encounter
de evaluación (tipo del CodeSystem local tipo-evaluacion, fecha, profesional en texto), signos
vitales (PA, FC, T°, FR, SpO₂, peso, talla, IMC calculado y editable; perfil Vital Signs R4),
laboratorio (Hb, Hct, glicemia, creatinina, HbA1c, colesterol total, HDL, LDL, TG con UCUM fijas y
rangos de plausibilidad no clínicos), puntajes ingresados por el clínico (Lake Louise por síntoma +
total, PSQI global, Framingham %) y estudios (ECG, Rx tórax, test de esfuerzo como DiagnosticReport
con fecha y conclusión breve); revisión con resumen y guardado todo o nada en un transaction Bundle;
lista de evaluaciones y detalle de una evaluación. (2) Agregar condición desde lista cerrada SNOMED
(HTA, diabetes, apnea del sueño, embarazo, insuficiencia cardíaca, arritmia, epilepsia, HAPE, HACE,
anemia, policitemia, obesidad) con estado clínico y de verificación, y medicamento desde lista
curada RxNorm + ATC → MedicationStatement. (3) 'Mark as entered in error' (D21) en Observation,
Condition, MedicationStatement y DiagnosticReport, con motivo y AuditEvent; el dato desaparece de la
ficha. Decisiones del responsable: SIN semáforo ni preview de aptitud (llega en la Fase 6); al
guardar se vuelve a la ficha o al detalle de la evaluación, no a la pestaña Surveillance. Las
pantallas se diseñarán en Claude Design después de la spec y antes de /speckit-plan. Riesgo
abierto: verificar si Framingham 65853-4 corresponde a la tabla MINSAL; Lake Louise y PSQI sin LOINC
confirmado (CodeSystem local). Aceptación del plan: evaluación completa en una transacción que
aparece en la ficha; validate-codes cubre SNOMED, RxNorm y ATC; tests de builders."

## Clarifications

### Session 2026-12-01

- Q: Si una evaluación completa se registró por error (p. ej., en el paciente equivocado), ¿cómo se anula? → A: *Mark evaluation as entered in error* en el detalle anula la evaluación y todos sus datos vigentes en una sola operación todo o nada, con motivo y un registro de auditoría. La anulación dato por dato de US4 se mantiene.
- Q: Cuando un valor queda fuera del rango plausible, ¿qué hace la app? → A: Dos niveles. Fuera del rango plausible se pide confirmar el valor ("Confirm unusual value") y se permite guardar; fuera de un límite absoluto (valor ≤ 0, porcentaje > 100, puntaje fuera de su escala, sistólica ≤ diastólica) se bloquea.
- Q: ¿Se pueden anular los datos de otros sistemas (p. ej. Synthea) o solo los registrados por la app? → A: Cualquier dato del paciente de los tipos permitidos, propio o de otro sistema, excepto las prescripciones (MedicationRequest).
- Q: ¿El total de Lake Louise lo calcula la app o lo ingresa el clínico? → A: La app lo calcula como la suma de los 4 síntomas (no editable); es una excepción documentada a D14.

## User Scenarios & Testing *(mandatory)*

> **Actor:** el clínico (médico o enfermera de policlínico de faena o de mutualidad). Un solo rol,
> sin login. Los textos de la interfaz están en inglés (constitución) y no asumen el género del
> paciente. Esta spec **no** calcula ni muestra el semáforo de aptitud ni sugiere vigencias: eso es
> de la Fase 6 (decisión del responsable, 2026-12-01). Los puntajes los ingresa el clínico (D14),
> salvo el total de Lake Louise, que es la suma de los síntomas y lo calcula la app.

### User Story 1 - Registrar una evaluación completa en un solo guardado (Priority: P1)

Como clínico, al terminar de evaluar a un trabajador quiero ingresar en un asistente por pasos el
tipo y la fecha de la evaluación, sus signos vitales, exámenes de laboratorio, puntajes y estudios,
revisar un resumen y guardarlo todo de una vez, para que la evaluación quede registrada completa o
no quede nada a medias.

**Why this priority**: es el objetivo de la Fase 4 ("que el clínico pueda ingresar los datos de una
evaluación") y la base de los datos que usará el motor de reglas de la Fase 6. Sin esto, la app
solo lee datos de otros sistemas.

**Independent Test**: en un paciente activo, abrir *New evaluation*, elegir "Periodic occupational"
y la fecha de hoy, ingresar PA 128/82, FC 72, SpO₂ 93, peso 80 kg y talla 175 cm (el IMC aparece
como 26.1), Hb 17.2 g/dL, Lake Louise con cefalea 1 y el resto 0, y un ECG "Normal"; revisar y
guardar → aparece el detalle de la evaluación con todo lo ingresado, y en *Overview* los signos
vitales muestran esos valores con la fecha de la evaluación.

**Acceptance Scenarios**:

1. **Given** un paciente activo, **When** el clínico abre *New evaluation*, **Then** ve un asistente
   con los pasos *Type & date*, *Vital signs*, *Laboratory*, *Scores*, *Studies* y *Review*, puede
   avanzar y retroceder entre ellos sin perder lo ingresado, y solo el primer paso es obligatorio.
2. **Given** el paso *Type & date*, **When** el clínico no elige tipo o deja vacío el profesional,
   **Then** no puede avanzar y el campo indica qué falta.
3. **Given** peso 80 kg y talla 175 cm, **When** el clínico completa ambos, **Then** el IMC se
   completa como 26.1 kg/m², marcado "calculated", y el clínico puede sobrescribirlo.
4. **Given** un valor fuera del rango plausible pero posible (p. ej. Hb 26 g/dL), **When** el clínico
   sale del campo, **Then** el campo muestra "Unusual value (plausible range min–max unit)" y la
   casilla *Confirm unusual value*; sin confirmarlo, la evaluación no puede guardarse, y una vez
   confirmado, *Review* lo muestra marcado como "confirmed unusual value".
4b. **Given** un valor fuera de un límite absoluto (p. ej. SpO₂ 930 %, Hb 0 o un síntoma de Lake
   Louise igual a 4), **When** el clínico sale del campo, **Then** el campo muestra "Not a valid
   value" con el límite y la evaluación no puede guardarse hasta corregirlo.
5. **Given** una evaluación con datos en varios pasos, **When** el clínico llega a *Review*, **Then**
   ve un resumen agrupado por paso con cada valor y su unidad, puede volver a cualquier paso desde el
   resumen, y los pasos sin datos dicen "Nothing recorded".
6. **Given** el resumen correcto, **When** el clínico pulsa *Save evaluation*, **Then** la evaluación
   y todos sus datos se guardan en una sola operación todo o nada, se muestra la confirmación
   "Evaluation saved" y se abre el detalle de la evaluación con lo guardado, sin esperar una nueva
   búsqueda.
7. **Given** que el guardado falla (servidor caído, conflicto, dato rechazado), **When** el clínico
   intenta guardar, **Then** no queda nada guardado, se muestra el error con la opción de reintentar
   y el asistente conserva todo lo ingresado.
8. **Given** un asistente con datos sin guardar, **When** el clínico intenta salir (cancelar, otra
   pantalla), **Then** se le pide confirmar que descarta los datos.
9. **Given** un paciente archivado, **When** se muestra su ficha, **Then** no se ofrece *New
   evaluation* (el registro es de solo lectura, spec 002).

---

### User Story 2 - Ver las evaluaciones del paciente y el detalle de una (Priority: P2)

Como clínico, quiero ver la lista de evaluaciones registradas de un paciente y abrir una para ver
todo lo que se registró en esa visita, para revisar su historia de controles.

**Why this priority**: sin una vista de lo guardado, el clínico no puede comprobar ni corregir lo
registrado (US4 se hace desde aquí). Viene inmediatamente después del registro.

**Independent Test**: en el paciente de US1, abrir la pestaña *Evaluations* → aparece la evaluación
con tipo, fecha y profesional; abrirla → se ven los signos vitales, el laboratorio, los puntajes
(Lake Louise con el detalle por síntoma y el total) y el ECG con su conclusión.

**Acceptance Scenarios**:

1. **Given** un paciente con evaluaciones registradas por la app, **When** el clínico abre la pestaña
   *Evaluations* de la ficha, **Then** ve la lista de evaluaciones de la más reciente a la más
   antigua, cada una con tipo, fecha y profesional.
2. **Given** un paciente sin evaluaciones, **When** abre la pestaña, **Then** ve "No evaluations
   recorded." y la acción *New evaluation* (si el paciente está activo).
3. **Given** una evaluación, **When** el clínico la abre, **Then** ve su tipo, fecha y profesional y
   los datos agrupados en *Vital signs*, *Laboratory*, *Scores* y *Studies*, cada grupo con su propio
   estado de carga, vacío y error con *Retry*.
4. **Given** un dato anulado de esa evaluación (US4), **When** se muestra el detalle, **Then** ese
   dato no aparece en su grupo.

---

### User Story 3 - Agregar una condición o un medicamento (Priority: P3)

Como clínico, quiero registrar una condición relevante para la altura (por ejemplo, hipertensión o
apnea del sueño) o un medicamento que el trabajador declara usar, eligiéndolos de listas cerradas,
para que la ficha refleje los antecedentes que el motor de reglas necesitará.

**Why this priority**: las condiciones y los medicamentos son insumo directo de las reglas de
aptitud de la Fase 6. Son independientes de las evaluaciones, por eso van después.

**Independent Test**: en un paciente activo, *Add condition* → elegir "Sleep apnea", estado
"Active", verificación "Confirmed", inicio marzo de 2025 → aparece en *Active conditions* como
enfermedad. *Add medication* → elegir "Losartan" y dosis "50 mg once daily" → aparece en *Active
medications* con origen "Reported (MedicationStatement)".

**Acceptance Scenarios**:

1. **Given** la sección *Active conditions* de un paciente activo, **When** el clínico pulsa *Add
   condition*, **Then** elige la condición de una lista cerrada de 12 (hypertension, diabetes, sleep
   apnea, pregnancy, heart failure, arrhythmia, epilepsy, HAPE, HACE, anemia, polycythemia, obesity),
   el estado clínico (por defecto *Active*), el estado de verificación (por defecto *Confirmed*) y,
   opcionalmente, la fecha de inicio y una nota.
2. **Given** la condición guardada, **When** termina el guardado, **Then** aparece en *Active
   conditions* sin recargar la ficha, con la confirmación "Condition added".
3. **Given** un paciente que ya tiene activa esa misma condición, **When** el clínico intenta
   agregarla de nuevo, **Then** se le advierte "Already recorded as active" y puede cancelar o
   continuar.
4. **Given** la sección *Active medications* de un paciente activo, **When** el clínico pulsa *Add
   medication*, **Then** elige el fármaco de la lista curada (agrupada por clase: antihypertensives,
   lipid-lowering, antidiabetics, acetazolamide y los presentes en los datos de ejemplo), ingresa
   opcionalmente la dosis en texto y la fecha de inicio (por defecto hoy), y al guardar aparece en la
   lista con origen "Reported (MedicationStatement)".
5. **Given** un paciente con sexo masculino registrado, **When** abre la lista de condiciones,
   **Then** *Pregnancy* no se ofrece.

---

### User Story 4 - Anular un dato registrado por error (Priority: P4)

Como clínico, si registré un valor equivocado o en el paciente equivocado, quiero marcarlo como
"entered in error" con un motivo, para que deje de mostrarse y de usarse, sin borrarlo del registro.

**Why this priority**: es la forma de corregir errores definida en D21 (no hay borrado físico ni
edición de datos clínicos). Depende de que existan datos registrados (US1–US3).

**Independent Test**: en el detalle de la evaluación de US1, *Mark as entered in error* sobre la Hb
→ elegir el motivo "Wrong value" → la Hb desaparece del detalle; el dato sigue en el servidor con
estado *entered-in-error* y existe un registro de auditoría con el motivo, sin el nombre del
paciente ni el valor.

**Acceptance Scenarios**:

1. **Given** un signo vital (en el historial o en el detalle de una evaluación), un resultado de
   laboratorio, un puntaje, un estudio, una condición o un medicamento declarado, **When** el clínico
   elige *Mark as entered in error*, **Then** se abre un diálogo que nombra el dato (concepto, valor y
   fecha), exige un motivo de una lista cerrada (*Wrong patient*, *Wrong value*, *Duplicate*,
   *Other*) y advierte que el dato quedará en el historial pero dejará de mostrarse.
2. **Given** el diálogo con motivo elegido, **When** el clínico confirma, **Then** el dato queda
   marcado en el servidor (sin perder ninguno de sus otros elementos), desaparece de la ficha y del
   detalle sin recargar, y se muestra "Marked as entered in error".
3. **Given** la anulación confirmada, **When** se revisa el servidor, **Then** existe un registro de
   auditoría con la acción, el tipo y el identificador del dato, el motivo y la fecha, sin el nombre
   del paciente ni valores clínicos (constitución VI).
4. **Given** que alguien modificó el dato desde que se cargó, **When** el clínico confirma la
   anulación, **Then** se informa el conflicto, no se anula nada y se ofrece recargar.
5. **Given** el detalle de una evaluación registrada por error, **When** el clínico elige *Mark
   evaluation as entered in error* y un motivo, **Then** la evaluación y todos sus datos vigentes
   quedan anulados en una sola operación todo o nada, con un registro de auditoría; la evaluación
   desaparece de la lista y sus datos de *Overview*. Si falla, no se anula nada.
6. **Given** un medicamento que viene de una prescripción de otro sistema, **When** se muestra en la
   lista, **Then** no ofrece *Mark as entered in error* (solo los medicamentos declarados).
7. **Given** un paciente archivado, **When** se muestra su ficha o una evaluación, **Then** no se
   ofrece *Mark as entered in error* ni *Mark evaluation as entered in error*.

---

### Edge Cases

- **Evaluación solo con tipo y fecha**: no se puede guardar; *Review* indica "Add at least one
  measurement, score or study" (una evaluación vacía no aporta datos).
- **Fecha futura**: la fecha y hora de la evaluación no puede ser posterior al momento actual. Se
  aceptan fechas pasadas (registro de una evaluación hecha en papel).
- **Solo una de las dos presiones**: si se ingresa la sistólica sin la diastólica (o al revés), el
  campo pide la otra; la PA se guarda solo completa. La sistólica DEBE ser mayor que la diastólica.
- **IMC sobrescrito y luego cambio de peso o talla**: si el clínico había sobrescrito el IMC, no se
  recalcula solo; se muestra la opción *Recalculate*.
- **Decimales con coma**: los campos numéricos aceptan `17,2` y `17.2` como el mismo valor.
- **Lake Louise parcial**: si se ingresa algún síntoma, los cuatro son obligatorios (0–3) y el total
  se calcula como su suma (no se ingresa a mano). Sin ningún síntoma, no se registra Lake Louise.
- **Puntaje funcional de Lake Louise**: se puede registrar opcionalmente y no suma al total.
- **Estudio sin conclusión**: un estudio exige fecha y resultado (*Normal*, *Abnormal* o *Not
  specified*); la conclusión en texto es opcional pero recomendada para *Abnormal*.
- **Fecha del estudio distinta de la evaluación**: se permite (p. ej., ECG de la semana anterior),
  siempre que no sea futura.
- **Conexión perdida a mitad del guardado**: todo o nada; si la respuesta no llega, la app no supone
  éxito: muestra el error y, antes de reintentar, comprueba si la evaluación quedó guardada para no
  duplicarla.
- **Doble clic en Save**: solo se envía un guardado.
- **Servidor lento**: el guardado puede tardar varios segundos; el botón muestra "Saving…" y el
  asistente no permite editar mientras tanto.
- **Evaluaciones de otros sistemas**: la lista muestra solo evaluaciones registradas con el tipo de
  evaluación del proyecto; los encuentros de Synthea (consultas generales) no aparecen.
- **Dato ya anulado por otra persona**: al confirmar la anulación, se informa que ya estaba anulado y
  se quita de la vista.
- **Anular el último valor de un signo vital**: *Overview* pasa a mostrar el valor anterior o "Not
  recorded".
- **Anular datos de Synthea**: las condiciones y mediciones de los pacientes de ejemplo también se
  pueden anular; el recurso conserva todos sus demás elementos.
- **Paciente eliminado mientras el asistente está abierto**: el guardado falla con un mensaje claro y
  la opción de volver a la lista de pacientes.

## Requirements *(mandatory)*

### Functional Requirements

**Asistente de evaluación (US1)**

- **FR-001**: La ficha de un paciente activo DEBE ofrecer *New evaluation*, que abre un asistente con
  los pasos *Type & date*, *Vital signs*, *Laboratory*, *Scores*, *Studies* y *Review* (IA §5.7, sin
  el preview del semáforo). Los pacientes archivados NO DEBEN ofrecerlo.
- **FR-002**: El paso *Type & date* DEBE pedir el tipo de evaluación (obligatorio, uno de: Pre-employment,
  Periodic occupational, Surveillance, Sporadic exposure, Extreme altitude, Pre-exit, Acclimatization ·
  arrival, Acclimatization · 24 h, Acclimatization · 48 h), la fecha y hora (obligatoria, por
  defecto ahora, no futura) y el profesional en texto libre (obligatorio, hasta 100 caracteres).
- **FR-003**: Los pasos 2 a 5 DEBEN ser opcionales y DEBE poder navegarse entre todos los pasos sin
  perder lo ingresado. La evaluación DEBE tener al menos un dato de los pasos 2 a 5 para guardarse.
- **FR-004**: El paso *Vital signs* DEBE permitir ingresar PA (sistólica y diastólica juntas), FC, T°,
  FR, SpO₂, peso, talla e IMC, en las unidades fijas de la tabla de rangos (FR-008).
- **FR-005**: El IMC DEBE calcularse automáticamente (peso / talla², un decimal) cuando hay peso y
  talla, marcado "calculated", y DEBE poder sobrescribirse (D14). El cálculo DEBE reutilizar la regla
  pura existente del IMC.
- **FR-006**: El paso *Laboratory* DEBE permitir ingresar Hb, Hct, glicemia, creatinina, HbA1c,
  colesterol total, HDL, LDL y TG, cada uno con su unidad fija, y la fecha de toma de muestra (por
  defecto la fecha de la evaluación, no futura).
- **FR-007**: El paso *Scores* DEBE permitir ingresar Lake Louise (cuatro síntomas 0–3 —headache,
  gastrointestinal, fatigue, dizziness— y puntaje funcional opcional, versión 2018), PSQI global
  (entero 0–21) y Framingham (porcentaje 0–100, un decimal). El total de Lake Louise (0–12) DEBE
  calcularse como la suma de los cuatro síntomas y no es editable; es una excepción a D14 que el plan
  DEBE registrar en `docs/PLAN.md`.
- **FR-008**: Cada valor numérico DEBE validarse en dos niveles (no clínicos, solo para evitar errores
  de tipeo):
  - **Límite absoluto** (bloquea, mensaje "Not a valid value"): valor ≤ 0 en mediciones y
    resultados; porcentajes (SpO₂, Hct, HbA1c, Framingham) > 100; puntajes fuera de su escala (Lake
    Louise por síntoma 0–3, PSQI 0–21, enteros); sistólica ≤ diastólica.
  - **Rango plausible** (pide confirmar, mensaje "Unusual value (plausible range min–max unit)"): un
    valor dentro del límite absoluto pero fuera del rango de la tabla solo puede guardarse si el
    clínico marca *Confirm unusual value* en ese campo; *Review* lo muestra marcado.

  Rangos plausibles iniciales:

  | Dato | Unidad | Rango |
  |---|---|---|
  | PA sistólica / diastólica | mmHg | 50–300 / 20–200 |
  | FC | /min | 20–250 |
  | Temperatura | °C | 30–45 |
  | FR | /min | 4–80 |
  | SpO₂ | % | 50–100 |
  | Peso | kg | 20–300 |
  | Talla | cm | 100–230 |
  | IMC | kg/m² | 10–80 |
  | Hb | g/dL | 3–25 |
  | Hct | % | 10–75 |
  | Glicemia | mg/dL | 20–1000 |
  | Creatinina | mg/dL | 0.1–20 |
  | HbA1c | % | 3–20 |
  | Colesterol total | mg/dL | 50–600 |
  | HDL | mg/dL | 5–200 |
  | LDL | mg/dL | 10–500 |
  | TG | mg/dL | 10–5000 |
  | Lake Louise (síntoma / total) | puntaje | 0–3 / 0–12 |
  | PSQI global | puntaje | 0–21 |
  | Framingham | % | 0–100 |

- **FR-009**: El paso *Studies* DEBE permitir registrar ECG, radiografía de tórax y test de esfuerzo,
  cada uno con fecha (no futura), resultado (*Normal*, *Abnormal*, *Not specified*) y conclusión
  breve en texto (hasta 500 caracteres).
- **FR-010**: El paso *Review* DEBE mostrar todo lo ingresado agrupado por paso, con unidades legibles
  (DS36), permitir volver a cualquier paso y señalar el paso que tenga errores.
- **FR-011**: Guardar DEBE crear en **una sola operación todo o nada** la evaluación y todos sus datos
  (mediciones, resultados, puntajes y estudios), enlazados a la evaluación y al paciente. Si falla
  cualquier parte, NO DEBE quedar nada guardado.
- **FR-012**: Tras guardar, el sistema DEBE abrir el detalle de la evaluación con los datos devueltos
  por el servidor, actualizar *Overview* y la lista de evaluaciones con esa respuesta, sin volver a
  buscar (constitución VII), y mostrar "Evaluation saved".
- **FR-013**: Si el guardado falla, el sistema DEBE mostrar el error con *Retry*, conservar todo lo
  ingresado e impedir que un reintento duplique una evaluación que sí quedó guardada.
- **FR-014**: Salir del asistente con datos sin guardar DEBE pedir confirmación.

**Lista y detalle de evaluaciones (US2)**

- **FR-015**: La ficha DEBE tener una pestaña *Evaluations*, junto a *Overview*, con las evaluaciones
  del paciente registradas con el tipo de evaluación del proyecto, de la más reciente a la más
  antigua, cada una con tipo, fecha y profesional, y estado vacío "No evaluations recorded.".
- **FR-016**: El detalle de una evaluación DEBE mostrar su tipo, fecha y profesional y sus datos en
  los grupos *Vital signs*, *Laboratory*, *Scores* (Lake Louise con el detalle por síntoma) y
  *Studies* (resultado y conclusión), excluyendo los datos anulados.
- **FR-017**: La pestaña y el detalle DEBEN cargar cada grupo con su propio estado de carga, lenta,
  vacía y error con *Retry*, sin bloquear el encabezado del paciente (constitución VII).

**Condiciones y medicamentos (US3)**

- **FR-018**: *Active conditions* DEBE ofrecer *Add condition* en pacientes activos, con una lista
  cerrada de 12 condiciones codificadas en SNOMED CT (hypertension, diabetes mellitus, sleep apnea,
  pregnancy, heart failure, cardiac arrhythmia, epilepsy, HAPE, HACE, anemia, polycythemia, obesity),
  estado clínico (*Active*, *Recurrence*, *Remission*, *Resolved*; por defecto *Active*), estado de
  verificación (*Confirmed*, *Provisional*, *Unconfirmed*; por defecto *Confirmed*), fecha de inicio
  opcional (no futura) y nota opcional (hasta 500 caracteres).
- **FR-019**: *Pregnancy* NO DEBE ofrecerse a pacientes con sexo masculino registrado.
- **FR-020**: Agregar una condición que el paciente ya tiene activa con el mismo código DEBE advertir
  "Already recorded as active" y permitir cancelar o continuar.
- **FR-021**: *Active medications* DEBE ofrecer *Add medication* en pacientes activos, con la lista
  curada de fármacos agrupada por clase, cada uno codificado con RxNorm y ATC en el mismo concepto
  (D10), dosis opcional en texto (hasta 200 caracteres) y fecha de inicio (por defecto hoy, no
  futura). Se registra como declaración de uso activa.
- **FR-022**: Tras agregar una condición o un medicamento, la sección correspondiente DEBE mostrarlo
  de inmediato con los datos devueltos por el servidor, con la confirmación "Condition added" o
  "Medication added".

**Anulación (US4, D21)**

- **FR-023**: DEBE ofrecerse *Mark as entered in error* en: cada medición del historial de signos
  vitales, cada dato del detalle de una evaluación, cada condición y cada medicamento declarado, solo
  en pacientes activos, sin importar si el dato lo creó esta app u otro sistema (p. ej. Synthea). Las
  prescripciones NO DEBEN ofrecerlo.
- **FR-024**: El diálogo DEBE nombrar el dato (concepto, valor y fecha), exigir un motivo de la lista
  cerrada (*Wrong patient*, *Wrong value*, *Duplicate*, *Other*) y advertir que el dato queda en el
  historial del servidor pero deja de mostrarse y de usarse.
- **FR-025**: Anular DEBE marcar el dato original como *entered-in-error* (en su estado o, para las
  condiciones, en su estado de verificación), conservando todos sus demás elementos, y DEBE fallar
  sin cambios si el dato fue modificado desde que se cargó.
- **FR-026**: Cada anulación DEBE generar en la misma operación un registro de auditoría con la
  acción, el tipo e identificador del dato, el motivo y la fecha, sin nombre del paciente ni valores
  clínicos (constitución VI).
- **FR-026b**: El detalle de una evaluación de un paciente activo DEBE ofrecer *Mark evaluation as
  entered in error*: con el mismo diálogo y la misma lista de motivos, anula en **una sola operación
  todo o nada** la evaluación y todos sus datos vigentes (los ya anulados no se tocan), con un único
  registro de auditoría que identifica la evaluación y el número de datos anulados, sin datos
  clínicos ni nombre. Si alguno de los datos cambió desde que se cargó, NO DEBE anularse nada.
- **FR-027**: El dato anulado DEBE desaparecer de inmediato de *Overview*, del historial, de la lista
  de condiciones o medicamentos y del detalle de la evaluación, sin recargar. Una evaluación anulada
  DEBE desaparecer de la lista de evaluaciones.

**Codificación y datos (constitución II)**

- **FR-028**: Todo dato creado DEBE usar códigos estándar: LOINC para signos vitales, laboratorio,
  Framingham y estudios; SNOMED CT para condiciones y resultados de estudios; RxNorm + ATC para
  medicamentos; UCUM para unidades. Los signos vitales DEBEN cumplir el perfil Vital Signs de R4 (PA
  como panel con sistólica y diastólica; SpO₂ con su código principal y el adicional).
- **FR-029**: Lo que no tenga código estándar confirmado (tipos de evaluación, Lake Louise, PSQI y
  motivos de anulación) DEBE usar CodeSystems locales con URL canónica del proyecto, documentados en
  `docs/`.
- **FR-030**: Todo código nuevo DEBE agregarse al catálogo del proyecto y pasar `validate-codes`, que
  DEBE cubrir las listas SNOMED (condiciones y resultados), RxNorm y ATC (medicamentos) y los LOINC
  nuevos (Hct, estudios).
- **FR-031**: Antes de usarse en un formulario, DEBE confirmarse qué código de Framingham corresponde
  a la tabla que usa MINSAL; si no hay uno estándar que coincida, se usa un código local y se
  documenta.
- **FR-032**: Todo recurso creado DEBE llevar la etiqueta del proyecto (D20).

**Calidad**

- **FR-033**: La conversión de lo ingresado a datos clínicos (evaluación, mediciones, resultados,
  puntajes, estudios, condiciones, medicamentos, anulación y auditoría), la validación de rangos, el
  total de Lake Louise y el cálculo del IMC DEBEN ser funciones puras con tests table-driven,
  incluidos los bordes de cada rango (mínimo, máximo, justo fuera).
- **FR-034**: Esta spec NO DEBE degradar el Hito A: *Overview* conserva su comportamiento y sus
  tiempos (constitución I).
- **FR-035**: Los textos DEBEN estar en inglés, coincidir con las pantallas de Claude Design de esta
  spec y no asumir el género del paciente. Los formularios y diálogos DEBEN ser operables con teclado
  y tener nombres accesibles (WCAG 2.1 AA).

### Key Entities *(include if feature involves data)*

- **Evaluación**: una visita de evaluación del trabajador, con tipo (CodeSystem local), fecha y hora
  y profesional en texto. Agrupa todos los datos registrados en ella.
- **Medición de signo vital**: PA (sistólica y diastólica), FC, T°, FR, SpO₂, peso, talla o IMC, con
  valor, unidad, fecha y enlace a la evaluación. El IMC indica si fue calculado.
- **Resultado de laboratorio**: Hb, Hct, glicemia, creatinina, HbA1c, colesterol total, HDL, LDL o
  TG, con valor, unidad fija, fecha de muestra y enlace a la evaluación.
- **Puntaje**: Lake Louise (cuatro síntomas, total y funcional opcional), PSQI global o Framingham,
  ingresado por el clínico y enlazado a la evaluación.
- **Estudio**: ECG, radiografía de tórax o test de esfuerzo, con fecha, resultado codificado y
  conclusión en texto, enlazado a la evaluación.
- **Condición**: una de las 12 condiciones de la lista cerrada, con estados clínico y de
  verificación, inicio y nota.
- **Medicamento declarado**: un fármaco de la lista curada que el paciente declara usar, con dosis en
  texto y fecha de inicio.
- **Registro de auditoría de anulación**: acción, dato afectado (o evaluación y número de datos
  anulados), motivo y fecha, sin datos clínicos ni nombre.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una evaluación completa (tipo, 8 signos vitales, 9 exámenes, 3 puntajes y 3 estudios)
  se guarda en una sola operación y todos sus datos aparecen en el detalle; en *Overview*, los signos
  vitales muestran esos valores.
- **SC-002**: Con el guardado forzado a fallar, no queda ningún dato de la evaluación en el servidor
  y el asistente conserva el 100 % de lo ingresado.
- **SC-003**: Tras un guardado exitoso, el detalle de la evaluación se ve en menos de 2 s desde la
  respuesta del servidor, sin una búsqueda adicional.
- **SC-004**: Un clínico registra una evaluación periódica con signos vitales, Hb y un ECG en menos de
  3 minutos.
- **SC-005**: En pruebas con valores de tipeo típicos (un cero de más, coma mal puesta), el 100 % de
  los valores fuera del rango plausible se detecta antes de guardar (bloqueado o con confirmación
  explícita), y un valor extremo real confirmado se guarda sin tener que alterarlo.
- **SC-006**: `validate-codes` pasa con todos los códigos nuevos (condiciones, medicamentos, Hct,
  estudios y resultados) y no hay códigos clínicos en formularios fuera del catálogo.
- **SC-007**: Un dato anulado deja de verse en todas las vistas de inmediato y existe su registro de
  auditoría sin nombre del paciente ni valores.
- **SC-008**: Una condición o un medicamento agregado aparece en su sección en menos de 2 s desde la
  respuesta del servidor.
- **SC-009**: Los tiempos de *Overview* del Hito A no empeoran (el encabezado sigue apareciendo en
  menos de 2 s).

## Assumptions

- **Sin semáforo ni vigencia**: no se calcula ni se muestra aptitud, no se registra la decisión de
  aptitud y no se sugieren vencimientos; todo eso es de las Fases 6 y 7. Tras guardar se abre el
  detalle de la evaluación (la pestaña *Surveillance* aún no existe).
- **Sin edición de datos clínicos**: lo guardado no se edita; se corrige anulándolo y registrándolo
  de nuevo (D21). Una evaluación completa se puede anular de una vez (FR-026b).
- **Sin inscripción**: registrar evaluaciones no exige que el paciente esté inscrito en vigilancia
  (la inscripción es de la Fase 5). Sí exige que el paciente esté activo.
- **Profesional en texto**: no hay registro de profesionales ni login; el nombre se escribe a mano.
  Se puede prellenar con el último profesional usado en este navegador.
- **Medicamentos**: el clínico registra declaraciones de uso, no prescripciones. La lista curada sale
  del catálogo del proyecto (las clases de D10 más los fármacos presentes en los datos Synthea); el
  plan define los fármacos exactos.
- **Embarazo**: se oculta para sexo masculino registrado; para otros valores de sexo se ofrece.
- **Rangos de plausibilidad**: los de FR-008 son un punto de partida para detectar errores de tipeo,
  no valores clínicos; pueden ajustarse en el plan con justificación. La confirmación de un valor
  inusual no se guarda como dato clínico: solo habilita el guardado.
- **Unidades fijas**: no se ofrece conversión de unidades (p. ej. mmol/L); el clínico ingresa en la
  unidad indicada.
- **Datos de otros sistemas**: los datos Synthea pueden anularse igual que los propios; las
  prescripciones (MedicationRequest) de otros sistemas no, porque D21 no las incluye.
- **Diseño**: las pantallas (asistente, pestaña *Evaluations*, detalle, diálogos de agregar y anular)
  se diseñan en Claude Design después de esta spec y antes de `/speckit-plan` (decisión del
  responsable, 2026-12-01). Los textos de esta spec son provisionales hasta entonces.
- **Rendimiento**: el servidor tarda ~1 s por resultado devuelto en las búsquedas; el detalle de una
  evaluación puede tener más de 20 datos. El plan define cómo leerlos sin bloquear (patrón D23); tras
  guardar se usa la respuesta del servidor y no se busca.
- **Dependencias**: proxy y cliente FHIR con transacciones (specs 001–002), catálogo y
  `validate-codes` (spec 001), auditoría sin datos clínicos (spec 002), ficha con secciones e
  historial de signos vitales (spec 003), y la regla pura del IMC (spec 003).
