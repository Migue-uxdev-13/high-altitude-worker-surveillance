# Perfiles, extensiones y CodeSystems del proyecto

> Convenciones FHIR locales vigentes. Constantes en `src/fhir/profiles.ts` y `src/fhir/tags.ts`.
> Ninguno de estos artefactos se publica todavía en el servidor: se documentan aquí (constitución II).

## Base canónica

`{BASE}` = `https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir`

- Extensiones: `{BASE}/StructureDefinition/<id>`
- CodeSystems: `{BASE}/CodeSystem/<id>`

Reemplaza el dominio de ejemplo de `docs/fhir-modeling-decisions.md`.

## Extensión `patient-archive`

`{BASE}/StructureDefinition/patient-archive`, sobre `Patient`, 0..1. Solo existe mientras
`Patient.active = false`.

| Subextensión | Tipo | Card. | Contenido |
|---|---|---|---|
| `date` | `valueDateTime` | 1..1 | Fecha y hora en que se archivó |
| `reason` | `valueString` | 0..1 | Motivo opcional (≤ 500 caracteres) |

```json
{
  "url": "{BASE}/StructureDefinition/patient-archive",
  "extension": [
    { "url": "date", "valueDateTime": "2026-11-30T18:30:00-03:00" },
    { "url": "reason", "valueString": "No longer works at high altitude" }
  ]
}
```

## CodeSystem `audit-action`

`{BASE}/CodeSystem/audit-action`, usado en `AuditEvent.subtype`.

| Código | Display |
|---|---|
| `archive` | Patient archived |
| `restore` | Patient restored |
| `delete` | Patient permanently deleted |
| `entered-in-error` | Clinical record or evaluation marked as entered in error (spec 005) |

El `AuditEvent` completo se describe en `specs/002-patient-management/data-model.md` §AuditEvent.
Nunca contiene nombre, RUT ni datos clínicos.

## CodeSystems de la spec 005 (registro de datos clínicos)

Ids y códigos en inglés, como `audit-action`. Reemplazan los nombres en español propuestos en
`docs/fhir-modeling-decisions.md` (`tipo-evaluacion`, `puntajes-altitud`), igual que la base canónica
reemplazó al dominio de ejemplo. Constantes en `src/fhir/profiles.ts`.

### `evaluation-type` (`Encounter.type`)

| Código | Display |
|---|---|
| `pre-employment` | Pre-employment |
| `periodic` | Periodic occupational |
| `surveillance` | Surveillance |
| `sporadic` | Sporadic exposure |
| `extreme-altitude` | Extreme altitude |
| `pre-exit` | Pre-exit |
| `acclimatization-arrival` | Acclimatization · arrival |
| `acclimatization-24h` | Acclimatization · 24 h |
| `acclimatization-48h` | Acclimatization · 48 h |

### `altitude-scores` (`Observation.code`, `category = survey`)

| Código | Display | Valor |
|---|---|---|
| `lake-louise-total` | Lake Louise score (2018), total | 0–12 `{score}`, suma de los 4 síntomas (D25) |
| `lls-headache` · `lls-gastrointestinal` · `lls-fatigue` · `lls-dizziness` | Síntomas (componentes) | 0–3 `{score}` |
| `lls-functional` | Functional score (componente opcional, no suma) | 0–3 `{score}` |
| `psqi-global` | PSQI global score | 0–21 `{score}` |
| `framingham-cl` | 10-year coronary heart disease risk, Framingham adapted for Chile | 0–100 `%` (D26) |

### `entered-in-error-reason` (`AuditEvent.entity.detail` `reason`)

`wrong-patient` · `wrong-value` · `duplicate` · `other` (*Wrong patient*, *Wrong value*,
*Duplicate*, *Other*).

### Identificador de evaluación

`Encounter.identifier.system` = `{BASE}/identifier/evaluation`; `value` = UUID generado por el
asistente al abrirse. Antes de reintentar un guardado fallido se busca por este identificador para
no duplicar la evaluación (spec 005, research R3).

### Convenciones no estrictas (constitución II)

- **Evaluación = `Encounter`** (`class` `AMB`, `status` `finished`), con el profesional en
  `participant.individual.display` (no hay recurso `Practitioner`).
- **IMC calculado:** una Observation de IMC con `derivedFrom` → peso y talla fue calculada por la
  app; sin `derivedFrom`, la ingresó el clínico.
- **Lake Louise:** una sola Observation con el total en `valueQuantity` y un `component` por
  síntoma; `method.text` = "Lake Louise Score 2018".
- **Framingham:** código local, sin LOINC, porque la tabla MINSAL es la adaptación chilena (D26). Si es la sugerencia de la app (D27), lleva `method.text` = "Calculated by the app: Framingham adapted for Chile (Icaza 2009)" y `derivedFrom` → colesterol total, HDL, PA y tabaquismo de la misma evaluación.
- **Tabaquismo:** `Observation` `category` `social-history`, `code` LOINC 72166-2, `valueCodeableConcept` SNOMED 77176002 (*Smoker*), 8517006 (*Ex-smoker*) o 266919005 (*Never smoked tobacco*). En el detalle se muestra con los puntajes.
- **Estudios:** `DiagnosticReport` con `conclusionCode` SNOMED 17621005 (*Normal*) o 263654008
  (*Abnormal*); *Not specified* omite `conclusionCode`.
