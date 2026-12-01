# Contract: rutas, pantallas y componentes (spec 005)

Pantallas de referencia en `docs/design/screens/source/` (DS42–DS56). Textos en inglés.

## Rutas

| Ruta | Pantalla | Artboards |
|---|---|---|
| `/patients/:id` | Ficha · pestaña *Overview* (spec 003) + *New evaluation*, *Add condition*, *Add medication* y menús de anulación | `ChartHeader`, `ChartOverviewEvaluations`, `VitalSignHistory` |
| `/patients/:id/evaluations` | Ficha · pestaña *Evaluations* | `EvaluationsTab`, `EvaluationsTabEmpty` |
| `/patients/:id/evaluations/new` → redirige a `…/new/type` | Asistente | `EvaluationWizard*` |
| `/patients/:id/evaluations/new/:step` (`type` · `vitals` · `laboratory` · `scores` · `studies` · `review`) | Paso del asistente (un solo formulario en la ruta padre) | idem |
| `/patients/:id/evaluations/:encId` | Detalle de la evaluación | `EvaluationDetail`, `EvaluationDetailStates` |

- Las pestañas son enlaces (`aria-current`), no estado local: se puede compartir la URL.
- Paciente archivado: `/evaluations/new` redirige a la ficha con un aviso; no se muestran las
  acciones de alta ni de anulación (FR-001, FR-023).

## Componentes nuevos

| Componente | Ubicación | Comportamiento clave |
|---|---|---|
| `ChartTabs` | `src/features/patients/` | *Overview* · *Evaluations* bajo `PatientHeader` (DS42) |
| `EvaluationWizardPage` | `src/features/evaluations/wizard/` | `useForm` único; `Stepper`; `WizardFooter`; `useBlocker` → `DiscardEvaluationDialog` |
| `Stepper` | idem | 5 estados por paso (DS44); bajo 768 px "Step N of 6"; los pasos son enlaces |
| `WizardFooter` | idem | *Cancel* · *Back* · *Next* / *Save evaluation*; "Saving…" con la nota de 40 s; bloqueado con motivo (DS45) |
| Pasos `TypeStep`, `VitalsStep`, `LabStep`, `ScoresStep`, `StudiesStep`, `ReviewStep` | idem | Según artboards; alerta `unfit` con el conteo de campos con error (DS46) |
| `NumberField` | `src/features/evaluations/fields/` | Unidad como sufijo; estados normal · error · unusual (+ *Confirm unusual value*) · confirmed; tamaños `md`/`lg` |
| `BloodPressureField` | idem | Sistólica / diastólica, un sufijo `mmHg` |
| `CalculatedField` | idem | IMC "calculated" de solo lectura; *Override* → "entered manually" + *Recalculate* (DS48) |
| `ScoreSegment`, `ResultSegment` | idem | Radios segmentados, flechas del teclado (DS49, DS50) |
| `EvaluationsTab` | `src/features/evaluations/` | Tabla fecha · tipo · profesional · *Open*, con estados de `SectionCard` |
| `EvaluationDetailPage` | idem | Encabezado (tipo, fecha, profesional, paciente, id del Encounter en mono) + 4 `SectionCard` independientes + *Mark evaluation as entered in error* |
| `AddConditionDialog` | `src/features/chart/` | Lista cerrada, estados, inicio, nota; aviso de duplicado → *Add condition anyway* (DS54) |
| `AddMedicationDialog` | idem | Select agrupado con búsqueda (Mantine `Select` con grupos), dosis, inicio |
| `RecordActionsMenu` | `src/components/` | Botón `dots` con *Mark as entered in error* (DS53) |
| `MarkEnteredInErrorDialog` | `src/components/` | Dato nombrado, motivo en radios, alerta `neutral`; variante de evaluación con alerta `unfit` y conteo; estado de conflicto con *Reload* (DS54) |

## Cambios en pantallas existentes

- `PatientHeader`: botón *New evaluation* (`filled`) junto a *Edit* (solo pacientes activos).
- `ConditionsSection`: *Add condition*; menú por condición; "added in this app" (`meta.tag`).
- `MedicationsSection`: *Add medication*; menú solo en las declaraciones; nota de las prescripciones
  (DS53).
- `VitalHistoryModal`: origen por fila (R6) y menú por medición. Se mantiene como modal (spec 003, verificado en producción); abrirlo bajo los tiles (DS55) es un cambio de layout del Hito A que no pide esta spec.
- `App.tsx`: `Notifications` en `bottom-right` (DS56).
