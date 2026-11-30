# Data Model: 002-patient-management

`{BASE}` = `https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir` (research R2).

## PatientForm (formulario de alta y edición)

| Campo | Tipo | Reglas |
|---|---|---|
| given | string | Obligatorio; recortado; no vacío; ≤ 100 caracteres. Se separa por espacios en `HumanName.given[]` |
| family | string | Obligatorio; recortado; no vacío; ≤ 100 caracteres |
| `Patient.gender` | gender | `male \| female` | Obligatorio. Ningún otro valor es válido en el formulario (D6) |
| birthDate | fecha (`YYYY-MM-DD`) | Obligatoria; no posterior a hoy; edad ≤ 120 años |
| rut | string | Opcional. Si viene: dígito verificador válido (módulo 11); se guarda normalizado `NNNNNNNN-D` (sin puntos, `D` ∈ 0–9 o `K` en mayúscula) |
| phone | string | Opcional. Si viene: `^\+?[0-9 ()-]{7,20}$` |
| email | string | Opcional. Si viene: email válido |

## Patient (FHIR R4): mapeo

| Clave | Campo de la app | Elemento FHIR | Notas |
|---|---|---|---|
| `Patient.displayName` | Nombre visible | `name[]` con `use = official`, si no `name[0]`: `given.join(' ') + ' ' + family` | Sin nombre → "Unnamed patient" |
| `Patient.name` | given / family | Ese mismo `HumanName` (`given`, `family`) | Al editar se conservan `prefix`, `suffix`, `period` y los demás `name[]` |
| gender | `gender` | Lista: `male` → Male, `female` → Female, `other` → Other, `unknown` o ausente → Unknown |
| `Patient.birthDate` | birthDate / edad | `birthDate` | Edad en años cumplidos a hoy |
| `Patient.rut` | RUT | `identifier[]` con `system = http://regcivil.cl/Validacion/RUN`, `use = official`, `type.coding = https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI#NNCHL` | Si no hay → "No RUT". Los demás identificadores se conservan |
| `Patient.telecom` | phone / email | primer `telecom[]` con `system = phone` / `system = email` (`use = mobile` / `home` al crear) | Los demás `telecom` se conservan |
| `Patient.active` | Estado | `active` | `false` = archivado. Ausente o `true` = activo |
| `Patient.archive` | Datos de archivo | `extension[url = {BASE}/StructureDefinition/patient-archive]` | Subextensiones `date` (`valueDateTime`, obligatoria) y `reason` (`valueString`, opcional). Solo existe mientras `active = false` |
| `Patient.tag` | Origen | `meta.tag` | Al crear: `{PROJECT_TAG_SYSTEM}|app` |

**Transiciones de estado:**

```
(crear) → Active ──Archive──► Archived ──Restore──► Active
                               Archived ──Delete permanently──► (no existe) + AuditEvent
```

- **Archive:** solo desde Active; pone `active = false` y agrega la extensión de archivo.
- **Restore:** solo desde Archived; pone `active = true` y quita la extensión.
- **Delete:** solo desde Archived.
- **Edit:** solo desde Active.

## ArchiveReason / DeleteReason

| Entidad.campo | Tipo | Reglas |
|---|---|---|
| `ArchiveReason.text` | string | Opcional; ≤ 500 caracteres |
| `DeleteReason.code` | enum | Obligatorio: `duplicate-record` (*Duplicate record*), `created-in-error` (*Created in error*), `data-subject-request` (*Data subject request*), `other` (*Other*) |
| `DeleteReason.detail` | string | Obligatorio solo si `code = other`; 1–500 caracteres |

## AuditEvent (FHIR R4)

| Elemento | Valor |
|---|---|
| `type` | `http://dicom.nema.org/resources/ontology/DCM#110110` *Patient Record* |
| `subtype[0]` | `{BASE}/CodeSystem/audit-action#archive` \| `#restore` \| `#delete` |
| `action` | `U` (archivar, restaurar) · `D` (eliminar) |
| `recorded` | Fecha y hora ISO de la acción |
| `outcome` | `0` (éxito; el evento solo se crea dentro de la transacción exitosa) |
| `agent[0]` | `{ requestor: true, who: { display: "HAWS app user" } }` |
| `source.observer` | `{ display: "HAWS web app" }` |
| `entity[0].what` | `{ reference: "Patient/{id}" }`, **sin `display`** |
| `entity[0].detail[0]` | `{ type: "reason", valueString: <motivo> }`. Se omite si archivar no tiene motivo. Para `other`: `"other: <detalle>"` |
| `meta.tag` | `{PROJECT_TAG_SYSTEM}|app` |

**Regla:** ningún elemento del AuditEvent DEBE contener el nombre, el RUT ni datos clínicos.

## DeletionPlan

| Campo | Tipo | Reglas |
|---|---|---|
| patientId | string | Paciente archivado (`active = false`) |
| dependents | `{ type, id }[]` | Recursos encontrados por `findPatientDependents` (búsqueda por tipo del compartimento Patient), **excluyendo `AuditEvent`** |
| tooMany | boolean | `true` si se alcanzaron 1.000 registros (la búsqueda se detiene y lo marca). En ese caso **no** se construye la transacción |

**Transacción de eliminación:** entradas `DELETE {type}/{id}` por cada dependiente, después
`DELETE Patient/{id}` y `POST AuditEvent` (acción `delete`).

## CodeSystem local `audit-action`

`{BASE}/CodeSystem/audit-action`: `archive` *Patient archived*, `restore` *Patient restored*,
`delete` *Patient permanently deleted*. Se documenta en `docs/fhir-profiles.md` (no se publica en
el servidor en esta spec).
