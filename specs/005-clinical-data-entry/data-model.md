# Data model: Registro de datos clínicos (spec 005)

> Forma de los recursos FHIR R4 que crea y modifica esta spec, y de los valores del formulario.
> `{BASE}` = `https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir`. Todo recurso
> creado lleva `meta.tag` = `projectTag('app')` (D20). Decisiones en [research.md](./research.md).

## 1. Valores del formulario del asistente (`EvaluationFormValues`)

Los valores se capturan como texto y se convierten al guardar. Un campo vacío no se registra.

| Paso | Campo | Tipo / validación |
|---|---|---|
| Type & date | `uuid` | UUID v4 generado al abrir el asistente (R3); no editable |
| | `type` | código de `evaluation-type`, obligatorio |
| | `dateTime` | fecha y hora local, obligatoria, ≤ ahora |
| | `professional` | texto obligatorio, 1–100 caracteres sin espacios sobrantes |
| Vital signs | `systolic`, `diastolic` | ambos o ninguno; sistólica > diastólica |
| | `heartRate`, `temperature`, `respiratoryRate`, `spo2`, `weight`, `height` | número opcional |
| | `bmi` + `bmiOverridden` | calculado (`computeBmi`) salvo que `bmiOverridden` |
| Laboratory | `sampleDate` | fecha ≤ ahora; por defecto la de la evaluación |
| | `hemoglobin`, `hematocrit`, `glucose`, `creatinine`, `hba1c`, `totalCholesterol`, `hdl`, `ldl`, `triglycerides` | número opcional |
| Scores | `lls.headache`, `lls.gastrointestinal`, `lls.fatigue`, `lls.dizziness` | 0–3 enteros; los 4 o ninguno |
| | `lls.functional` | 0–3 opcional, no suma |
| | `psqi` | entero 0–21 opcional |
| | `framingham` | 0–100, un decimal, opcional |
| Studies | `ecg`, `chestXray`, `stressTest`: `{ date, result, conclusion }` | si hay algún campo: fecha ≤ ahora y resultado (`normal` · `abnormal` · `unspecified`) obligatorios; conclusión ≤ 500 |
| (por campo numérico) | `confirmed[field]` | booleano; obligatorio para guardar un valor `unusual` |

**Validación por campo** (`checkValue`, R12): `ok` · `unusual` (pide confirmar) · `invalid`
(bloquea). Rangos plausibles en spec FR-008. Límites absolutos: ≤ 0; porcentajes (SpO₂, Hct, HbA1c,
Framingham) > 100; puntajes fuera de escala o no enteros.

**Completitud:** al menos un dato en los pasos 2–5; el paso 1 completo; ningún `invalid`; todo
`unusual` confirmado.

## 2. Evaluación: `Encounter`

```json
{
  "resourceType": "Encounter",
  "meta": { "tag": [{ "system": "<PROJECT_TAG_SYSTEM>", "code": "app" }] },
  "identifier": [{ "system": "{BASE}/identifier/evaluation", "value": "<uuid>" }],
  "status": "finished",
  "class": { "system": "http://terminology.hl7.org/CodeSystem/v3-ActCode", "code": "AMB" },
  "type": [{ "coding": [{ "system": "{BASE}/CodeSystem/evaluation-type", "code": "periodic", "display": "Periodic occupational" }] }],
  "subject": { "reference": "Patient/<id>" },
  "participant": [{ "individual": { "display": "Dr. Paula Vergara" } }],
  "period": { "start": "2026-12-01T09:40:00-03:00" }
}
```

Estados: `finished` → `entered-in-error` (FR-026b). No hay otras transiciones.

## 3. Datos de la evaluación: `Observation`

Comunes: `status: final`, `subject`, `encounter` (urn:uuid en la transacción),
`performer: [{ display: <professional> }]`, `valueQuantity` con
`system: http://unitsofmeasure.org`, y `code`/`unit` UCUM del catálogo.

| Dato | `category` | `code` | `effectiveDateTime` | Valor |
|---|---|---|---|---|
| PA | `vital-signs` | 85354-9 | evaluación | `component` 8480-6 y 8462-4, `mm[Hg]` |
| FC · T° · FR | `vital-signs` | 8867-4 · 8310-5 · 9279-1 | evaluación | `/min` · `Cel` · `/min` |
| SpO₂ | `vital-signs` | 2708-6 + 59408-5 | evaluación | `%` |
| Peso · talla | `vital-signs` | 29463-7 · 8302-2 | evaluación | `kg` · `cm` |
| IMC | `vital-signs` | 39156-5 | evaluación | `kg/m2`; `derivedFrom` peso y talla si fue calculado |
| Laboratorio (9) | `laboratory` | LOINC del catálogo | `sampleDate` | unidad fija del catálogo |
| Lake Louise | `survey` | `{BASE}/CodeSystem/altitude-scores#lake-louise-total` | evaluación | total `{score}`; `component` `lls-headache`, `lls-gastrointestinal`, `lls-fatigue`, `lls-dizziness` (+ `lls-functional`); `method.text` "Lake Louise Score 2018" |
| PSQI | `survey` | `…#psqi-global` | evaluación | `{score}` |
| Framingham | `survey` | `…#framingham-cl` (D26) | evaluación | `%` |

