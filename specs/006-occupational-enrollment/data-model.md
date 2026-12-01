# Data model: Datos ocupacionales e inscripción (spec 006)

> `{BASE}` = `https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir`. Lo creado por
> la app lleva `meta.tag` `app`; lo del seed, `seed` (D20). Decisiones en [research.md](./research.md).

## 1. Empresa: `Organization` (seed)

| Elemento | Valor |
|---|---|
| `identifier` | `{BASE}/identifier/company-rut` · RUT ficticio normalizado |
| `name` | p. ej. "Servicios Andinos" |
| `type` | `{BASE}/CodeSystem/company-role` · `principal` \| `contractor` |
| `active` | `true` |

## 2. Faena: `Location` (seed)

| Elemento | Valor |
|---|---|
| `identifier` | `{BASE}/identifier/worksite` · código (p. ej. `cerro-alto`) |
| `status` · `mode` | `active` · `instance` |
| `name` | p. ej. "Cerro Alto" |
| `physicalType` | `location-physical-type#si` (Site) |
| `position` | `latitude`, `longitude`, **`altitude` en metros** |
| `managingOrganization` | `Organization/{mandante}` |

Derivado: **extrema** si `position.altitude` ≥ 5.500 (D18).

## 3. Asignación laboral: `Observation` estilo ODH

| Elemento | Valor | Notas |
|---|---|---|
| `meta.tag` | `app` | |
| `status` | `final` | |
| `category` | `observation-category#social-history` | |
| `code` | LOINC 11341-5 *History of Occupation* | |
| `subject` | `Patient/{id}` | |
| `focus` | `[Location/{faena}]` | **buscable por faena** (R1) |
| `effectivePeriod` | `start` (obligatorio) · `end` (solo al cerrar) | vigente = sin `end` (R2) |
| `valueCodeableConcept.text` | cargo u ocupación (≤ 100) o "Not specified" | |
| `extension[odh-Employer]` | `valueReference` → `Organization/{empleador}` (con `display`) | |
| `extension[{BASE}/StructureDefinition/worksite]` | `valueReference` → `Location/{faena}` (con `display`) | |
| `component[exposure-type]` | `{BASE}/CodeSystem/altitude-surveillance#exposure-type` → `valueCodeableConcept` `{BASE}/CodeSystem/exposure-type` `chronic` \| `sporadic` | |
| `component[work-shift]` | LOINC 74159-5 → `valueCodeableConcept` `{BASE}/CodeSystem/work-shift` `7x7` · `4x3` · `14x14` · `10x10` · `5x2` · `other` | |
| `component[worksite-altitude]` | `…/altitude-surveillance#worksite-altitude` → `valueQuantity` m (UCUM `m`) | copia de `Location.position.altitude` al inscribir |

**Estados:** abierta (vigente) → cerrada (`end` = fecha de cambio o término). Cerrar modifica el
original con `If-Match` (FR-014).

## 4. Formulario de inscripción y cambio (`EnrollmentFormValues`)

| Campo | Validación |
|---|---|
| `rut` | solo si el paciente no tiene; obligatorio, DV válido (`isValidRut`), no de otro paciente |
| `worksiteId` | obligatorio |
| `employerId` | obligatorio |
| `shift` | obligatorio, uno de `work-shift` |
| `exposureType` | obligatorio, `chronic` \| `sporadic` |
| `jobTitle` | opcional, ≤ 100 caracteres sin espacios sobrantes |
| `startDate` (inscribir) | obligatoria, ≤ hoy, paciente con ≥ 18 años en esa fecha |
| `changeDate` (cambiar) | obligatoria, ≤ hoy, ≥ inicio de la vigente |
| `endDate` (terminar) | obligatoria, ≤ hoy, ≥ inicio de la vigente |

## 5. Derivados (no se guardan)

- **`SurveillanceStatus`**: `{ enrolled: false }` o `{ enrolled: true, worksiteName, altitude,
  extreme, assignment }`; con `openPeriods > 1` para DS65.
- **`AssignmentView`**: empleador (+ rol), faena, altitud, mandante, turno, tipo de exposición, cargo,
  periodo y estado (*Current* · *Ended* · *Open period*).
- **`EnrollEligibility`**: `ok` o el motivo ("Only adults (18 or older) can be enrolled." · "Add the
  birth date to enroll." · archivado).
