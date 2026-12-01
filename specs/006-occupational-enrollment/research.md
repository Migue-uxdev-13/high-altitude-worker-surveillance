# Research: Datos ocupacionales e inscripción (spec 006)

> Fase 0 del plan. Spike: `scripts/spikes/enrollment-spike.mts` (`npm run spike:enrollment`), corrido
> el 2026-12-01 contra el servidor del challenge con datos etiquetados y limpieza al final (quedaron
> 0 recursos). Decisiones de la evaluación de diseño (DS57–DS65) incluidas.

## R1. Recurso de la asignación y búsqueda por faena (aclaración 2026-12-01)

- **Decisión:** Observation estilo ODH (LOINC 11341-5, `social-history`, `effectivePeriod`) con la
  faena en `focus` (buscable) y en la extensión local `worksite`. Una Observation por asignación.
- **Spike (c)(d):** `Observation?code=…|11341-5&focus=Location/{id}&date=gt{hoy}&_summary=count` →
  el total correcto en 0,18 s; tras un cambio de faena, la antigua da 0 y la nueva 1.
- **Alternativas:** EpisodeOfCare (sin campos para faena, turno, altitud; extensiones no buscables);
  EpisodeOfCare + Observation (dos recursos por asignación).

## R2. Asignación vigente = periodo sin fin, con búsqueda por fecha

- **Decisión:** vigente = `effectivePeriod` sin `end`. Se busca con `date=gt{hoy}`: en FHIR, un
  periodo abierto se extiende al infinito y coincide; un periodo con `end` ≤ hoy no. Como las fechas
  de término no pueden ser futuras (FR-013), no hay falsos positivos.
- **Spike (e)(f):** la asignación vigente del paciente con `subject` + `code` + `date=gt{hoy}`,
  `_sort=-date`, `_count=1` en 0,19 s; una asignación terminada ayer queda fuera; una cerrada hoy
  también.
- **Hoy** se calcula en la zona horaria local del navegador (`YYYY-MM-DD`).
- **Más de una abierta** (DS65): se piden hasta 2 con `_count=2`; si llegan 2, la más reciente es
  la vigente y se muestra la alerta "Open period" con el texto **"Correct the older one at the
  source"** (decisión de la evaluación: *End exposure* cierra solo la vigente).
- **Alternativas:** extensión ODH `isCurrentJob` (no buscable y se desactualiza); un componente de
  estado (redundante con el periodo).

## R3. Transacciones de inscripción, cambio y término (FR-005, FR-007, FR-012–FR-014)

- **Spike (b):** `PUT Patient` con `If-Match` (RUT agregado) + `POST Observation` en una transacción:
  0,24 s. **(d):** `PUT` de la asignación vigente con `effectivePeriod.end` e `If-Match` + `POST` de
  la nueva: 0,20 s. Un `If-Match` vencido rechaza toda la transacción (spike 005 R5).
- **Decisión:**
  - Inscribir: transacción `[PUT Patient (solo si se agregó el RUT), POST Observation]`.
  - Cambiar de faena: `[PUT Observation vigente con end = fecha, POST Observation nueva con start =
    fecha]` (periodos contiguos, SC-004).
  - Terminar: `[PUT Observation vigente con end = fecha]`.
  - Todas con `Prefer: return=representation` para actualizar las cachés con la respuesta.
- **RUT duplicado:** antes de enviar, `Patient?identifier={RUN}|{rut}&_count=1` (0,18 s, spike h);
  si devuelve otro paciente, se bloquea con "This RUT belongs to another patient" y enlace (DS62).

## R4. Seed idempotente (FR-001, FR-002, SC-007)

- **Spike (a):** una transacción con Organizations y Locations con `ifNoneExist` por identificador:
  0,74 s; al repetirla, todas las entradas responden `200 OK` (ya existían) y no se duplican.
