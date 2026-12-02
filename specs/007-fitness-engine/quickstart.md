# Quickstart: validar el motor de reglas (spec 007)

## Requisitos

- `npm install`; `.env.local` con `FHIR_BASE_URL` y `FHIR_TOKEN` (solo para §3 y §4).

## 1. Reglas y bordes (sin servidor)

```bash
npx vitest run src/domain/fitness src/domain/validity.test.ts src/domain/cockcroftGault.test.ts
```

Esperado: cada regla del [catálogo](contracts/fitness-engine.md) tiene un caso que la cumple y
uno en su borde que no (SC-001), por ejemplo Hb 18,5 → sin `hb-high` y 18,6 → rojo.

## 2. Casos de la sección 8 del brief (sin servidor)

Mismo comando; la tabla `brief §8` produce (SC-002):

| Caso | Color |
|---|---|
| 32 años, todo vigente y normal | verde |
| Hb 17,2 → 18,9 (hombre) | rojo (`hb-high`) |
| PA 145/92 sin HTA | amarillo (`bp-high-undiagnosed`) |
| IMC 36 | rojo (`bmi-high`) |
| 52 años, examen periódico de hace 2 años y 2 meses | amarillo (`exam-expired`) |
| Faena 5.600 m sin test de esfuerzo | rojo (`extreme-altitude-stress-test`) + nota SEREMI |
| Lake Louise 7 a las 24 h | sin cambio de color |

Y el mismo resumen con la misma fecha da el mismo resultado (SC-003).

## 3. Mapper con datos de ejemplo

```bash
npx vitest run src/fhir/fitnessSnapshot.test.ts src/fhir/fitnessSearch.test.ts
```

Esperado: último valor no anulado por concepto, clases de medicamentos, condiciones confirmadas
y no confirmadas, estudios y última evaluación ocupacional (research R2–R8).

## 4. Reporte con el servidor real

```bash
npm run fitness:report
```

Esperado: una sección por paciente activo con color, razones y vigencia, y el resumen por color,
en menos de 5 minutos (SC-005). Comprobar que no escribe: el número de recursos con la etiqueta
del proyecto no cambia antes y después, y el reporte solo hace `GET`.

## 5. Comprobaciones del proyecto

```bash
npm run typecheck && npm run lint && npm test && npm run validate-codes && npm run build
```

`validate-codes` incluye verapamilo (research R2).
