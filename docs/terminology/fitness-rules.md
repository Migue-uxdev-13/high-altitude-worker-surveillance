# Reglas del semáforo de aptitud y vigencia (spec 007)

Implementación: `src/domain/fitness/` (reglas, catálogo, `evaluateFitness`), `src/domain/validity.ts`
y `src/domain/cockcroftGault.ts`. Apoyo a la decisión: se calcula al mostrar y no se guarda
(constitución V, D15). La aclimatación (Lake Louise, SpO₂) no participa (D13).

**Fuente de los cortes:** Guía Técnica MINSAL sobre exposición ocupacional a hipobaria intermitente
crónica por gran altitud, sección 8.6, resumida en el brief §3.2 y §6.2. Bordes tal como están
escritos: `>` y `<` estrictos, `≥` incluye. Decisiones propias: aclaraciones de la spec 007
(sesión 2026-12-01).

## Rojo (contraindicación)

| Regla | Corte | Borde que **no** dispara | Clasificación |
|---|---|---|---|
| `hb-high` | Hb > 18,5 g/dL (hombre) / > 17,5 (mujer) | 18,5 / 17,5 | Transitoria |
| `hb-low` | Hb < 12 g/dL (hombre) / < 11 (mujer) | 12 / 11 | Transitoria |
| `bmi-high` | IMC > 35 | 35,0 | Transitoria |
| `framingham-high` | Framingham ≥ 10 % sin test de esfuerzo normal ≤ 1 año ni hipolipemiante | 9 % | Transitoria |
| `hba1c-diabetic` | HbA1c ≥ 7 % con diabetes confirmada | 6,9 % | Transitoria |
| `creatinine-clearance` | Cockcroft-Gault < 60 ml/min | 60,0 | Transitoria |
| `triglycerides-high` | TG > 500 mg/dL sin hipolipemiante | 500 | Transitoria |
| `hypertension-untreated` | HTA confirmada sin antihipertensivo activo | — | Transitoria |
| `hypertension-uncontrolled` | HTA tratada con PA > 139/89 (sistólica > 139 o diastólica > 89) | 139/89 | Transitoria |
| `condition-contraindication` | Condición activa y confirmada de la lista | — | Según la lista |
| `extreme-altitude-stress-test` | Faena ≥ 5.500 m sin test de esfuerzo **normal** ≤ 1 año (aclaración 2) | — | Transitoria |

### Lista de condiciones (aclaración 1)

| Condición | Códigos SNOMED (claves de `codes.ts`) | Clasificación |
|---|---|---|
| Embarazo | 77386006 | Transitoria |
| Apnea del sueño | 73430006, 78275009 | Transitoria ("verify treatment") |
| Edema pulmonar o cerebral de altura | 233707008, 230762003 | Transitoria ("requires study") |
| Policitemia / eritrocitosis | 127062003 | Transitoria |
| Insuficiencia cardíaca | 84114007 | Absoluta (reubicación bajo 3.000 m) |
| Arritmia cardíaca | 698247007 | Sin clasificar ("requires specialist assessment") |
| Epilepsia | 84757009 | Sin clasificar ("requires specialist assessment") |

Arritmia y epilepsia quedan sin clasificar porque la app no registra la gravedad ni la fecha de la
última crisis. Diagnósticos usados por otras reglas: hipertensión (38341003, 59621000) y diabetes
(73211009, 44054006).

## Amarillo (requiere estudio o revisión)

| Regla | Condición |
|---|---|
| `bp-high-undiagnosed` | PA > 139/89 sin HTA confirmada |
| `bmi-framingham-stress-test` | IMC 30–35 (incluidos) y Framingham 6–9 % sin test de esfuerzo normal ≤ 1 año |
| `exam-expired` / `exam-due-soon` / `exam-none` | Vigencia (abajo) |
| `chest-xray-old` / `chest-xray-none` | Rx de tórax > 5 años o ninguna |
| `condition-unconfirmed` | Condición de la lista o diagnóstico no confirmado (`unconfirmed`, `provisional`, `differential`) |
| `medication-unknown` | Medicamento activo sin ningún código |
| `sex-not-evaluable` | Sexo otro o desconocido: no se aplican cortes de Hb ni el clearance |
| `missing-data` | Falta fecha de nacimiento, Hb, PA, IMC, peso (si hay IMC), creatinina, triglicéridos o Framingham (a cualquier edad en trabajo en altura, spec 010; la tabla chilena solo lo sugiere entre 35 y 74 años y fuera de ese rango el clínico escribe el valor) |
| `outdated-data` | Un dato necesario tiene más de 12 meses (aclaración 3); las demás reglas se evalúan igual |

Un dato faltante nunca hace pasar una regla: el resultado es amarillo, nunca verde
(constitución V).

## Vigencia del examen ocupacional

Solo el último examen de tipo preocupacional, periódico, esporádico o extrema altitud:

| Tipo | Intervalo |
|---|---|
| Preocupacional, esporádico, extrema altitud | 1 año |
| Periódico, < 40 años a la fecha del examen | 3 años |
| Periódico, 40–55 años | 2 años |
| Periódico, > 55 años | 1 año |

Vencido si hoy es posterior al vencimiento; por vencer si faltan 0–30 días. Rx de tórax: cada 5
años. Vigilancia, pre-egreso y aclimatación no renuevan la vigencia.

## Cockcroft-Gault

`((140 − edad) × peso kg) / (72 × creatinina mg/dL)`, × 0,85 en mujeres, 1 decimal. No se calcula
sin edad, peso o creatinina, ni con sexo no evaluable.

## Clase de medicamentos

Por ATC (directo o equivalente del catálogo para un RxNorm): C02, C03, C07, C08, C09 →
antihipertensivo; C10 → hipolipemiante; A10 → hipoglicemiante. Otro código → "otro"; sin código
→ "clase desconocida" (amarillo).
