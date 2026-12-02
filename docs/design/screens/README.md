# Pantallas de Claude Design

> **Estado:** v1, generadas con Claude Design el 2026-11-30 a partir de `docs/DESIGN-SYSTEM.md`.
> *Home* y el header con *Home* se agregaron el 2026-12-01. Las pantallas de la **Fase 4 · spec 005**
> (registro de datos clínicos) se agregaron el 2026-12-01 y usan además `haws-p4.css`. Las de la
> **Fase 5 · spec 006** (exposición ocupacional e inscripción) se agregaron el 2026-12-01, junto con
> la puesta al día de *Review* y *Scores* de la Fase 4 a lo implementado.
> Las de la **Fase 7 · spec 008** (pestaña *Surveillance*: semáforo, decisión médica y exámenes) se
> agregaron el 2026-12-02.
> Las de la **Fase 7b · spec 009** (*Trends* en *Surveillance* y pestaña *Acclimatization*) se
> agregaron el 2026-12-02.
> **Previews en vivo:** canvas "HAWS · Hito A screens"
> <https://claude.ai/code/artifact/5289ce78-1a78-467e-97f1-45307209c7d1>.
> **Fuentes:** `source/` guarda una copia exacta de cada artboard (`*.dc.html`), el índice del
> canvas (`canvas.json`), los tokens como CSS (`haws-theme.css`), los estilos de los componentes de la
> Fase 4 (`haws-p4.css`) y el bundle de referencia
> (`ds/haws/components/`).

Los `.dc.html` no se abren solos en el navegador: necesitan el runtime de Claude Design
(`support.js`), que no forma parte del repositorio. Sirven como referencia exacta de estructura,
textos, datos de ejemplo y estilos. Para ver cómo se ven, usa el canvas. **Este README y las
fuentes del repositorio mandan**: si el canvas cambia, se actualizan aquí en el mismo commit.

Estas pantallas son **prototipos**, no código de la app: no usan Mantine ni datos FHIR reales. Cada
spec las traduce a componentes React + Mantine según `docs/design/components/` y `docs/design/theme.ts`.

## Inventario

| Pantalla | Archivo | Fase / spec | Estado que muestra |
| --- | --- | --- | --- |
| Header de la app (componente) | `AppHeader.dc.html` | Fase 0–1 · Fase 5 | Navegación Home · Patients · Worksites · About, activo marcado (DS57) |
| Home | `Home.dc.html` | Pantalla de inicio · Fase 5 | Saludo, accesos a Patients, New patient, Worksites y About, *Recently opened* y panel *Signed in as* |
| Lista de pacientes | `Main.dc.html` | Fase 1 · spec 002 | 10 pacientes, búsqueda, *Show archived*, paginación |
| Lista · sin resultados | `PatientsSearch.dc.html` | Fase 1 · spec 002 | Sin resultados, buscando (lento) y error con *Retry* |
| Nuevo paciente | `NewPatient.dc.html` | Fase 1 · spec 002 | Formulario con errores de validación |
| Editar paciente | `EditPatient.dc.html` | Fase 1 · spec 002 | Género *unknown* que obliga a elegir (D6) y conflicto de edición (HTTP 412) |
| Ficha · Overview | `PatientChart.dc.html` | Fase 2 · spec 003 | Signos vitales, condiciones activas, medicamentos activos, menú *More actions* abierto |
| Ficha · estados de sección | `PatientChartStates.dc.html` | Fase 2 · spec 003 | Cargando lento, error y vacío, cada sección por su cuenta |
| Ficha · archivado | `PatientChartArchived.dc.html` | Fase 1–2 | Banner de solo lectura, *Restore patient*, *Delete permanently* |
| Archivar paciente (diálogo) | `ArchiveDialog.dc.html` | Fase 1 · D21 | Motivo opcional |
| Eliminar definitivamente (diálogo) | `DeleteDialog.dc.html` | Fase 1 · D21 | Confirmar con el nombre, motivo obligatorio, aviso de `$expunge` |
| About | `About.dc.html` | Fase 3 | Propósito, disclaimer, datos sintéticos, normativa, servidor |

### Fase 4 · spec 005 (registro de datos clínicos)

