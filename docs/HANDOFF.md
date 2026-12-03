# Handoff: estado del proyecto y cómo continuar

> **Fecha:** 2026-12-01 · **Último merge:** PR #15 en `main`. **Hito A entregado** (specs 001–004); **Fase 4 del Hito B en producción** (spec 005 + PR #15).
> Es un traspaso para retomar en una sesión nueva. Las reglas y el mapa de documentos están en
> [`CLAUDE.md`](../CLAUDE.md); aquí solo va el **estado**, lo **aprendido** y el **siguiente paso**.

## 1. Estado

| | |
|---|---|
| Producción | <https://high-altitude-worker-surveillance.vercel.app>: Home (`/`), pacientes (lista, búsqueda, alta, edición, archivo y eliminación), ficha clínica (signos vitales con historial, condiciones y medicamentos) y registro de datos clínicos (asistente de evaluación, pestaña *Evaluations*, agregar condición y medicamento, anulación con auditoría) |
| Repositorio | `Migue-uxdev-13/high-altitude-worker-surveillance`, `main` protegida (check `ci` obligatorio, sin push directo, aplica también a admins) |
| Previews | Vercel, protegidos con Vercel Authentication (solo el responsable los abre) |
| Tests | 774 unitarios + `npm run e2e:patients` (11/11 contra el servidor; requiere `npm run dev`) |

### Specs

