# Contrato: funciones del dominio (spec 007)

Funciones puras, sin I/O ni reloj. Tipos en [data-model.md](../data-model.md).

```ts
evaluateFitness(snapshot: FitnessSnapshot, today: string): FitnessResult
examValidity(snapshot: Pick<FitnessSnapshot, 'lastExam' | 'birthDate' | 'chestXray'>, today: string): ExamValidity
cockcroftGault(i: { age?: number; weightKg?: number; sex: Sex; creatinineMgDl?: number }): number | undefined
medicationClass(concept: CodeableConcept | undefined): 'antihypertensive' | 'lipid-lowering' | 'hypoglycemic' | 'other' | 'unknown'
```

## Catálogo de reglas

Orden de evaluación = orden de las razones dentro de cada color. Bordes según el brief: `>` y `<`
estrictos, `≥` incluye.

| RuleId | Color | Condición | Clasificación | Texto (ejemplo) |
|---|---|---|---|---|
| `hb-high` | rojo | Hb > 18,5 (H) / > 17,5 (M) | transitoria | Hemoglobin 18.9 g/dL above 18.5 (male) |
| `hb-low` | rojo | Hb < 12 (H) / < 11 (M) | transitoria | Hemoglobin 10.9 g/dL below 11 (female): anemia |
| `bmi-high` | rojo | IMC > 35 | transitoria | BMI 36.0 above 35 |
| `framingham-high` | rojo | Framingham ≥ 10 % sin test de esfuerzo normal ≤ 1 año ni hipolipemiante | transitoria | Framingham 12 % ≥ 10 % without a normal stress test or lipid-lowering treatment |
| `hba1c-diabetic` | rojo | HbA1c ≥ 7 % con diabetes confirmada | transitoria | HbA1c 7.2 % ≥ 7 % in diabetes |
| `creatinine-clearance` | rojo | Cockcroft-Gault < 60 ml/min | transitoria | Creatinine clearance 58 ml/min below 60 (Cockcroft-Gault) |
| `triglycerides-high` | rojo | TG > 500 sin hipolipemiante | transitoria | Triglycerides 520 mg/dL above 500 without lipid-lowering treatment |
| `hypertension-untreated` | rojo | HTA confirmada sin antihipertensivo | transitoria | Untreated hypertension |
| `hypertension-uncontrolled` | rojo | HTA confirmada con antihipertensivo y PA > 139/89 | transitoria | Uncontrolled hypertension: 150/95 mm Hg above 139/89 |
| `condition-contraindication` | rojo | Condición confirmada de la lista (research R3) | según la lista | Heart failure: relocation below 3,000 m |
| `extreme-altitude-stress-test` | rojo | Exposición extrema sin test de esfuerzo normal ≤ 1 año | transitoria | Exercise stress test required for extreme altitude (5,520 m) |
| `bp-high-undiagnosed` | amarillo | PA > 139/89 sin HTA confirmada | — | Blood pressure 145/92 mm Hg above 139/89 without a hypertension diagnosis: requires study |
| `bmi-framingham-stress-test` | amarillo | IMC 30–35 y Framingham 6–9 % sin test de esfuerzo normal ≤ 1 año | — | Exercise stress test required (BMI 32.0, Framingham 7 %) |
| `exam-expired` / `exam-due-soon` / `exam-none` | amarillo | Vigencia (FR-011) | — | Occupational exam expired on 2026-09-30 |
| `chest-xray-old` / `chest-xray-none` | amarillo | Rx de tórax > 5 años o ninguna | — | Chest X-ray older than 5 years (2021-10-01) |
| `condition-unconfirmed` | amarillo | Condición de la lista o diagnóstico no confirmado | — | Unconfirmed condition: confirm or rule out (Sleep apnea) |
| `medication-unknown` | amarillo | Medicamento activo sin código | — | Medication without a recognizable code: Losartan 50 |
| `sex-not-evaluable` | amarillo | Sexo `unknown` | — | Sex not evaluable for sex-specific cut-offs |
| `missing-data` | amarillo | Dato necesario faltante (FR-008) | — | Missing creatinine |
| `outdated-data` | amarillo | Dato necesario de más de 12 meses (FR-008) | — | Outdated hemoglobin (2024-03-02) |

Notas (no cambian el color): `Verify SEREMI authorization (MINSAL responsibility)` con exposición
extrema.

Datos necesarios (FR-008): hemoglobina, presión arterial, IMC (o peso y talla), creatinina,
triglicéridos y Framingham (solo de 35 a 74 años). Edad desconocida → `missing-data` "birth date".
