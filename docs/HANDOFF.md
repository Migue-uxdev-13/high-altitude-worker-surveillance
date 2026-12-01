# Handoff: estado del proyecto y cómo continuar

> **Fecha:** 2026-11-30 · **Último merge:** PR #8 (`fix/patient-list-latency`) en `main`; la spec 003 está en PR.
> Es un traspaso para retomar en una sesión nueva. Las reglas y el mapa de documentos están en
> [`CLAUDE.md`](../CLAUDE.md); aquí solo va el **estado**, lo **aprendido** y el **siguiente paso**.

## 1. Estado

| | |
|---|---|
| Producción | <https://high-altitude-worker-surveillance.vercel.app>: lista, búsqueda, alta, edición, archivo y eliminación de pacientes |
| Repositorio | `Migue-uxdev-13/high-altitude-worker-surveillance`, `main` protegida (check `ci` obligatorio, sin push directo, aplica también a admins) |
| Previews | Vercel, protegidos con Vercel Authentication (solo el responsable los abre) |
| Tests | 161 unitarios + `npm run e2e:patients` (11/11 contra el servidor; requiere `npm run dev`) |

### Specs

| Spec | Estado | Notas |
|---|---|---|
| `001-foundations` | ✅ 38/38 | Proxy seguro, cliente FHIR, CI, catálogo de 43 códigos validados, spikes |
| `002-patient-management` | ✅ 33/34 | Pendiente **T032**: revisar la vista a 375 px y la accesibilidad básica (el redimensionado automático de Chrome no funcionó) |
| `003-patient-chart` | 🔄 en PR | Ficha clínica: signos vitales con historial, condiciones y medicamentos. Cierra el **Hito A** al integrarse |

## 2. Siguiente paso: spec 003 (ficha del paciente)

Alcance según `docs/PLAN.md` Fase 2, `docs/INFORMATION-ARCHITECTURE.md` §5.5 y §7, y las pantallas
`PatientChart*.dc.html` (DS29, DS30, DS36):
- **Signos vitales:** PA, FC, T°, FR, SpO₂, talla, peso e IMC, con último valor, fecha e historial.
- **Condiciones activas:** enfermedades separadas de los hallazgos (D11).
- **Medicamentos activos:** MedicationRequest + MedicationStatement (D10).
- **Encaje:** se agrega en `src/features/patients/PatientPage.tsx`, reemplazando el placeholder
  "Clinical summary arrives in the next release.".

**Insumos ya listos:**
- Catálogo con conjuntos de códigos equivalentes en `src/fhir/codes.ts` (`codesFor(key)`, incluye
  SpO₂ 2708-6 y 59408-5).
- Componentes de diseño: `docs/design/components/VitalTile.md` y `SectionCard.md`.
- Estados por sección: `PatientChartStates.dc.html`.

**Restricciones medidas que la 003 debe respetar:**
- Las búsquedas **por paciente** tardan de 10 a 25 s, y el tiempo crece con la cantidad de recursos
  devueltos (~0,8 s por recurso): pedir **solo los códigos necesarios** y páginas pequeñas.
- Una consulta por sección, en paralelo, y cada sección con su propio estado (constitución VII).
- Los pacientes Synthea **no tienen SpO₂** y casi no tienen temperatura: el estado "No data" es
  esperado.
- Hay muchos "hallazgos" sociales registrados como Condition (D11).

**Flujo:** `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` →
`/speckit-implement`, con el esquema híbrido (abajo).

## 3. Comportamientos del servidor HAPI del challenge (medidos)

| Comportamiento | Consecuencia en el código |
|---|---|
| Cada búsqueda cuesta ~1 s por resultado devuelto (incluso con `_elements=id` o `_summary`); 0–1 resultados o `GET Type/id` ≈ 0,13 s | Lista por conteo + búsquedas `_count=1&_offset=k` en paralelo (PLAN D23); en la ficha, último valor por concepto con `_count=1` |
| ~7 % de las peticiones quedan pegadas 10–24 s al azar; las demás, en paralelo, responden normal | Lecturas rápidas duplicadas a los 2 s (`src/fhir/hedge.ts`); el proxy cancela la perdedora |
| No protege referencias; ignora `_cascade`; `$everything`, `$expunge` y `$get-resource-counts` → 403 | Eliminación: dependientes por tipo + transacción (`src/fhir/patientDependents.ts`) |
| `_revinclude=*` tarda ~3,5 min y descarta los `include` si hay `_count` | No usarlo |
| `:contains` deshabilitado (HAPI-1258) | Búsqueda por prefijo con `name` |
| `_sort=family,given` omite pacientes | Usar `_sort=family` |
| Reutiliza resultados de búsquedas idénticas | El cliente envía `Cache-Control: no-cache`; el proxy lo reenvía |
| `AuditEvent?entity=` omite eventos existentes | Verificar la auditoría con `_tag` |
| Repite el id del tenant en mensajes de error | El proxy lo enmascara como `[tenant]` |
| En Vercel, la función recibe la URL original + el parámetro `path` del rewrite; el import debe usar `.js` | Resuelto en `server/fhirProxy.ts` y `api/fhir.ts` |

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

> Lee `CLAUDE.md` y `docs/HANDOFF.md`. Si el PR de `003-patient-chart` está integrado, el Hito A
> está completo: sigue con la Fase 3 de `docs/PLAN.md` (entrega del challenge: About, revisión de
> estados transversales y despliegue verificado) antes de cualquier spec del Hito B (constitución I).
> Para leer listas del servidor usa `searchByOffset` (`src/fhir/offsetSearch.ts`, PLAN D23).