| Pantalla | Archivo | Estado que muestra |
| --- | --- | --- |
| Hoja de componentes | `Phase4Components.dc.html` | Todos los componentes nuevos con sus estados (DS44–DS50) |
| Stepper (componente) | `Stepper.dc.html` | 6 pasos: actual, completado, con datos, sin datos, con error; compacto bajo 768 px |
| Encabezado de ficha + pestañas (componente) | `ChartHeader.dc.html` | `PatientHeader` con *New evaluation*; pestañas *Overview* · *Evaluations* |
| Pie del asistente (componente) | `WizardFooter.dc.html` | *Cancel* · *Back* · *Next* / *Save evaluation*, guardando y bloqueado con motivo |
| Toast (componente) | `Toast.dc.html` | Confirmación abajo a la derecha |
| Campo numérico con unidad | `NumberField.dc.html` | Normal, error, valor inusual, inusual confirmado; tamaños `md` y `lg` |
| Presión arterial | `BPField.dc.html` | Sistólica / diastólica con un solo sufijo `mmHg`; error si falta una |
| Campo calculado | `CalcField.dc.html` | IMC "calculated" de solo lectura; *Override* → "entered manually" + *Recalculate* |
| Puntaje 0–3 | `ScoreSegment.dc.html` | Control segmentado con la descripción del nivel elegido |
| Resultado de estudio | `ResultSegment.dc.html` | *Normal* / *Abnormal* / *Not specified* |
| Fecha y hora | `DateTimeField.dc.html` | Fecha con hora o solo fecha; error "Cannot be in the future." |
| Área de texto | `TextareaField.dc.html` | Contador de caracteres y nota |
| Grupo de radios | `RadioGroupField.dc.html` | En fila o en columna |
| Select agrupado con búsqueda | `MedicationSelect.dc.html` | Lista flotante de medicamentos por clase |
| Ficha · Overview con datos nuevos | `ChartOverviewEvaluations.dc.html` | *New evaluation*, *Add condition*, *Add medication*, menú *Mark as entered in error*; prescripción sin menú |
| Historial de un signo vital | `VitalSignHistory.dc.html` | Presión arterial, de la más reciente a la más antigua, con origen y menú por medición |
| Pestaña *Evaluations* | `EvaluationsTab.dc.html` | 2 evaluaciones (fecha, tipo, profesional, *Open*) |
| Pestaña *Evaluations* · vacía | `EvaluationsTabEmpty.dc.html` | "No evaluations recorded." + *New evaluation* |
| Asistente · Type & date | `EvaluationWizardType.dc.html` | Tipo, fecha y hora, profesional prellenado |
| Asistente · Type & date con errores | `EvaluationWizardTypeErrors.dc.html` | Alerta "Complete 2 required fields" y errores por campo |
| Asistente · Vital signs | `EvaluationWizardVitals.dc.html` | Campos grandes; IMC 26.1 calculado |
| Asistente · Vital signs con error | `EvaluationWizardVitalsError.dc.html` | Sistólica sin diastólica |
| Asistente · Laboratory | `EvaluationWizardLab.dc.html` | Fecha de muestra; grupos *Blood count*, *Metabolic*, *Lipids* |
| Asistente · Laboratory con validación | `EvaluationWizardLabValidation.dc.html` | Hb 26 inusual (pide confirmar) y glucosa 0 inválida |
| Asistente · Scores | `EvaluationWizardScores.dc.html` | Lake Louise con total "1 / 12" de solo lectura, PSQI, Framingham |
| Asistente · Studies | `EvaluationWizardStudies.dc.html` | ECG normal, Rx sin datos, test de esfuerzo anormal sin conclusión (aviso) |
| Asistente · Review | `EvaluationWizardReview.dc.html` | Resumen por paso con *Edit*, "confirmed unusual value", "Nothing recorded" |
| Asistente · estados de Review | `EvaluationWizardReviewStates.dc.html` | A: paso con errores · B: solo tipo y fecha · C: guardando · D: error al guardar con *Retry* |
| Descartar evaluación (diálogo) | `DiscardEvaluationDialog.dc.html` | *Keep editing* / *Discard evaluation* |
| Detalle de evaluación | `EvaluationDetail.dc.html` | Grupos con valores, menú por dato, *Mark evaluation as entered in error*, toast "Evaluation saved" |
| Detalle · estados por grupo | `EvaluationDetailStates.dc.html` | Cargando, cargando lento, vacío y error, cada grupo por su cuenta |
| Agregar condición (diálogo) | `AddConditionDialog.dc.html` | Lista cerrada sin *Pregnancy* (paciente masculino), estados, inicio y nota |
| Agregar condición · ya activa (diálogo) | `AddConditionDuplicateDialog.dc.html` | Alerta "Already recorded as active" y *Add condition anyway* |
| Agregar medicamento (diálogo) | `AddMedicationDialog.dc.html` | Select agrupado abierto, dosis, inicio; "Saved as Reported (MedicationStatement)." |
| Anular un dato (diálogo) | `MarkEnteredInErrorDialog.dc.html` | Dato nombrado, motivo obligatorio, aviso de que queda en el historial |
| Anular la evaluación (diálogo) | `MarkEvaluationEnteredInErrorDialog.dc.html` | "This evaluation and its 14 records will be marked", todo o nada |
| Anular · conflicto (diálogo) | `MarkEnteredInErrorConflictDialog.dc.html` | "Someone else changed this record" con *Reload* |
| Asistente · Scores sin datos para Framingham | `EvaluationWizardScoresMissing.dc.html` | "To suggest a value, the app needs: …" con el paso donde falta cada dato |

`EvaluationWizardReview`, `EvaluationWizardReviewStates` y `EvaluationWizardScores` se actualizaron el
2026-12-01 a lo implementado en la spec 005 (tiles compactos, *Smoking status*, Framingham sugerido).

### Fase 5 · spec 006 (exposición ocupacional e inscripción)

