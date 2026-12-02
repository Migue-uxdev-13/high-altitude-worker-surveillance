# Implementation Plan: Seed completo de datos de prueba

**Branch**: `010-full-seed` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/010-full-seed/spec.md`. Sin pantallas. Decisiones: un
solo `npm run seed`; tres evaluaciones para PA e IMC; `--reset` limitado a los trabajadores del seed,
con `--yes` y sin ejecutarse contra el servidor.

## Summary

Un comando de desarrollo, `npm run seed`, que carga en orden las empresas y faenas (más una nueva a
5.600 m) y siete trabajadores ficticios que cubren los casos de la sección 8 del brief: los 3 de la
spec 008 y 4 nuevos (PA 145/92 sin HTA, IMC 36, examen vencido a los 52 años y faena a 5.600 m sin
test de esfuerzo), con historial de tres controles para PA e IMC. Reutiliza los builders de la app
y es idempotente. `--reset` arma un plan de borrado puro limitado a los trabajadores del seed y solo
borra con `--yes`, que no se ejecuta en esta spec. Los tests pasan cada trabajador por el motor de
la spec 007 y comparan color y regla. Además, el motor pasa a exigir Framingham a toda edad
(aclaración 4), y Camila y Valentina reciben una evaluación con Framingham para seguir verdes. El seed también agrega
un Framingham bajo a los demás pacientes activos adultos que no lo tienen (aclaración 5).

## Technical Context

**Language/Version**: TypeScript 6 (strict), Node 24 (script con `tsx`)

**Primary Dependencies**: las de la app (builders FHIR, dayjs); sin dependencias nuevas

**Storage**: servidor FHIR del challenge vía el cliente de scripts (`scripts/spikes/lib.ts`)

**Testing**: Vitest (datos del seed, color esperado por el motor, plan de reset); corrida real del
seed y del reset sin `--yes` (quickstart)

**Target Platform**: terminal del desarrollador (Windows / CI no lo corre)

**Project Type**: script de desarrollo dentro de la SPA

**Performance Goals**: carga completa en < 2 min contra el servidor (≈ 1 s por recurso, ~60
recursos nuevos); segunda corrida solo lecturas

**Constraints**: solo datos ficticios con la etiqueta `seed`; nunca imprimir token ni URL base;
`--reset --yes` no se ejecuta (FR-014); no borra empresas, faenas ni recursos `app`

**Scale/Scope**: 7 trabajadores, 1 faena nueva, 8 evaluaciones nuevas, 1 comando

## Constitution Check

| Principio | Cumplimiento |
|---|---|
| I. Challenge First | Datos para demostrar el Hito B con los casos del brief |
| II. FHIR R4 | Mismos recursos y builders de las specs 002, 005 y 006; sin códigos nuevos |
| III. Secretos | Token solo en el entorno del script; salida sin token ni URL base (FR-008) |
| IV. Reglas puras | `planSeedReset` puro con tests; el resultado esperado de cada trabajador se comprueba con `evaluateFitness` |
| V. Apoyo a la decisión | El seed no guarda semáforos; solo datos clínicos ficticios |
| VI. Privacidad | Solo datos ficticios con etiqueta; el borrado del reset deja `AuditEvent` |
| VII. Rendimiento | Lecturas de un resultado para la idempotencia; un trabajador a la vez para informar por elemento |
| VIII. Simplicidad | Un comando en vez de tres; reutiliza `buildSeedTransaction`, `findPatientDependents` y `buildDeleteTransaction` |

**Resultado:** sin violaciones. Re-evaluado tras el diseño: sin cambios.

## Project Structure

### Documentation (this feature)

```text
specs/010-full-seed/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/seed-cli.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/domain/fitness/rules.ts (+ tests)  # Framingham necesario a toda edad (research R6)
docs/terminology/fitness-rules.md      # regla missing-data

src/fhir/
├── seedWorksites.ts (+ test)      # + faena Cima Blanca (5.600 m)
├── seedSurveillance.ts (+ test)   # + 4 trabajadores, expected 'yellow', expectedRule
├── seedFramingham.ts (+ test)     # Framingham de otros pacientes activos (puro)
└── seedReset.ts (+ test)          # planSeedReset (puro)

scripts/
├── seed.mts                       # npm run seed [-- --reset [--yes]]
├── seed-worksites.mts             # se elimina
└── seed-surveillance.mts          # se elimina

package.json · CLAUDE.md · README.md · docs/HANDOFF.md · docs/PLAN.md
```

**Structure Decision**: datos y lógica pura en `src/fhir/` (como las specs 006 y 008), un solo
script en `scripts/`.

## Complexity Tracking

Sin violaciones de la constitución que justificar.
