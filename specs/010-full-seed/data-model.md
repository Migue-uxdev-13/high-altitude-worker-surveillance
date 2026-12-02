# Data Model: Seed completo (spec 010)

Datos ficticios definidos en código (`src/fhir/seedWorksites.ts`, `src/fhir/seedSurveillance.ts`);
en el servidor son los mismos recursos que crea la app (spec 005, 006), con la etiqueta `seed`.

## 1. SeedWorker (existente, se amplía)

Campos actuales (`key`, nombres, `gender`, `age`, `rut`, `worksite`, `employer`, `shift`,
`exposureType`, `jobTitle`, `startDaysAgo`, `evaluations`) más:

| Campo | Cambio |
|---|---|
| `expected` | Pasa de `'green' \| 'red'` a `'green' \| 'yellow' \| 'red'` |
| `expectedRule` | Nuevo: regla principal esperada del motor (`hb-high`, `bp-high-undiagnosed`, `bmi-high`, `exam-expired`, `extreme-altitude-stress-test`, ids de `src/domain/fitness/rules.ts`) o `undefined` para el verde |

Validación (tests): RUT válido y único; adulto; cada `uuid` de evaluación único en todo el seed.

## 2. Trabajadores

| # | Nombre | Sexo, edad | RUT | Faena (altitud) | Evaluaciones (días atrás) | Esperado |
|---|---|---|---|---|---|---|
| 1 | Camila Fernanda Rojas Tapia | F, 32 | 15.234.567-4 | Pampa Norte (3.100 m) | las de la 008 + vigilancia 39 (Framingham 1 %, nunca fumadora) | Verde |
| 2 | Rodrigo Andrés Muñoz Pérez | M, 41 | 16.345.678-8 | Cerro Alto (4.200 m) | sin cambios (008) | Rojo, Hb |
| 3 | Valentina Isidora Díaz Fuentes | F, 29 | 18.456.789-K | Cumbre Andina (5.520 m) | las de la 008 + vigilancia 59 (Framingham 1 %, nunca fumadora) | Verde + nota SEREMI; Lake Louise 7 a las 24 h |
| 4 | Matías Ignacio Soto Herrera | M, 45 | 17.567.890-5 | Salar Blanco (3.800 m) | vigilancia 400 (PA 134/84), vigilancia 200 (138/88), periódico 30 (145/92, laboratorio normal, Rx de tórax normal, Framingham 5 %, nunca fumador) | Amarillo, PA sin HTA |
| 5 | Fernanda Andrea Morales Vega | F, 38 | 14.678.901-3 | Pampa Norte (3.100 m) | vigilancia 400 (91,2 kg), vigilancia 200 (94,7 kg), periódico 30 (98 kg; talla 165 cm → IMC 33,5 → 34,8 → 36; laboratorio normal, Rx normal, Framingham 3 %) | Rojo, IMC |
| 6 | Jorge Luis Castillo Núñez | M, 52 | 9.876.543-3 | Cerro Alto (4.200 m) | periódico 790 (todo normal, Rx normal, Framingham 5 %) | Amarillo, examen vencido |
| 7 | Ignacio Andrés Paredes Lagos | M, 34 | 19.012.345-6 | Cima Blanca (5.600 m, nueva) | extrema altitud 20 (todo normal, Rx normal, Framingham 1 %, **sin** test de esfuerzo) | Rojo, faena extrema sin test de esfuerzo, nota SEREMI |

Evaluaciones nuevas: `uuid` `6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0009` … `…0016` (3 + 3 + 1 + 1) y
`…0017` (Camila) y `…0018` (Valentina), solo con Framingham y tabaquismo (research R6).
Valores normales de referencia: PA 118/76 (salvo el trabajador 4), FC 72, SpO₂ según faena, Hb
14–16 (M) / 13–14 (F), glucosa, creatinina, HbA1c y TG normales.

## 3. SeedWorksite (existente, se amplía)

| key | Nombre | Altitud | Mandante |
|---|---|---|---|
| `cima-blanca` | Cima Blanca | 5.600 m | Compañía Minera del Salar |

## 4. SeedFramingham (nuevo)

`seedFraminghamFor(patient, today)` → `Observation | undefined` (puro):

| Regla | Resultado |
|---|---|
| Menor de 18 años o sin fecha de nacimiento | `undefined` (queda sin Framingham) |
| < 35 / 35–74 / ≥ 75 años | Framingham 1 % / 4 % / 5 % |

`Observation` con `code` `{BASE}/CodeSystem/altitude-scores#framingham-cl`, `category` `survey`,
`status` `final`, `effectiveDateTime` hoy − 30 días, `method.text` "Sample value added by the
seed", `identifier` `{BASE}/identifier/seed-framingham|<patientId>`, etiqueta `seed`. Se aplica
solo a pacientes activos sin un Framingham (lectura `framinghamParams`).

## 5. SeedResetPlan (nuevo, puro)

`planSeedReset(patient | undefined, dependents, foreignCount)` →

| Resultado | Cuándo | Qué imprime |
|---|---|---|
| `{ kind: 'absent' }` | No hay paciente con ese RUT | "not found" |
| `{ kind: 'skip', reason }` | El paciente no lleva la etiqueta `seed`, o `foreignCount > 0` | "skipped: has records created in the app" |
| `{ kind: 'delete', plan: DeletionPlan }` | Paciente `seed` y todos sus dependientes `seed` | "would delete n records" / "deleted n records" |

`DeletionPlan` es el de la spec 002 (`patientId`, `dependents`, `tooMany`); con `tooMany` → `skip`.