| Pantalla | Archivo | Estado que muestra |
| --- | --- | --- |
| Encabezado de ficha (componente, actualizado) | `ChartHeader.dc.html` | Variantes: no inscrito, *Enroll* deshabilitado, inscrito en Cerro Alto y en Cumbre Andina (extrema) |
| Select de faena (componente) | `WorksiteSelect.dc.html` | Cada opción con altitud y mandante; la faena extrema marcada |
| Toast (componente, actualizado) | `Toast.dc.html` | Agrega "Enrolled in surveillance", "Worksite changed", "Exposure ended" |
| Ficha · no inscrito | `ChartNotEnrolled.dc.html` | Sección *Occupational exposure* con *Enroll in surveillance* e historial con una asignación terminada |
| Ficha · inscrito | `ChartEnrolled.dc.html` | Asignación vigente, *Change worksite* · *End exposure*, historial, toast |
| Ficha · inscrito en altitud extrema | `ChartEnrolledExtreme.dc.html` | Alerta SEREMI en la sección, badge *Extreme altitude*, historial de 3 asignaciones |
| Sección · estados | `ExposureSectionStates.dc.html` | *Enroll* deshabilitado (menor, sin fecha de nacimiento), vacío, cargando lento, error, más de una asignación abierta |
| Inscribir (diálogo) | `EnrollDialog.dc.html` | Faena → empleador → turno → tipo de exposición → cargo → inicio |
| Inscribir · sin RUT | `EnrollDialogNoRut.dc.html` | Campo RUT primero, "Required to enroll. Saved to the patient record." |
| Inscribir · altitud extrema | `EnrollDialogExtreme.dc.html` | Alerta "Verify SEREMI authorization (MINSAL responsibility)", no bloquea |
| Inscribir · errores | `EnrollDialogErrors.dc.html` | RUT de otro paciente (con *Open chart*) y menor de 18 en la fecha de inicio |
| Inscribir · conflicto | `EnrollDialogConflict.dc.html` | "Someone else changed this patient" con *Reload*, conserva lo ingresado |
| Cambiar de faena (diálogo) | `ChangeWorksiteDialog.dc.html` | Asignación actual resumida, campos nuevos y *Change date* |
| Cambiar de faena · error | `ChangeWorksiteDialogError.dc.html` | Fecha anterior al inicio de la asignación vigente |
| Terminar exposición (diálogo) | `EndExposureDialog.dc.html` | *End date* y confirmación, botón `danger-outline` |
| Lista · columna Surveillance | `PatientsSurveillance.dc.html` | Faena y altitud, marca extrema, "Not enrolled", dos celdas cargando |
| Lista · Surveillance no disponible | `PatientsSurveillanceError.dc.html` | Una alerta sobre la tabla con *Retry* y "Unavailable" por celda |
| Worksites | `Worksites.dc.html` | 4 faenas con altitud, mandante e inscritos (conteos cargando por su cuenta) |
| Worksites · vacío | `WorksitesEmpty.dc.html` | "No worksites loaded yet." |
| Detalle de faena | `WorksiteDetail.dc.html` | Datos, coordenadas en texto y 3 inscritos con enlace a la ficha |
| Detalle de faena · sin inscritos | `WorksiteDetailEmpty.dc.html` | "No patients enrolled at this worksite." |

### Fase 7 · spec 008 (pestaña Surveillance)

| Pantalla | Archivo | Estado que muestra |
| --- | --- | --- |
| Encabezado de ficha (componente, actualizado) | `ChartHeader.dc.html` | Tres pestañas *Overview · Surveillance · Evaluations*, punto de color del semáforo en *Surveillance*, pacientes Rodrigo, Camila y Valentina, faena Pampa Norte |
| Toast (componente, actualizado) | `Toast.dc.html` | Agrega "Fitness decision recorded" |
| Semáforo (componente) | `FitnessPanel.dc.html` | Rojo, amarillo extremo, verde, sin datos, calculando, error; variante compacta |
| Decisión médica (componente) | `DecisionCard.dc.html` | Con restricciones e historial, vencida, sin vigencia, archivado, sin decisión; menú abierto |
| Tabla de exámenes (componente) | `ExamsTable.dc.html` | Rodrigo, extremo, verde, vencidos, por vencer, sin datos |
| Surveillance · rojo | `SurveillanceRed.dc.html` | Rodrigo en Cerro Alto 4,200 m: polycythemia, decisión *Fit with restrictions* anterior a la última evaluación |
| Surveillance · amarillo extremo | `SurveillanceExtreme.dc.html` | Valentina en Cumbre Andina 5,520 m: 3 razones, alerta SEREMI, decisión vencida que difiere del semáforo, test de esfuerzo *Required* |
| Surveillance · verde | `SurveillanceGreen.dc.html` | Camila en Pampa Norte 3,100 m: "No contraindications found", decisión *Fit* vigente |
| Surveillance · no inscrito | `SurveillanceNotEnrolled.dc.html` | Estado vacío con *Enroll in surveillance* |
| Overview · semáforo compacto | `ChartEnrolledWithLight.dc.html` | "Contraindication found · 1 reason" con *View surveillance* bajo el encabezado |
| Semáforo · estados | `SurveillanceLightStates.dc.html` | Calculando y error sin color, inscrito sin datos, compactos |
| Decisión · estados | `DecisionCardStates.dc.html` | Las 5 variantes de la tarjeta y la tabla con *Expired* y *Due soon* |
| Registrar decisión (diálogo) | `RecordDecisionDialog.dc.html` | Semáforo de referencia, decisión, restricciones, fecha, *Recorded by*, notas |
| Registrar · sin restricción | `RecordDecisionDialogErrors.dc.html` | "Select at least one restriction." |
| Registrar · Other sin texto | `RecordDecisionDialogErrorsOther.dc.html` | Campo "Describe the restriction" con "Describe the reason." |
| Registrar · sin examen vigente | `RecordDecisionDialogNoExam.dc.html` | Alerta "No valid occupational exam": se guarda sin vencimiento |
| Registrar · difiere del semáforo | `RecordDecisionDialogDiffers.dc.html` | *Fit* con semáforo rojo: alerta que no bloquea y "Valid until 1 Dec 2028 (occupational exam)" |

### Fase 7b · spec 009 (tendencias y aclimatación)

