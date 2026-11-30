# Specification Quality Checklist: Gestión de pacientes (002-patient-management)

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-11-30
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Iteración 1: todos los ítems pasan.
- Se evitan nombres de recursos o tecnologías en requisitos y criterios ("registro de auditoría",
  "registro clínico asociado", "control de versión" en lugar de los términos FHIR). Los términos FHIR
  se resuelven en el plan.
- Sin marcadores [NEEDS CLARIFICATION]: las decisiones estaban tomadas en `docs/PLAN.md` (D6, D7,
  D19, D20, D21, D22), en las pantallas (DS21–DS35) y en el spike 001. El único punto abierto (que la
  transacción de eliminaciones funcione con el token) queda en Assumptions para resolverse en el plan.

## Resultado de la implementación (T033, 2026-11-30)

Verificado con `npm run e2e:patients` (11/11, FHIR a través del proxy) y con una prueba en navegador
(Chrome, `npm run dev`) usando un paciente de prueba creado y eliminado desde la UI.

| Criterio | Estado | Evidencia |
|---|---|---|
| SC-001 Ver 10 pacientes y encontrar por apellido | ✅ | Lista con 10; "trem" → 2 Tremblay |
| SC-002 Rechazo de casos inválidos en el campo | ✅ | Vacíos, RUT `-K`, email `ana@` (UI); bordes de fecha y edad en tests del esquema |
| SC-003 Reflejo sin recargar en < 2 s | ✅ | Alta → página del paciente al instante; lista actualizada desde la caché |
| SC-004 Edición conserva datos ajenos | ✅ | Test *round-trip* con fixture Synthea + e2e (edición con `If-Match`) |
| SC-005 0 sobrescrituras silenciosas | ✅ | e2e: edición con versión vieja → `409 conflict` |
| SC-006 Eliminación segura y auditada | ✅ | UI: confirmación deshabilitada con nombre incorrecto; e2e: 30 dependientes borrados, `AuditEvent` sin nombre ni RUT |
| SC-007 Nunca pantalla en blanco | ✅ | Skeleton inicial, barra al buscar, estados de error con *Retry* |
| SC-008 Alta en < 2 min | ✅ (equipo) | Pendiente de un usuario nuevo |

**Hallazgos del servidor corregidos durante la prueba:** `_sort=family,given` omitía un paciente
(ahora `_sort=family`); `:contains` está deshabilitado (búsqueda por prefijo con `name`);
`_revinclude=*` tarda más de 3 min (búsqueda por tipo, research R5); caché de búsquedas de HAPI
(`Cache-Control: no-cache`, R5b).

**Pendiente (T032):** revisar la vista a 375 px en el preview; el redimensionado automático de la
ventana no se aplicó en la prueba.
