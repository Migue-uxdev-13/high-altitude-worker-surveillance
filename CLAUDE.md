# CLAUDE.md

App web FHIR R4 de vigilancia de salud para trabajadores mineros expuestos a gran altitud
(Medblocks FHIR App Challenge). Dominio y contexto: [docs/vigilancia-gran-altitud-brief-fhir.md](docs/vigilancia-gran-altitud-brief-fhir.md).

## Documentos: cuándo consultarlos

| Documento | Cuándo |
|---|---|
| [.specify/memory/constitution.md](.specify/memory/constitution.md) | **Siempre.** Prevalece sobre todo lo demás (stack, idiomas, quality gates) |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Al iniciar una sesión: estado actual, siguiente paso y comportamientos medidos del servidor |
| [docs/PLAN.md](docs/PLAN.md) | Decisiones D1–D22, fases e hitos |
| [docs/INFORMATION-ARCHITECTURE.md](docs/INFORMATION-ARCHITECTURE.md) | Antes de tocar pantallas, rutas o flujos |
| [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) y [docs/design/screens/](docs/design/screens/README.md) | Antes de implementar UI: tokens, componentes, pantallas de Claude Design y decisiones DS* |
| [docs/fhir-modeling-decisions.md](docs/fhir-modeling-decisions.md) | Antes de modelar recursos, extensiones o códigos |
| `specs/NNN-*/` | La spec activa, definida en `.specify/feature.json` (spec, plan, tasks, contracts) |
| `docs/spikes/`, `docs/terminology/` | Evidencia técnica (eliminación, latencia, validación de códigos) |

## Flujo de trabajo

- Spec Kit: `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` →
  `/speckit-analyze` → `/speckit-implement`.
- Una rama por spec (`NNN-nombre`), integrada a `main` mediante PR. `main` está protegida:
  la CI (`ci`) es obligatoria y no hay push directo.
- Commits en inglés, con prefijo (`feat:`, `fix:`, `docs:`, `spec:`, `plan:`, `tasks:`,
  `test:`, `chore:`) y terminados con la línea de atribución `Co-Authored-By` de Claude.
- No hacer push ni abrir PR sin que el usuario lo pida.

## Comandos

Se completan cuando exista el proyecto (definición en
[specs/001-foundations/contracts/cli-scripts.md](specs/001-foundations/contracts/cli-scripts.md)):

```bash
npm run dev            # SPA + proxy /api/fhir (lee .env.local)
npm test               # Vitest
npm run typecheck
npm run lint
npm run validate-codes # catálogo src/fhir/codes.ts contra tx.fhir.org
npm run seed           # datos de prueba (010): faenas, 7 trabajadores del brief §8 y Framingham de los activos (idempotente)
                       # --reset lista lo que borraría de los trabajadores del seed; --reset --yes borra (no usar sin pedirlo)
npm run fitness:report # semáforo y vigencia de cada paciente activo (007), solo lectura
npm run spike:delete   # experimentos de eliminación (limpia por tag)
npm run spike:latency  # tiempos de búsqueda
npm run spike:chart    # latencia de las consultas de la ficha (003)
npm run spike:chart-survey # inventario de condiciones y medicamentos; --fixtures N guarda fixtures
npm run spike:entry    # escrituras de la 005: transacción, anulación, If-Match (limpia al final)
npm run spike:enrollment # búsquedas y transacciones de la 006: focus, date=gt, cambio de faena (limpia)
npm run spike:fitness  # lecturas del resumen del semáforo (007): tiempos y datos presentes, solo lectura
npm run spike:decision # decisión de aptitud (008): crear, buscar por código local y anular (limpia)
npm run spike:trends   # tendencias y aclimatación (009): cuentas, series y lecturas por control, solo lectura
```

## Reglas que no se negocian

- El token FHIR vive **solo** en el proxy (`FHIR_TOKEN`, sin prefijo `VITE_`). Nunca imprimirlo en
  logs, scripts ni mensajes.
- No leer ni mostrar el contenido de `.env.local`; cargarlo solo como entorno de los comandos.
- Solo datos ficticios; todo recurso creado lleva el `meta.tag` del proyecto (`src/fhir/tags.ts`).
- Editar recursos FHIR sobre el original con `If-Match`, sin perder datos ajenos (por ejemplo de
  Synthea).
- Las reglas clínicas son funciones puras en `src/domain/` con tests; el semáforo es apoyo a la
  decisión y no se guarda.
- Todo código clínico nuevo se agrega a `src/fhir/codes.ts` y pasa `validate-codes`.

## Entorno

- Windows (PowerShell y Git Bash), Node 24. Spec Kit usa scripts PowerShell (`.specify/scripts/powershell/`).
- `uv` se invoca como `python -m uv` (no está en el PATH).
- El servidor FHIR responde las búsquedas en 10–40 s: usar timeouts largos en scripts y pruebas.