| Pantalla | Archivo | Estado que muestra |
| --- | --- | --- |
| Encabezado de ficha (componente, actualizado) | `ChartHeader.dc.html` | Cuatro pestañas *Overview · Surveillance · Acclimatization · Evaluations*; indicador de alerta con ícono `octagon-x` en *Acclimatization* |
| Tendencias (componente) | `TrendCard.dc.html` | Filas de resumen colapsables (Hb, PA, IMC, SpO₂); gráfico, resumen y tabla de cada tema; cargando, error, sin datos, un punto, sexo desconocido, mujer |
| Surveillance · Trends con Hb abierta | `SurveillanceTrends.dc.html` | Rodrigo: *Trends* al final de la pestaña, Hb 17.2 → 18.0 → 18.9 cruzando 18.5 |
| Trends · colapsado y otros temas | `TrendVariants.dc.html` | Todo colapsado (sin series pedidas); PA con 139/89 y "last 20 measurements"; IMC con 30 y 35; SpO₂ sin cortes |
| Trends · estados | `TrendStates.dc.html` | Cargando y error de una sola serie, tema sin datos (no se abre), un punto, sexo desconocido, mujer con 17.5 y 11 |
| Trends · mobile | `TrendsMobile.dc.html` | 375 px: filas apiladas y Hb abierta con los cortes explicados en texto |
| Acclimatization · Valentina | `AcclimatizationValentina.dc.html` | Subida a Cumbre Andina como tabla *Arrival · 24 h · 48 h*, alerta "Descend or treat" a las 24 h, subida anterior colapsada |
| Acclimatization · estados | `AcclimatizationStates.dc.html` | Indicador en la pestaña, dos controles que cumplen la regla, datos incompletos, total 6 sin alerta, cargando, error, vacío, no inscrito (elegible o no), archivado |
| Acclimatization · mobile | `AcclimatizationMobile.dc.html` | 375 px: una tarjeta por control, la subida anterior colapsada |

## Decisiones nuevas que aparecen en las pantallas

Complementan DS1–DS20 de `docs/DESIGN-SYSTEM.md`.