Estados: `final` → `entered-in-error`.

## 4. Estudios: `DiagnosticReport`

```json
{
  "resourceType": "DiagnosticReport",
  "status": "final",
  "category": [{ "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/v2-0074", "code": "EC" }] }],
  "code": { "coding": [{ "system": "http://loinc.org", "code": "11524-6", "display": "EKG study" }] },
  "subject": { "reference": "Patient/<id>" },
  "encounter": { "reference": "urn:uuid:<encounter>" },
  "effectiveDateTime": "2026-12-01",
  "issued": "<now>",
  "performer": [{ "display": "Dr. Paula Vergara" }],
  "conclusion": "Sinus rhythm, no abnormalities.",
  "conclusionCode": [{ "coding": [{ "system": "http://snomed.info/sct", "code": "17621005", "display": "Normal" }] }]
}
```

- `category`: ECG y test de esfuerzo `EC`; radiografía `RAD`.
- `conclusionCode`: `normal` → 17621005, `abnormal` → 263654008, `unspecified` → se omite.
- Estados: `final` → `entered-in-error`.

## 5. `Condition` (Add condition)

```json
{
  "resourceType": "Condition",
  "clinicalStatus": { "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/condition-clinical", "code": "active" }] },
  "verificationStatus": { "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/condition-ver-status", "code": "confirmed" }] },
  "category": [{ "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/condition-category", "code": "problem-list-item" }] }],
  "code": { "coding": [{ "system": "http://snomed.info/sct", "code": "127062003", "display": "Erythrocytosis" }], "text": "Polycythemia" },
  "subject": { "reference": "Patient/<id>" },
  "onsetDateTime": "2025-03",
  "recordedDate": "<now>",
  "note": [{ "text": "<nota opcional>" }]
}
```

- Lista cerrada de 12 claves del catálogo (research R7); *Pregnancy* oculta si `gender = male`.
- `clinicalStatus`: `active` · `recurrence` · `remission` · `resolved`. `verificationStatus`:
  `confirmed` · `provisional` · `unconfirmed`.
- **Anulación:** `verificationStatus = entered-in-error` y se elimina `clinicalStatus` (con-5,
  R5). El resto del recurso no se toca.

## 6. `MedicationStatement` (Add medication)

```json
{
  "resourceType": "MedicationStatement",
  "status": "active",
  "medicationCodeableConcept": {
    "coding": [
      { "system": "http://www.nlm.nih.gov/research/umls/rxnorm", "code": "979492", "display": "losartan potassium 50 MG Oral Tablet" },
      { "system": "http://www.whocc.no/atc", "code": "C09CA01", "display": "losartan" }
    ],
    "text": "Losartan"
  },
  "subject": { "reference": "Patient/<id>" },
  "effectivePeriod": { "start": "2026-12-01" },
  "dateAsserted": "<now>",
  "dosage": [{ "text": "50 mg once daily" }]
}
```

Estados: `active` → `entered-in-error`. Las `MedicationRequest` no se modifican.

## 7. Anulación: `AuditEvent`

Se extiende `buildAuditEvent` (`src/fhir/auditEvent.ts`) con la acción `entered-in-error`:

| Elemento | Valor |
|---|---|
| `subtype` | `{BASE}/CodeSystem/audit-action#entered-in-error` |
| `action` | `U` |
| `entity[0].what` | el dato anulado (`Observation/…`, `Condition/…`, `MedicationStatement/…`, `DiagnosticReport/…`) o el `Encounter/…` de la evaluación |
| `entity[0].detail` | `reason` = código de `entered-in-error-reason`; en la evaluación, además `records` = número de datos anulados |
| `entity[1].what` | `Patient/<id>` (solo la referencia) |

Sin nombre, RUT, valores ni texto libre (constitución VI). Los motivos son de una lista cerrada.

## 8. Derivados (no se guardan)

- **`EvaluationSummary`**: id, tipo (etiqueta), fecha, profesional y ETag, para la lista y el
  encabezado del detalle.
- **`EvaluationItem`**: un dato del detalle con etiqueta, valor formateado (unidad legible DS36),
  fecha, grupo, `calculated` (IMC) y la referencia + ETag que se necesitan para anularlo.
- **`MeasurementOrigin`**: "<tipo> · <profesional>" o "Imported record" (R6).
- **`AnnulTarget`**: tipo, id, versionId y la descripción para el diálogo ("Hemoglobin 17.2 g/dL ·
  1 Dec 2026, 09:40").
