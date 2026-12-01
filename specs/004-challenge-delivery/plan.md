# Implementation Plan: Entrega del challenge

**Branch**: `004-challenge-delivery` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-challenge-delivery/spec.md`

## Summary

Cerrar el Hito A con cuatro entregables:

1. **Verificación en producción** contra los requisitos del challenge, los 10 pacientes de ejemplo y
   los estados transversales, registrada en `checklists/verification.md`. Las escrituras en
   producción (alta, edición, archivo, eliminación) solo se hacen con confirmación del responsable;
   si no, se cubren con `e2e:patients`.
2. **README en inglés** para terceros, con capturas, sin la URL del servidor ni credenciales. Lo
   verifica `check-secrets`, ampliado para revisar archivos.
3. **Página About** completa según el diseño, con la versión del build en el pie.
4. **Versión `0.1.0`** y etiqueta `v0.1.0-challenge` tras el merge.

## Technical Context

**Language/Version**: TypeScript 6 (strict), React 19, Node 24

**Primary Dependencies**: las existentes. Sin dependencias nuevas

**Storage**: N/A (sin cambios en recursos FHIR)

**Testing**: Vitest para el cambio de `check-secrets` (archivos y varias rutas); verificación manual
registrada para la UI y la producción

**Target Platform**: SPA en navegadores modernos; Vercel

**Project Type**: aplicación web (misma estructura que las specs 001–003)

**Performance Goals**: sin cambios (About es estática)

**Constraints**: ninguna credencial ni URL del servidor en README, capturas ni bundle; escrituras en
producción solo con confirmación

**Scale/Scope**: 1 página reescrita, 1 README, 3 capturas, 1 script ampliado, 1 checklist de
verificación, 1 etiqueta

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación | Estado |
|---|---|---|
| I. Challenge First | Fase 3, última del Hito A; verifica todos los requisitos antes de abrir el Hito B | ✅ |
| II. FHIR R4 Conformance | Sin cambios de modelado; el README documenta recursos y códigos usados | N/A |
| III. Secrets | README y capturas revisados por `check-secrets`; About sin URL (DS37); la versión llega por `define`, sin `VITE_` | ✅ |
| IV. Pure, tested functions | Sin reglas clínicas; el cambio de `check-secrets` lleva tests | ✅ |
| V. Decision support | About y README repiten "Decision support only" | ✅ |
| VI. Privacy & Auditability | Solo datos sintéticos en capturas; el paciente de prueba se archiva y elimina con auditoría | ✅ |
| VII. Performance-resilient UX | Se verifica en producción (estados transversales) | ✅ |
| VIII. Simplicity | Sin dependencias; contenido de About en el componente | ✅ |
| Idiomas (§Restricciones) | **Desviación:** README en inglés. Ver Complexity Tracking | ⚠️ justificada |

**Post-diseño (re-check):** sin violaciones nuevas; la única desviación es la de idioma, justificada abajo.

## Project Structure

### Documentation (this feature)

```text
specs/004-challenge-delivery/
├── plan.md · research.md · data-model.md · quickstart.md
├── contracts/deliverables.md   # README, About, check-secrets, etiqueta
├── checklists/
│   ├── requirements.md         # calidad de la spec
│   └── verification.md         # verificación en producción (se crea en /speckit-implement)
└── tasks.md                    # /speckit-tasks
```

### Source Code (repository root)

```text
README.md                         # REESCRITO en inglés
docs/
├── screenshots/                  # NUEVO: patients-list.jpg, patient-chart.jpg, new-patient-validation.jpg
├── PLAN.md                       # + D24 (excepción de idioma), aceptación Fase 3
└── HANDOFF.md                    # estado final del Hito A
package.json · package-lock.json  # version 0.1.0
vite.config.ts                    # define __APP_VERSION__
src/
├── globals.d.ts                  # NUEVO: declare const __APP_VERSION__
└── features/about/AboutPage.tsx  # REESCRITA (DS34, DS37)
scripts/
├── check-secrets.mjs             # acepta archivos y varias rutas
└── check-secrets.test.ts         # NUEVO
.github/workflows/ci.yml          # + check-secrets README.md docs/screenshots
```

**Structure Decision**: sin módulos nuevos; los cambios caen en los archivos existentes de cada
entregable.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `README.md` en inglés (la constitución pide documentación en español) | Los evaluadores del Medblocks FHIR App Challenge leen en inglés; el README es lo primero que ven del repositorio. Decisión del responsable del 2026-12-01, registrada como D24 | README en español: los evaluadores tendrían que traducir. README bilingüe: duplica el mantenimiento; descartado por el responsable |