| # | Pantalla | Decisión |
| --- | --- | --- |
| DS21 | Header | En el Hito A la navegación es **Patients · About** (reemplazado por DS38). *Worksites* se agrega con el Hito B. A la derecha, *"Synthetic data · FHIR R4"* |
| DS22 | Todas | Breadcrumb bajo el header en formularios y ficha: `Patients / <nombre> / Edit` |
| DS23 | Lista | Encabezado con `h1` "Patients", una línea de resumen ("10 active patients on the FHIR server. Archived patients are hidden.") y **New patient** (`filled`) a la derecha. Búsqueda "Search by name" y switch *Show archived* en la misma fila |
| DS24 | Lista | Columnas: Name (link + RUT en mono debajo, o "No RUT"), Gender, Birth date (edad), Surveillance ("Not enrolled" en el Hito A) y un botón `dots` *More actions* por fila. Paginación *Previous* / *Next* con "Showing 1–10 · 20 per page" |
| DS25 | Lista | Búsqueda en curso: barra de progreso fina + skeleton, manteniendo los resultados anteriores. Sin resultados: mensaje con el término buscado, sugerencias y **New patient** (`default`) |
| DS26 | Formularios | Ancho máx. 760 px. Una tarjeta con secciones separadas por borde y título `overline`: *Identity*, *Contact* y (al editar) *Record*. Pie en `surface-muted` con *Cancel* + botón principal (*Save patient* / *Save changes*) |
| DS27 | Formularios | Género con radios *Male* / *Female* (D6). Fecha de nacimiento como texto con ayuda "Day, month and year, e.g. 3 Mar 1988." Aviso en el pie: si el RUT ya existe se ofrece el registro existente |
| DS28 | Editar | Sección *Record* con el FHIR id de solo lectura y la nota de que se conservan los identificadores y extensiones que la app no maneja (constitución II). Conflicto de edición (412): alerta `review` "Someone else changed this patient" con **Reload latest version** |
| DS29 | Ficha | En el Hito A solo existe la pestaña *Overview*. Vital signs a todo el ancho (grilla de 4 tiles); debajo, Active conditions y Active medications en dos columnas |
| DS30 | Ficha | Condiciones: hallazgos en un bloque colapsable "Findings (n) · not diseases" (D11). Medicamentos: se indica el origen, "Prescription (MedicationRequest)" o "Reported (MedicationStatement)" (D10). El IMC dice "calculated from weight and height" (D14) |
| DS31 | Ficha | Menú *More actions*: *Archive patient* y *Delete permanently* deshabilitado con la explicación "Archive the patient first." (D21) |
| DS32 | Archivado | Alerta `neutral` "This patient is archived" con fecha, hora y motivo; la ficha es de solo lectura. Acciones: **Restore patient** y **Delete permanently** (`danger-outline`) |
| DS33 | Eliminar | Diálogo: alerta "This cannot be undone" con qué se borra y qué queda (AuditEvent sin datos clínicos ni nombre); escribir el nombre completo; motivo obligatorio (*Duplicate record*, *Created in error*, *Data subject request*, *Other* con detalle); alerta informativa de que el servidor no soporta `$expunge` |
| DS34 | About | Secciones: propósito, *Decision support only*, *Synthetic data only*, qué hace esta versión, referencias normativas (Ley 16.744, DS 594/1999 mod. DS 28/2012, guía MINSAL 2013, Ley 21.668 y CL Core) y servidor/rendimiento. Pie con la versión (ver DS37) |
| DS35 | Eliminar | Los textos de la UI no asumen el género del paciente: "every record linked to this patient" |
| DS36 | Ficha | Las unidades se muestran en su forma legible y se guardan en UCUM: temperatura `°C` en pantalla, `Cel` en el recurso. Los demás códigos UCUM que ya son legibles (`mmHg`, `kg`, `%`) se muestran tal cual |
| DS37 | About | No se muestra la URL del servidor FHIR (constitución III). El pie dice "Version [VERSION] · FHIR R4 (4.0.1) · HAPI FHIR server via the app proxy" |
| DS38 | Header | La navegación pasa a **Home · Patients · About**. El nombre de la app enlaza a *Home*, no a la lista |
| DS39 | Home | Es la pantalla al iniciar la app (`/`). Saludo `h1` con el nombre del profesional y la fecha + "Choose where to start." |
| DS40 | Home | Grilla de 2 columnas con cuatro bloques: tarjeta **Patients** (icono `search`, descripción y conteo de pacientes activos), atajo **New patient** en `primary` (lleno), *Recently opened* (los 3 últimos pacientes abiertos, con RUT y fecha, y enlace *All patients*) y tarjeta **About** ("Synthetic data only · FHIR R4") |
| DS41 | Home | Columna lateral *Signed in as*: avatar con iniciales, nombre, rol, clínica, faena y altitud, RUT, email, inicio de sesión, badges *Clinician* y *High-altitude program*, botón *Sign out*; debajo, alerta `info` "Decision support only" |
| DS42 | Ficha | Las pestañas pasan a ser **Overview · Evaluations** (reemplaza DS29 en ese punto). El encabezado del paciente lleva **New evaluation** (`filled`) junto a *Edit* y *More actions* |
| DS43 | Asistente | Página propia `/patients/:id/evaluations/new` con breadcrumb `Patients / <nombre> / New evaluation`, una línea de ayuda ("Only Type & date is required…"), el stepper y un pie fijo. Los pasos son enlaces: se puede saltar a cualquiera |
| DS44 | Stepper | Cinco estados: actual (petrol lleno), completado (check), con datos (número teñido + "7 values"), sin datos ("No data") y con error (contorno rojo + "1 issue"). El último paso dice "Check and save". Bajo 768 px se reduce a "Step 2 of 6" |
| DS45 | Pie del asistente | *Cancel* a la izquierda; *Back* y *Next* a la derecha; en *Review*, *Save evaluation*. Guardando: "Saving…" deshabilitado y la nota "Saving can take up to 40 s. Keep this page open."; bloqueado: botón deshabilitado con el motivo al lado |
| DS46 | Validación | Dos niveles en el campo: error en rojo "Not a valid value. Must be …" (bloquea); valor inusual en ámbar "Unusual value (plausible range min–max unit)." con la casilla *Confirm unusual value*. Una vez confirmado, *Review* lo marca "confirmed unusual value". Un paso con errores muestra arriba una alerta `unfit` con cuántos campos faltan |
| DS47 | Campos | Unidad fija como sufijo gris dentro del campo. En *Vital signs* los campos son grandes (`lg`, cifra de 22 px); en *Laboratory* y *Scores*, tamaño normal, agrupados con `overline` (*Blood count*, *Metabolic*, *Lipids*). La PA va en un solo campo con `/` |
| DS48 | IMC | Calculado: solo lectura, fondo `surface-muted`, etiqueta "calculated" y acción *Override*. Sobrescrito: etiqueta "entered manually", "Calculated value: 26.1 kg/m²" y *Recalculate* |
| DS49 | Scores | Lake Louise con control segmentado 0–3 por síntoma y la descripción del nivel elegido debajo ("1 · Mild headache"). Total "1 / 12" de solo lectura en la cabecera del bloque. El puntaje funcional dice "Not answered · Not added to the total" |
| DS50 | Studies | Un bloque por estudio con fecha, resultado segmentado y conclusión. Si el resultado es *Abnormal* sin conclusión, la nota pasa a ámbar: "A conclusion is recommended because the result is abnormal." Un estudio sin fecha ni resultado no se registra |
| DS51 | Review | Encabezado con tipo, fecha y profesional + *Edit*. Una tarjeta por grupo con *Edit* y **tiles compactos** (etiqueta, valor grande, unidad, nota "confirmed unusual" / "calculated" / "entered manually"); los campos vacíos se ocultan y un grupo sin datos dice "Nothing recorded". *Vital signs* a todo el ancho; *Laboratory* y *Scores* en dos columnas; Lake Louise en un tile ancho con el detalle. Guardando: alerta `info` y pasos no editables. Error: alerta `unfit` "Nothing was saved" con *Retry* (actualizado 2026-12-01 a lo implementado) |
| DS52 | Evaluaciones | La pestaña es una tabla con fecha y hora, tipo, profesional y *Open*, de la más reciente a la más antigua, con el conteo arriba. El detalle tiene breadcrumb `Patients / <nombre> / Evaluations / <tipo>`, encabezado con tipo, fecha, profesional, paciente y el id del Encounter en mono, y la acción **Mark evaluation as entered in error** (`danger-outline`) |
| DS53 | Anulación | Cada dato anulable tiene un botón `dots` con el menú *Mark as entered in error*. Las prescripciones no lo tienen y la sección lo explica: "Prescriptions come from the prescribing system and cannot be marked as entered in error here." Las condiciones agregadas en la app dicen "added in this app" |
| DS54 | Diálogos | Anular: nombra el dato ("Hemoglobin 17.2 g/dL · 1 Dec 2026, 09:40") y su contexto, motivos en radios en columna, alerta `neutral` "The record stays in the server history". Anular la evaluación: alerta `unfit` con el número de datos por grupo. Condición duplicada: alerta `review` y el botón cambia a *Add condition anyway* |
| DS55 | Historial | El historial de un signo vital se abre bajo los tiles con el código LOINC, de la medición más reciente a la más antigua; cada fila indica el origen (tipo de evaluación y profesional, o "Imported record") |
| DS56 | Toasts | Abajo a la derecha, `shadow-xl`, uno a la vez, con ícono de check: "Evaluation saved", "Condition added", "Medication added", "Marked as entered in error" |
| DS57 | Header y Home | La navegación pasa a **Home · Patients · Worksites · About** (reemplaza DS38). La Home suma una tarjeta *Worksites* (ícono `mountain`, número de faenas y de inscritos) |
| DS58 | Ficha | El encabezado muestra "Not enrolled" o el badge `neutral` con ícono `mountain` "Enrolled · <faena> · <altitud> m"; si la faena es extrema, un segundo badge `review` **Extreme altitude**. *Enroll in surveillance* va como `default` en el encabezado (*New evaluation* sigue como botón principal) y como `filled` en la sección |
| DS59 | Sección *Occupational exposure* | Va en *Overview*, antes de los signos vitales. No inscrito: "Not enrolled in high-altitude surveillance." + *Enroll in surveillance*. Inscrito: *Change worksite* y *End exposure* en la cabecera (`subtle`), *Current assignment* en una lista de 4 columnas (employer con "· Contractor/Principal", worksite, altitude, principal company, shift, exposure type, job title, since) y *Assignment history* en tabla (worksite, altitude, period, status *Current* / *Ended*) |
| DS60 | *Enroll* deshabilitado | En la sección, el motivo va como texto: "Only adults (18 or older) can be enrolled." o "Add the birth date to enroll." con enlace *Edit patient*. En el encabezado, el botón deshabilitado lleva el motivo como tooltip |
| DS61 | Altitud extrema | En la ficha, alerta `review` con ícono `mountain` "Extreme altitude (5,520 m)" + "Verify SEREMI authorization (MINSAL responsibility)." En el diálogo, la misma alerta explica que se puede inscribir y que la autorización se verifica fuera de la app. Nunca bloquea |
| DS62 | Diálogos de inscripción | Subtítulo con nombre y fecha de nacimiento del paciente. Orden: (RUT si falta) → worksite (select con altitud y mandante) → employer (lista única alfabética con "· Principal" / "· Contractor") → shift y exposure type en radios → job title con contador → start date. *Change worksite* y *End exposure* resumen arriba la asignación actual y explican que queda en el historial |
| DS63 | Lista de pacientes | Columna *Surveillance* con badge `neutral` `mountain` "<faena> · <altitud> m", más el badge *Extreme altitude* si corresponde, o "Not enrolled"; skeleton por celda. Si la consulta falla: una alerta `unfit` sobre la tabla con *Retry* y "Unavailable" en cada celda |
| DS64 | Worksites | Tabla de solo lectura (worksite, altitude, principal company, enrolled) con la nota "Enrolled counts load separately." La faena extrema lleva el badge y "Verify SEREMI authorization". El detalle tiene breadcrumb `Worksites / <faena>`, datos en lista (con coordenadas en texto, sin mapa) y la tabla de inscritos con enlace a la ficha |
| DS65 | Más de una asignación abierta | Alerta `review` "Open period" sobre el historial y badge "Open period" en cada asignación sin fin; la más reciente se muestra como vigente |
| DS66 | Pestañas de la ficha | *Overview · Surveillance · Evaluations*. La pestaña *Surveillance* lleva un punto con el color del semáforo y su etiqueta oculta para lectores de pantalla. Dentro de *Surveillance*, la acción principal es *Record fitness decision* y *New evaluation* pasa a `default` |
| DS67 | Disposición de *Surveillance* | Dos columnas arriba: semáforo a la izquierda (con la alerta SEREMI debajo si la faena es extrema) y decisión a la derecha. Debajo, *Current exposure* compacta (worksite, altitude, employer, shift, exposure type; *Change worksite* `subtle`) y la tabla *Exams* |
| DS68 | Semáforo completo | Ícono de 24 px + etiqueta + "Computed <fecha, hora> from the latest data · not stored · <n> reasons" + "Evaluated on recorded conditions". Cada razón es un `details` con ícono por nivel (la primera abierta) y una lista *Value / Date / Source / Classification*; *Open evaluation* cuando el dato viene de una evaluación. En verde: "All rules were checked against the latest data. Lake Louise scores are not part of the fitness light." Pie fijo con el disclaimer |
| DS69 | Semáforo sin resultado | Clase `p4-fl-neutral` (borde y superficie neutros, sin color clínico). Calculando: spinner + "Computing fitness light…" + "The rest of the tab is already available." Error: ícono `info-circle` + "Could not compute the fitness light" + "No color is shown." + *Retry* |
| DS70 | Semáforo compacto | Ícono + etiqueta + "· <n> reasons" + *View surveillance*, con el disclaimer debajo. Va bajo el encabezado en *Overview* (solo inscritos) y, sin enlace, como referencia en el diálogo de decisión |
| DS71 | Tarjeta de decisión | Sobria (DS9): overline "Physician decision" con menú *Mark as entered in error*; marcador cuadrado (`fit` para *Fit*, `review` para *Fit with restrictions*, `unfit` para las no aptitudes) + etiqueta; vigencia a la derecha ("Valid until …" atenuado, "Expired on …" en `error-text`, "No expiry date"); "Decided on …"; restricciones como badges `neutral`; notas; notas del sistema con ícono `info`; "Recorded by …"; *Previous decisions (n)* colapsable con decisión · fecha · quién. Sin decisión: "No fitness decision recorded." y el botón. Archivado: sin menú ni botón |
| DS72 | Tabla *Exams* | Columnas *Exam · Date · Result / value · Valid until · Status*; subtítulo por fila (tipo de examen, "Older than 5 years", "Required above 5,500 m"). Estado como badge: *Valid* `fit`, *Due soon* `review`, *Expired* `unfit`, *Required* `review` (test de esfuerzo en faena extrema); el resto "—" con `aria-label` "Not applicable". Nota en el encabezado: "Status applies to the occupational exam and the chest X-ray" |
| DS73 | Diálogo *Record fitness decision* | Subtítulo paciente · faena · altitud; semáforo compacto de referencia; *Decision* en radios en columna; casillas de restricción al elegir *Fit with restrictions*; *Date* solo fecha ("Defaults to today."); *Recorded by* obligatorio, prellenado con el último profesional del navegador; *Notes* opcional con contador de 500. Alertas `review` que no bloquean: "No valid occupational exam" y "This decision differs from the fitness light". Línea "Valid until <fecha> (occupational exam)" |
| DS74 | *Surveillance* sin inscripción | Tarjeta vacía centrada con ícono `mountain`, "Surveillance applies to enrolled patients.", "Enroll the patient to see the fitness light, the physician decision and the exams." y *Enroll in surveillance* `filled` |
| DS75 | *Trends* colapsado | Tarjeta *Trends* al final de *Surveillance* con la nota "Open a topic to load its chart. Trends do not change the fitness light." Encabezado de columnas *Topic · Last value · Date · Measurements · Cut-off* y una fila-botón por tema (`aria-expanded`); la marca de corte va con ícono y texto ("Above 18.5"). Un tema sin mediciones queda deshabilitado con "No hemoglobin recorded". Solo se pide la serie al abrir su fila |
| DS76 | Gráfico de tendencia | Se abre bajo su fila: resumen en texto arriba ("Last 18.9 g/dL on 1 Dec 2026 · 3 measurements · crossed the polycythemia cut-off"), línea `chart-series-1` (PA: sistólica y diastólica), cortes punteados `chart-cutoff` con la etiqueta al final, sin leyenda. El punto fuera de rango usa un rombo con la etiqueta "Above 18.5"; el tooltip muestra fecha, valor, tipo de evaluación y fuente. "Show data table" abre la tabla con una columna *Note* (◆ Above …, calculated) |
| DS77 | Estados de una serie | Solo la fila abierta muestra su estado: "Loading this series only." (y "Still loading" pasado un rato), error "did not respond" con *Retry* y "The other topics are not affected." Un punto: mismos ejes y "One measurement: no trend yet". Sexo desconocido: sin cortes, con "Cut-offs depend on sex" y *Edit patient* |
| DS78 | Tabla de aclimatación | Una tarjeta por subida, titulada "<faena> · <altitud> · from <fecha>" con *New acclimatization control*. Tabla con columnas *Arrival · 24 h · 48 h* (fecha y hora en el encabezado) y filas *Alert*, SpO₂, PA, los 4 síntomas, *Lake Louise total* ("n / 12"), *Functional score* ("Not added to the total") y *Recorded by*. Nota fija "Acclimatization does not change the fitness light." Las subidas anteriores van bajo *Previous ascents* como `details` colapsado con la cantidad de controles |
| DS79 | Alerta de descenso | Caja `unfit` con ícono `octagon-x`: "**Descend or treat** · 3 points in headache · Total 7 above 6", en la fila *Alert* del control. Un síntoma en 3 y un total > 6 se marcan en `error-text` con ícono. Si dos controles cumplen la regla, solo el más reciente muestra la alerta y los demás conservan las marcas. La pestaña lleva el ícono rojo cuando el último control de la subida más reciente tiene la alerta |
| DS80 | Datos incompletos | Sin llegada: columna "Not recorded" con "No arrival control"; síntomas sin registrar "Not recorded"; total "Incomplete" con la explicación; control sin Lake Louise solo con SpO₂ y PA. No inscrito: "Acclimatization applies to enrolled patients." con *Enroll in surveillance* o el motivo. Archivado: sin botón y con "The patient is archived. Controls are read-only." |