| Spec | Estado | Notas |
|---|---|---|
| `001-foundations` | ✅ 38/38 | Proxy seguro, cliente FHIR, CI, catálogo de 43 códigos validados, spikes |
| `002-patient-management` | ✅ 34/34 | T032 revisado a mano por el responsable |
| `003-patient-chart` | ✅ 27/27 | Ficha clínica: signos vitales con historial, condiciones y medicamentos |
| `004-challenge-delivery` | ✅ 19/19 | Verificación en producción, README en inglés (D24), About completa, versión 0.1.0. Etiqueta `v0.1.0-challenge` sobre `d610d96` |
| Home (PR #11, sin spec) | ✅ | Pantalla de inicio (DS38–DS41) con perfil de demostración fijo, *Recently opened* en `localStorage`, logo → Home, botón × en la búsqueda |
| `005-clinical-data-entry` | ✅ 39/39 | Asistente de evaluación (6 pasos, una transacción), pestaña *Evaluations* y detalle, agregar condición y medicamento, anulación con auditoría. D25 (total Lake Louise), D26 (Framingham local) |
| PR #15 (sin spec) | ✅ | Tabaquismo en *Scores*, Framingham chileno sugerido y sobrescribible (D27, `docs/terminology/framingham-chile.md`), revisión con tiles por grupo |
| `006-occupational-enrollment` | ✅ | Inscripción en vigilancia (RUT si falta, aviso SEREMI), cambio de faena y término con historial, badge y sección en *Overview*, columna *Surveillance*, `/worksites` y tarjeta en Home; seed de faenas cargado en el servidor (hoy `npm run seed`) |
| `007-fitness-engine` | ✅ | Motor de reglas sin pantallas: semáforo con razones trazables (`evaluateFitness`), vigencia (`examValidity`), Cockcroft-Gault, mapper FHIR → resumen (`toSnapshot`) y `npm run fitness:report` de solo lectura. Reglas y fuentes en `docs/terminology/fitness-rules.md` |
| `008-surveillance-tab` | ✅ | Pestaña *Surveillance*: semáforo con razones expandibles y nota SEREMI, decisión de aptitud (`DiagnosticReport` local, vigencia del examen, restricciones, anulación), exposición, tabla de 6 exámenes, punto de color en la pestaña y semáforo compacto en *Overview*; trabajadores de prueba Camila Rojas, Rodrigo Muñoz y Valentina Díaz (hoy en `npm run seed`) |
| `009-trends-acclimatization` | ✅ | Sección *Trends* en *Surveillance* (cerrada; Hb con cortes por sexo, PA 139/89, IMC 30/35, SpO₂; Recharts en diferido) y pestaña *Acclimatization* (tabla por subida con ventana de 7 días, alerta "Descend or treat", ícono en la pestaña, *New acclimatization control* con tipo sugerido). `npm run spike:trends` |
| `010-full-seed` | 🔄 en PR | `npm run seed` único (reemplaza `seed:worksites` y `seed:surveillance`): faenas + Cima Blanca 5.600 m, 7 trabajadores del brief §8 (Camila verde, Rodrigo rojo Hb, Valentina Lake Louise 7, Matías amarillo PA 145/92, Fernanda rojo IMC 36, Jorge amarillo examen vencido, Ignacio rojo faena extrema) y Framingham de ejemplo para los activos adultos. Framingham necesario a toda edad. `--reset` en seco; `--reset --yes` no se ha corrido (decisión del responsable) |
| PR 011 (sin spec) | ✅ PR #22 | Formulario propio *New acclimatization control* (`/patients/:id/acclimatization/new?type=`): control, fecha, profesional, PA, SpO₂ y Lake Louise, con la alerta "Descend or treat" en vivo; exige al menos un valor; nota de Lake Louise opcional a las 24 y 48 h en exposición esporádica. Guarda con la misma transacción de evaluación y deja los valores en la caché de la pestaña. El asistente *New evaluation* ya no ofrece los tipos `acclimatization-*` |
| PR 012 (sin spec) | 🔄 en PR | Lista de pacientes (D28): búsqueda por nombre o RUT (también parcial), orden por Name, Age y Gender en los encabezados, *Advanced search* con todos los filtros (vigilancia, sexo, aptitud, archivados; faena, empresa, cargo, exposición y extrema altitud de la asignación vigente) en la URL, columnas *Age* y *Fitness* (última decisión y vigencia). Filtros de asignación → `_id` / `_id:not` |

## 2. Siguiente paso

1. Pendientes sin bloquear:
   - contrastar el Framingham sugerido con la calculadora oficial del PIFRECV (D27);
   - revisar a mano la vista a 375 px del asistente;
   - que una persona externa siga el README (SC-003 de la 004).
   El paciente de prueba "Spike Evaluacion Prueba" queda archivado a propósito (decisión del
   responsable).
   - revisar a mano la vista a 375 px de *Trends* y *Acclimatization* (spec 009).
2. El Hito B quedó completo con las specs 006 a 010 (Fases 5 a 8). Siguiente: revisar la entrega
   del Hito B (README, About, verificación en producción) y los pendientes de arriba.
   `npm run seed -- --reset --yes` no se usa sin que el responsable lo pida.

**Lo que ya sirve para el Hito B:**
- `searchByOffset` (`src/fhir/offsetSearch.ts`): toda lista de recursos debe leerse así (D23).
- `SectionCard` + `sectionState` (`src/components/`): base de las pestañas *Surveillance* y
  *Acclimatization*.
- `src/domain/vitals.ts`, `conditions.ts` y `medications.ts`: insumos del motor de reglas (Fase 6).
- El paciente creado en la app con RUT se excluyó de las capturas públicas; usar solo
  pacientes Synthea o claramente ficticios en material público.
- De la 005: `evaluationKeys` y `useEvaluationGroup` (`src/features/evaluations/api.ts`) para leer
  evaluaciones; `src/fhir/enteredInError.ts` para anular cualquier recurso con auditoría; los
  CodeSystems locales en `src/fhir/profiles.ts` y `docs/fhir-profiles.md`.

## 3. Comportamientos del servidor HAPI del challenge (medidos)

| Comportamiento | Consecuencia en el código |
|---|---|
| Cada búsqueda cuesta ~1 s por resultado devuelto (incluso con `_elements=id` o `_summary`); 0–1 resultados o `GET Type/id` ≈ 0,13 s | Lista por conteo + búsquedas `_count=1&_offset=k` en paralelo (PLAN D23); en la ficha, último valor por concepto con `_count=1` |
| ~7 % de las peticiones quedan pegadas 10–24 s al azar; las demás, en paralelo, responden normal | Lecturas rápidas duplicadas a los 2 s (`src/fhir/hedge.ts`); el proxy cancela la perdedora |
| No protege referencias; ignora `_cascade`; `$everything`, `$expunge` y `$get-resource-counts` → 403 | Eliminación: dependientes por tipo + transacción (`src/fhir/patientDependents.ts`) |
| Una transacción que borra a la vez un registro y otro que apunta a él (`derivedFrom`, `hasMember`, `result`) falla con HTTP 500 HAPI-0389 (`OptimisticLockException` en `HFJ_RES_LINK`) y no borra nada. Pasó al borrar a un paciente con IMC y Framingham calculados (2026-12-03) | Borrado por fases: primero los registros que apuntan a otros, luego el resto con el paciente y la auditoría (`deletionPhases`, `buildDeletePhaseTransactions`) |
| `_revinclude=*` tarda ~3,5 min y descarta los `include` si hay `_count` | No usarlo |
| `:contains` deshabilitado (HAPI-1258) | Búsqueda por prefijo con `name` |
| `_sort=family,given` omite pacientes | Usar `_sort=family` |
| Reutiliza resultados de búsquedas idénticas | El cliente envía `Cache-Control: no-cache`; el proxy lo reenvía |
| `AuditEvent?entity=` omite eventos existentes | Verificar la auditoría con `_tag` |
| Repite el id del tenant en mensajes de error | El proxy lo enmascara como `[tenant]` |
| En Vercel, la función recibe la URL original + el parámetro `path` del rewrite; el import debe usar `.js` | Resuelto en `server/fhirProxy.ts` y `api/fhir.ts` |
| Transacción de 26 recursos con `urn:uuid` y `Prefer: return=representation` ≈ 0,7 s, devuelve cada recurso con su ETag | La evaluación se guarda en una transacción y el detalle se siembra con la respuesta (spec 005 R2) |
| Un `If-Match` vencido dentro de una transacción → 409 y no cambia nada | Conflicto de anulación atómico (spec 005 R5) |
| No valida el invariante con-5 de `Condition` | La app igual quita `clinicalStatus` al anular (constitución II) |
| `focus` está indexado; `date=gt{hoy}` sobre un `effectivePeriod` abierto coincide y uno cerrado hoy o antes no | Asignación vigente = periodo sin fin, buscable por paciente y por faena (spec 006 R1, R2) |
| `_include=Observation:subject` ≈ 10,6 s | No usar `_include`: leer pacientes y empresas por id (spec 006 R5) |
| Reunir los datos del semáforo (18 lecturas en paralelo) tarda 12,8 s de mediana y 17,6 s de máximo; manda la búsqueda de condiciones. Traer todos los Encounter (Synthea, 20–37 por paciente) subía a 30,8 s | Leer solo las evaluaciones de la app (`evaluationListFilter`) y, en la UI, reutilizar las cachés de la ficha (spec 007 R1) |
| Tendencias y aclimatación (spike 009): `_summary=count` de 4 temas en paralelo 0,12–0,35 s; una serie de 14–20 puntos por posición < 1 s; 9 lecturas de un resultado por encuentro (3 controles) 0,39 s | Filas de *Trends* con cuenta + cachés; serie solo al abrir la fila; valores de un control solo de su encuentro (spec 009 R2–R5) |
| `_id=a,b` y `_id:not=a,b` (coma) responden ~0,2 s y se combinan con `gender`, `birthdate` y `_sort`; repetir `_id:not=a&_id:not=b` devuelve 0 (2026-12-02) | Filtros de la lista: el conjunto de inscritos se envía en un solo parámetro con coma (D28) |
| Ordenar por `gender` solo (empates) da filas repetidas al leer por `_offset` (19 únicas de 22); `gender,family`, `family,_id` y `-birthdate,_id` son estables y no omiten pacientes (2026-12-02) | Orden de columnas con desempate (D28) |
| `_summary=count` con `_elements` → HAPI-0304 (no se pueden combinar); `identifier={sistema}|` lista todos los pacientes con ese sistema | Índice de RUT para la búsqueda parcial sin `_elements` (D28) |

Evidencia: `docs/spikes/001-delete-and-latency.md` y `specs/002-patient-management/research.md` (R5, R5b, R6).

## 4. Acuerdos de trabajo con el responsable

- **Autonomía hasta el merge:** implementar, hacer push y abrir PRs sin preguntar. **Pedir
  aprobación solo para el merge**, y avisar explícitamente cuando el PR esté **completo** (una vez
  integró un PR antes de que llegara el último commit).
- **Esquema híbrido:** Opus implementa el núcleo y lo sensible a seguridad, y revisa todo. Los
  subagentes Sonnet trabajan en worktrees (`.claude/worktrees/`, ignorado por git) con lógica pura
  acotada y firmas exactas en el prompt. Al lanzarlos, indicar el commit base y pedir que lo
  verifiquen: los worktrees suelen arrancar desde `main`.
- **Validar contra el servidor real antes de pedir el merge** (e2e + navegador): en la 002 eso
  destapó 5 problemas que los tests unitarios no podían ver.
- Conversación en español; la UI y el código en inglés; las specs y los documentos en español.

## 5. Consejos de entorno

- Windows: PowerShell y Git Bash; `uv` se invoca con `python -m uv`; Node 24.
- **Vite deja procesos huérfanos** en `:5173` cuando Claude Code mata un proceso en segundo plano
  por falta de memoria: el servidor responde, pero sin el proxy (devuelve `index.html` en
  `/api/fhir`). Revisar con `Get-NetTCPConnection -LocalPort 5173` y detener ese PID.
- Vite 8 no permite dos servidores de desarrollo en el mismo proyecto.
- `tsx` con `await` en el nivel superior necesita un archivo `.mts`.
- Para exportar datos del servidor, nunca imprimir el token ni la URL base (`.env.local` solo se
  carga como entorno).

## 6. Para empezar la próxima sesión

> Lee `CLAUDE.md` y `docs/HANDOFF.md`. El Hito A está entregado (specs 001–004) y la Home está en
> `main`. Luego empieza el Hito B con la Fase 4 de `docs/PLAN.md` usando Spec
> Kit. Para leer listas del servidor usa `searchByOffset` (`src/fhir/offsetSearch.ts`, PLAN D23).