- **Decisión:** `scripts/seed-worksites.mts` (`npm run seed:worksites`): 4 empresas y 4 faenas
  ficticias de los diseños, con etiqueta `seed`:
  - Mandantes: *Minera Altiplano*, *Compañía Minera del Salar*. Contratistas: *Servicios Andinos*,
    *Transportes Puna*.
  - Faenas: *Pampa Norte* 3.100 m y *Cerro Alto* 4.200 m (Minera Altiplano); *Salar Blanco* 3.800 m
    y *Cumbre Andina* 5.520 m (Compañía Minera del Salar), con coordenadas ficticias en el norte de
    Chile.
  - Identificadores con sistemas del proyecto (`{BASE}/identifier/company-rut` con RUT ficticios,
    `{BASE}/identifier/worksite` con un código por faena), en lugar del `sii.cl` inventado de
    `fhir-modeling-decisions.md` §B.
  - Rol de empresa en `Organization.type` con el CodeSystem local `company-role` (`principal`,
    `contractor`), para el "· Principal / · Contractor" del diálogo (DS62).

## R5. Lecturas y su costo (FR-010, FR-011, FR-015, FR-016, DS57)

Medido: una búsqueda de 0–1 resultados 0,13–0,19 s; **`_include=Observation:subject` 10,6 s (spike
g)**, así que no se usa: los pacientes y las organizaciones se leen por id (0,13 s, cacheados).

| Vista | Lectura |
|---|---|
| Encabezado y sección (vigente) | `Observation?subject&code&date=gt{hoy}&_sort=-date&_count=2` |
| Historial | `searchByOffset(Observation, {subject, code}, sort -date, max 50)` |
| Columna de la lista | Una búsqueda de vigente por fila (20 en paralelo, misma query y clave que el encabezado) |
| Worksites | `searchByOffset(Location, {identifier: sistema de faena})`; mandante por id; conteo por faena con `_summary=count` en paralelo |
| Detalle de faena | `Location` por id; inscritos con `searchByOffset(Observation, {code, focus, date=gt{hoy}})`; paciente por id por fila |
| Home (DS57) | `Location` `_summary=count` + `Observation?code&date=gt{hoy}&_tag={app}&_summary=count` |

Todas con duplicación a los 2 s (`hedge.ts`) y estados propios (constitución VII).

## R6. Cachés tras escribir (constitución VII)

- Inscribir, cambiar o terminar: la respuesta de la transacción reemplaza la vigente del paciente
  (`['surveillance', patientId]`, que comparten encabezado, sección y columna), se antepone o
  actualiza en el historial, y el Patient se actualiza si cambió el RUT.
- Conteos de faena: se ajustan en caché (+1 en la faena nueva, −1 en la anterior) sin volver a
  contar.

## R7. Códigos y CodeSystems (FR-017)

- **LOINC nuevos en el catálogo** (grupo `social-history`): 11341-5 *History of Occupation* y
  74159-5 *Work schedule* (NIOSH); se validan con `validate-codes` en la implementación.
- **CodeSystems locales** (`{BASE}/CodeSystem/…`): `exposure-type` (`chronic`, `sporadic`),
  `work-shift` (`7x7`, `4x3`, `14x14`, `10x10`, `5x2`, `other`), `company-role` (`principal`,
  `contractor`), y `altitude-surveillance` para los códigos de componente (`exposure-type`,
  `worksite-altitude`). Reemplazan los nombres en español de `fhir-modeling-decisions.md` §B.
- **Extensiones:** `http://hl7.org/fhir/us/odh/StructureDefinition/odh-Employer-extension`
  (Reference(Organization)) y local `{BASE}/StructureDefinition/worksite` (Reference(Location)). No
  se usa `isCurrentJob` (R2).
- **Altitud extrema:** se deriva (≥ 5.500 m, D18); no se guarda un código "extrema".

## R8. Decisiones de la evaluación de diseño

- Tabaquismo: manda lo implementado (*Current* / *Former* / *Never*); el canvas quedó atrás.
- Texto de "Open period": "Correct the older one at the source" (R2).
- Tarjeta *Worksites* en Home (DS57): entra en esta spec (R5).
- Mensaje de Framingham cuando faltan datos (`EvaluationWizardScoresMissing`): nombra el paso de cada
  dato ("total cholesterol and HDL (Laboratory step), blood pressure (Vital signs step)"); es un
  ajuste menor de `framinghamSuggestion` (Fase 4).
- `ChangeWorksiteDialog` muestra una fecha de ejemplo futura; la regla "no futura" (FR-012) se
  mantiene.
- Paciente archivado: sección de solo lectura, sin acciones (nota del canvas).