## Observaciones pendientes

- **Fase 7b** (spec 009, revisar antes de `/speckit-plan`):
  - **Orden en mobile**: la vista de 375 px apila los controles del más nuevo al más antiguo
    (48 h → 24 h → Arrival); la FR-010 pide llegada → 24 h → 48 h dentro de cada subida, como en la
    tabla de escritorio.
  - **Fuente de los datos**: el tooltip de PA dice "Imported record"; la Fase 7 usa *Sample data*
    (y *Recorded in this app*). Hay que usar los mismos textos.
  - **Mensajes de carga**: "FHIR searches can take up to 40 s" y "The FHIR server did not respond"
    nombran el servidor; conviene un texto clínico ("This can take up to 40 s", "Could not load
    this trend").
  - **Datos de ejemplo**: la subida anterior es "Salar Blanco · 3,800 m" en un artboard y "Cerro Alto ·
    4,200 m" en otro. El estado "Total 6 without alert" muestra *New acclimatization control* en una
    subida que no es la más reciente; el botón va solo en la subida en curso.
  - Rodrigo aparece con 34 mediciones de PA (ejemplo de "last 20"); en el seed tiene pocas, así que
    la prueba de ese caso necesita un paciente de Synthea.

- **Fase 7** (spec 008, por resolver antes de `/speckit-plan`):
  - **Recorded by**: el diseño lo incluye (obligatorio y prellenado), pero la FR-008 de la spec no.
    Hay que agregarlo a la spec o sacarlo del diseño. `FitnessDecision.md` también debe ponerse al
    día: restricciones como etiquetas e historial dentro de *Surveillance*.
  - **Other**: el diseño agrega un campo propio "Describe the restriction"; la spec dice que
    *Other* exige las notas. Hay que elegir uno de los dos.
  - **Punto de color en la pestaña**: solo es color a la vista (la etiqueta está oculta), lo que
    choca con DS4. Conviene usar el ícono del nivel o quitar el punto.
  - **Vigencia en el diálogo**: con *Fit with restrictions* el diálogo principal no muestra la línea
    "Valid until"; la spec la pide para *Fit* y *Fit with restrictions*.
  - **Datos de ejemplo**: la decisión de Rodrigo (20 Nov 2026) vence el 20 Nov 2028, pero la vigencia
    es la del examen ocupacional (1 Dec 2028). La razón "Occupational exam expired" de Valentina
    trae *Open evaluation* con fuente *Sample data*; el enlace va solo con datos de la app.
  - **Textos de datos faltantes**: el diseño dice "Missing occupational exam" y "Missing chest
    X-ray"; mandan los del motor ("No occupational exam recorded", "No chest X-ray recorded").
  - El botón *Enroll in surveillance* del encabezado perdió el ícono `mountain` de la Fase 5.

- **Fase 7 · spec 008** (implementada, 2026-12-02; evaluación antes de `/speckit-plan`):
  - Mandan los textos del motor (spec 007) en las razones: "No occupational exam recorded" y
    "No chest X-ray recorded" en lugar de "Missing occupational exam" / "Missing chest X-ray".
  - *Recorded by* del diálogo (DS73) se agrega a la spec (FR-008).
  - El punto de color de la pestaña (DS66) calcula el semáforo al abrir la ficha de un inscrito,
    igual que el semáforo compacto de *Overview* (DS70); el plan reutiliza las cachés de la ficha.
  - "Needed for …" en las razones de dato faltante es un texto de la UI (no viene del motor).
  - Los nombres de ejemplo (Camila Rojas, Rodrigo Muñoz, Valentina Díaz) sirven para los
    trabajadores de prueba del seed.

- **Fase 5** (implementada en la spec 006, 2026-12-01):
  - Tabaquismo: manda lo implementado (*Current* / *Former* / *Never smoked*).
  - "Open period" dice "Correct the older one at the source" (*End exposure* cierra solo la vigente).
  - El selector de faena es un `select` nativo cuyas opciones llevan altitud, mandante y la marca
    extrema; el aviso SEREMI va debajo al elegir una faena extrema.
  - Los conteos de *Worksites* y de la Home cargan por su cuenta (una búsqueda `_summary=count` por
    faena con `focus`).
  - El mensaje de Framingham cuando faltan datos nombra el paso de cada uno
    (`EvaluationWizardScoresMissing`).

- **Fase 4** (implementada en la spec 005, 2026-12-01):
  - Los datos anulados **no aparecen** en el detalle (manda la spec; la nota de "struck through"
    de `VitalSignHistory` no se implementó).
  - Cada dato del detalle, cada medición del historial, cada condición y cada medicamento
    declarado tiene su menú *Mark as entered in error* (FR-023).
  - El diálogo de la evaluación dice "this evaluation" y el botón espera a que carguen los 4
    grupos (conteo y ETags). Usa los mismos motivos que un dato (FR-026b).
  - El historial de un signo vital sigue siendo un modal (spec 003); se le agregó el origen por
    fila y el menú. Abrirlo bajo los tiles (DS55) queda para cuando se rediseñe la ficha.
  - El rótulo de Framingham es "10-year coronary risk (Chilean table)" por D26.
  - Los toasts quedaron abajo a la derecha en toda la app (DS56).
  - Pendiente: revisar a mano la vista a 375 px del asistente (el navegador de prueba no permitió
    cambiar el ancho).

- **Home** (implementada el 2026-12-01; resuelto con el responsable):
  - El panel *Signed in as* y el saludo usan un **perfil de demostración fijo y ficticio**
    (`src/features/home/demoClinician.ts`) hasta que exista inicio de sesión. *Sign out* se ve,
    pero está deshabilitado con el tooltip "Demo profile: sign-in is not available yet".
  - *Recently opened* se guarda en el navegador (`localStorage`, por dispositivo): id, nombre,
    RUT y hora de los 3 últimos pacientes abiertos; se borra el paciente al eliminarlo.
  - El conteo de pacientes activos reutiliza la consulta (y la copia guardada) de la lista y
    carga por su cuenta.
  - La tarjeta *Worksites* ya está diseñada (DS57) y se implementa con la spec 006.

- **Lista**: la columna *Gender* muestra "Unknown" para registros externos (D6). Es correcto,
  pero conviene confirmar el texto exacto.
- **About**: `[VERSION]` es un placeholder que se llena en el build.
- Faltan: vista a 375 px de cada pantalla (las reglas están en DS15) y modo oscuro de las pantallas.
