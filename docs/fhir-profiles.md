# Perfiles, extensiones y CodeSystems del proyecto

> Convenciones FHIR locales vigentes. Constantes en `src/fhir/profiles.ts` y `src/fhir/tags.ts`.
> Ninguno de estos artefactos se publica todavía en el servidor: se documentan aquí (constitución II).

## Base canónica

`{BASE}` = `https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir`

- Extensiones: `{BASE}/StructureDefinition/<id>`
- CodeSystems: `{BASE}/CodeSystem/<id>`

Reemplaza el dominio de ejemplo de `docs/fhir-modeling-decisions.md`.

## Extensión `patient-archive`

`{BASE}/StructureDefinition/patient-archive`, sobre `Patient`, 0..1. Solo existe mientras
`Patient.active = false`.

| Subextensión | Tipo | Card. | Contenido |
|---|---|---|---|
| `date` | `valueDateTime` | 1..1 | Fecha y hora en que se archivó |
| `reason` | `valueString` | 0..1 | Motivo opcional (≤ 500 caracteres) |

```json
{
  "url": "{BASE}/StructureDefinition/patient-archive",
  "extension": [
    { "url": "date", "valueDateTime": "2026-11-30T18:30:00-03:00" },
    { "url": "reason", "valueString": "No longer works at high altitude" }
  ]
}
```

## CodeSystem `audit-action`

`{BASE}/CodeSystem/audit-action`, usado en `AuditEvent.subtype`.

| Código | Display |
|---|---|
| `archive` | Patient archived |
| `restore` | Patient restored |
| `delete` | Patient permanently deleted |

El `AuditEvent` completo se describe en `specs/002-patient-management/data-model.md` §AuditEvent.
Nunca contiene nombre, RUT ni datos clínicos.

## Identificador RUT

Inspirado en CL Core (solo el identificador; no se valida el perfil completo):

| Elemento | Valor |
|---|---|
| `system` | `http://regcivil.cl/Validacion/RUN` |
| `use` | `official` |
| `type.coding` | `https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI#NNCHL` |
| `value` | Normalizado `NNNNNNNN-D` (sin puntos, guion, `D` ∈ 0–9 o `K` en mayúscula) |

## Etiqueta del proyecto (`meta.tag`)

`system` = `https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance`; códigos `app`
(creado por la app), `seed` (datos de prueba), `spike-001` y `spike-002` (experimentos).
