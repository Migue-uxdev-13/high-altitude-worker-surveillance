# Implementation Plan: Motor de reglas: semáforo de aptitud y vigencia

**Branch**: `007-fitness-engine` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-fitness-engine/spec.md`

## Summary

Motor clínico puro en `src/domain/`: semáforo de aptitud (`evaluateFitness`), vigencia del
examen ocupacional (`examValidity`) y clearance de Cockcroft-Gault, con tests table-driven que
cubren cada regla, sus bordes y los 7 casos de la sección 8 del brief. Un mapper en `src/fhir/`
arma el resumen del paciente desde los recursos que la app ya busca (último valor por concepto,
condiciones, medicamentos, estudios, evaluaciones y asignación vigente). Sin pantallas: un
comando de solo lectura, `npm run fitness:report`, evalúa los pacientes reales del servidor. El
spike de lectura midió 12,8 s de mediana por paciente, limitado por la búsqueda de condiciones
que la ficha ya hace (research R1).

## Technical Context

**Language/Version**: TypeScript 6 (strict), Node 24 para scripts (tsx)

**Primary Dependencies**: las del proyecto (dayjs para fechas, tipos `fhir/r4`); sin dependencias
nuevas

**Storage**: N/A (el semáforo y la vigencia no se guardan, D15 y constitución V)

**Testing**: Vitest table-driven; fixtures de Synthea en `src/fhir/__fixtures__`

**Target Platform**: navegador (Fase 7) y Node (reporte), con el mismo código

**Project Type**: SPA web + scripts; esta spec solo agrega dominio, mapper y un script

**Performance Goals**: resumen de un paciente en < 20 s con el servidor actual (medido 12,8 s
mediana, 17,6 s máx.); reporte de todos los pacientes activos en < 5 min (SC-005)

**Constraints**: funciones puras sin I/O ni reloj (`today` como parámetro); búsquedas acotadas por
paciente y código; solo lectura; nunca imprimir el token

**Scale/Scope**: ~14 reglas, 13 pacientes activos en el servidor

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Challenge First | El semáforo explicable es el núcleo del challenge; sin pantallas para llegar antes a la Fase 7 |
| II. FHIR R4 | Solo lecturas con búsquedas estándar; verapamilo entra al catálogo con RxNorm + ATC y pasa `validate-codes` (R2) |
| III. Secretos | El reporte usa el cliente de scripts (token solo del entorno, salida con `safe()`) |
| IV. Reglas puras y testeadas | Todo el motor en `src/domain/` sin I/O; tests table-driven con bordes y casos del brief; razones con regla, valor, fecha y recurso de origen; cortes citados de la Guía MINSAL (brief §3.2) en `docs/terminology/fitness-rules.md`; el mapper FHIR con tests |
| V. Apoyo a la decisión | No se guarda; dato faltante o no evaluable → amarillo, nunca verde (FR-008); Lake Louise fuera (FR-007); disclaimer en el resultado (FR-010) |
| VI. Privacidad | Solo lectura de datos ficticios; el reporte muestra nombre y edad solo en la terminal local |
| VII. Rendimiento | Búsquedas acotadas en paralelo, reutilizando las de la ficha (R1); la lista de pacientes no calcula el semáforo |
| VIII. Simplicidad | Sin hook de React hasta que exista pantalla (R1); sin dependencias nuevas |

**Resultado:** sin violaciones. Re-evaluado tras el diseño: sin cambios.

## Project Structure

### Documentation (this feature)

```text
specs/007-fitness-engine/
├── spec.md
├── plan.md              # este archivo
├── research.md          # R1–R11 (spike de lectura)
├── data-model.md        # resumen, razón, resultado, vigencia
├── quickstart.md        # validación
├── contracts/
│   ├── fitness-engine.md   # funciones del dominio y catálogo de reglas
│   ├── fhir-reads.md       # búsquedas del resumen (solo lectura)
│   └── fitness-report.md   # comando y su salida
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
src/domain/
├── fitness/
│   ├── types.ts             # FitnessSnapshot, Measured, Reason, FitnessResult, RuleId
│   ├── catalog.ts           # contraindicaciones y diagnósticos por clave del catálogo (R3); clases ATC (R2)
│   ├── rules.ts             # una función por regla
│   ├── evaluate.ts          # evaluateFitness(snapshot, today): color, razones ordenadas, notas
│   └── *.test.ts            # tabla de casos por regla, bordes y casos del brief §8
├── validity.ts (+ test)     # examValidity, chestXrayStatus
└── cockcroftGault.ts (+ test)

src/fhir/
├── fitnessSearch.ts (+ test)    # parámetros de las búsquedas del resumen (reutiliza chartSearch, evaluationSearch, occupationalSearch)
├── fitnessSnapshot.ts (+ test)  # toSnapshot(resources, today): mapper puro FHIR → resumen
└── codes.ts                     # + verapamilo

scripts/
├── fitness-report.mts           # npm run fitness:report (solo lectura)
└── spikes/fitness-spike.mts     # npm run spike:fitness

docs/terminology/fitness-rules.md  # reglas, cortes, fuentes y clasificación
```

**Structure Decision**: dominio puro en `src/domain/fitness/` (varias reglas, por eso carpeta) y
`validity.ts`/`cockcroftGault.ts` sueltos como pide el PLAN; mapper y búsquedas en `src/fhir/`
compartidos por el reporte y, en la Fase 7, por la UI.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
