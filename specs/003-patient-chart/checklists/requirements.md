# Specification Quality Checklist: Ficha clínica del paciente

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

- Igual que en la spec 002, la spec nombra conceptos FHIR (MedicationRequest, MedicationStatement,
  códigos LOINC/SNOMED, UCUM) porque son vocabulario del dominio exigido por la constitución (II) y
  textos visibles en la UI (DS30), no decisiones de implementación. No se nombran frameworks, rutas
  ni parámetros de búsqueda.
- Decisiones tomadas sin preguntar (documentadas en Assumptions): historial como lista (gráfico en
  el Hito B), "Not recorded" en indicadores sin dato, sin marcas de rango clínico (Fase 6), lo no
  clasificable se muestra como enfermedad, prescripción y declaración del mismo fármaco se muestran
  por separado.
- Lista para `/speckit-plan` (o `/speckit-clarify` si el responsable quiere revisar alguna de esas
  decisiones).

## Verificación de la implementación (2026-11-30, localhost contra el servidor real)

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 Cuatro partes, ninguna en blanco | ✅ | Paciente Synthea con datos y paciente creado en la app (8 × "Not recorded" + estados vacíos) |
| SC-002 Encabezado < 2 s | ✅ | Lectura de Patient con duplicación a los 2 s (D23) |
| SC-003 Una sección falla, las demás cargan, *Retry* la recupera | ✅ | Condition bloqueada: error + *Retry*; vitales y medicamentos visibles; *Retry* recupera en 1,6 s |
| SC-004 Hallazgos sociales fuera de la lista principal | ✅ | 6–7 hallazgos en "Findings (n) · not diseases"; Prediabetes, Chronic pain y Chronic neck pain como enfermedades |
| SC-005 Prescripción activa de Synthea con su origen | ✅ | 5 filas "Prescription (MedicationRequest)" |
| SC-006 PA como `sist/diast mmHg` | ✅ | `138/99 mmHg`, `109/84 mmHg` desde los componentes |
| SC-007 Reapertura < 1 s | ✅ | Secciones listas en 0,0–0,3 s desde caché |
| SC-008 Encontrar SpO₂/PA en < 10 s | ✅ (equipo) | Primeros tiles de la grilla; pendiente de un usuario nuevo |
| Aviso de lentitud a los 5 s | ✅ | Condition retrasada 7 s: "Still loading — FHIR searches can take up to 40 s." |
| Historial y teclado | ✅ | Modal de peso (4 filas), Escape devuelve el foco al tile |
| Vista a 375 px | ✅ | Iframe de 375 px: tiles en 2 columnas, secciones apiladas, sin scroll horizontal |

**Producción (2026-12-01, tras el merge del PR #7):** primera visita sin caché a un paciente Synthea en
https://high-altitude-worker-surveillance.vercel.app: las tres secciones listas a los 2,2 s desde la navegación
(incluye el arranque de la función), con los mismos datos que en localhost. El responsable revisó la ficha en localhost.