- **Anular una `Condition`:** `verificationStatus = entered-in-error` y se elimina `clinicalStatus`
  (invariante con-5 de R4). Es el único elemento que se quita.

## Exposición ocupacional (spec 006)

### Asignación laboral (Observation estilo ODH, sin declarar conformidad)

- `code` LOINC 11341-5 *History of Occupation*, `category` `social-history`, `effectivePeriod`.
- **Faena** en `focus` (`Location/{id}`, buscable) y en la extensión local
  `{BASE}/StructureDefinition/worksite` (`valueReference` → Location, con `display`).
- **Empleador** en `http://hl7.org/fhir/us/odh/StructureDefinition/odh-Employer-extension`
  (`valueReference` → Organization).
- `valueCodeableConcept.text` = cargo u ocupación.
- Componentes: `{BASE}/CodeSystem/altitude-surveillance#exposure-type` → `exposure-type`;
  LOINC 74159-5 *Work schedule NIOSH* → `work-shift`; `…#worksite-altitude` → altitud en `m`
  (copia de `Location.position.altitude` al inscribir).
- **Vigente** = `effectivePeriod` sin `end`; se busca con `date=gt{hoy}` (spec 006 R2). Cambiar de
  faena o terminar la exposición cierra el original con `If-Match` (`end` = fecha).

### CodeSystems

| CodeSystem | Códigos |
|---|---|
| `exposure-type` | `chronic` (Chronic intermittent), `sporadic` (Sporadic). La exposición extrema se deriva de la altitud ≥ 5.500 m (D18) |
| `work-shift` | `7x7`, `4x3`, `14x14`, `10x10`, `5x2`, `other` |
| `company-role` (`Organization.type`) | `principal`, `contractor` |
| `altitude-surveillance` (códigos de componente) | `exposure-type`, `worksite-altitude` |

### Identificadores del seed

- Empresas: `{BASE}/identifier/company-rut` con RUT ficticios (reemplaza el `http://www.sii.cl/rut`
  inventado de `fhir-modeling-decisions.md` §B).
- Faenas: `{BASE}/identifier/worksite` con un código por faena (`cerro-alto`, …).
- Framingham de ejemplo del seed (spec 010): `Observation.identifier` `{BASE}/identifier/seed-framingham`
  con el id del paciente como `value` (uno por paciente); `method.text` "Sample value added by the
  seed", sin encuentro, etiqueta `seed`.

## Decisión de aptitud (spec 008)

Un `DiagnosticReport` por decisión del médico (D17), separado del semáforo, que no se guarda.

| Elemento | Valor |
|---|---|
| `category` | `{BASE}/CodeSystem/altitude-surveillance#fitness` |
| `code` | `{BASE}/CodeSystem/altitude-surveillance#fitness-decision` "Fitness for high-altitude work" |
| `effectivePeriod` | `start` = fecha de la decisión; `end` = vencimiento del examen ocupacional vigente, solo en *Fit* y *Fit with restrictions* |
| `performer` | `display` del profesional (*Recorded by*) |
| `encounter` | última evaluación de la app, si existe |
| `conclusion` | notas (≤ 500) |
| `conclusionCode[0]` | `{BASE}/CodeSystem/fitness-decision` |
| `conclusionCode[1..]` | `{BASE}/CodeSystem/fitness-restriction` (solo *Fit with restrictions*) |
| `extension` | `{BASE}/StructureDefinition/fitness-light-at-decision`, `valueCode` = color del semáforo al decidir |

**CodeSystem `fitness-decision`:** `fit` *Fit* · `fit-with-restrictions` *Fit with restrictions* ·
`temporarily-unfit` *Temporarily unfit* · `permanently-unfit` *Permanently unfit*.

**CodeSystem `fitness-restriction`:** `no-extreme-altitude` *No work above 5,500 m* ·
`no-night-shifts` *No night shifts* · `follow-up-3-months` *Requires follow-up in 3 months* ·
`other` *Other* (exige notas).

Se anula con `status = entered-in-error` y `AuditEvent` (spec 005). Solo cuentan los registros con
la etiqueta del proyecto.

## Identificador RUT

Inspirado en CL Core (solo el identificador; no se valida el perfil completo):

| Elemento | Valor |
|---|---|
| `system` | `http://regcivil.cl/Validacion/RUN` |
| `use` | `official` |
| `type.coding` | `https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI#NNCHL` |
| `value` | Normalizado `NNNNNNNN-D` (sin puntos, guion, `D` ∈ 0–9 o `K` en mayúscula) |

## Etiqueta del proyecto (`meta.tag`)

`system` = `https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance`; códigos `app`
(creado por la app), `seed` (datos de prueba), `spike-001` y `spike-002` (experimentos).
