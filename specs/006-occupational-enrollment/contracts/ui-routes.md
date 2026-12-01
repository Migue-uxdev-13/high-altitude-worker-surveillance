# Contract: rutas, pantallas y componentes (spec 006)

Pantallas de referencia en `docs/design/screens/source/` (DS57–DS65). Textos en inglés.

## Rutas

| Ruta | Pantalla | Artboards |
|---|---|---|
| `/worksites` | Lista de faenas (solo lectura) | `Worksites`, `WorksitesEmpty` |
| `/worksites/:id` | Detalle de faena | `WorksiteDetail`, `WorksiteDetailEmpty` |
| `/patients/:id` (Overview) | + sección *Occupational exposure* antes de los signos vitales | `ChartNotEnrolled`, `ChartEnrolled`, `ChartEnrolledExtreme`, `ExposureSectionStates` |
| `/patients` | + columna *Surveillance* | `PatientsSurveillance`, `PatientsSurveillanceError` |
| `/` | + tarjeta *Worksites* | `Home` |

## Componentes nuevos

| Componente | Ubicación | Comportamiento clave |
|---|---|---|
| `ExposureSection` | `src/features/occupational/` | Vigente (lista de 4 columnas), historial (tabla), acciones en la cabecera; estados de `SectionCard`; alerta SEREMI (DS61) y "Open period" (DS65) |
| `SurveillanceBadge` | `src/features/occupational/` | "Enrolled · <faena> · <altitud> m" (`neutral`, ícono `mountain`) + *Extreme altitude* (`review`) o "Not enrolled" (DS58) |
| `EnrollDialog` | `src/features/occupational/` | Orden DS62: (RUT si falta) → faena (`WorksiteSelect`) → empleador → turno y exposición (radios) → cargo → inicio; alerta SEREMI; errores de RUT de otro paciente y de edad; conflicto con *Reload* |
| `ChangeWorksiteDialog` · `EndExposureDialog` | idem | Resumen de la asignación actual; fecha con validación; toasts "Worksite changed" / "Exposure ended" |
| `WorksiteSelect` | idem | Opciones con altitud y mandante; extrema marcada |
| `WorksitesPage` · `WorksiteDetailPage` | idem | Tablas de solo lectura; conteos con su propio estado ("Enrolled counts load separately.") |

## Cambios en pantallas existentes

- `AppShell`: navegación **Home · Patients · Worksites · About** (DS57).
- `PatientHeader`: badge de vigilancia (reemplaza `NotEnrolledBadge`); botón *Enroll in surveillance*
  `default` (deshabilitado con tooltip y motivo) cuando corresponde (DS58, DS60).
- `PatientsTable`: celda *Surveillance* con skeleton por celda; alerta sobre la tabla con *Retry* y
  "Unavailable" si falla (DS63).
- `HomePage`: tarjeta *Worksites* con número de faenas y de inscritos (DS57).
- `framinghamSuggestion` (Fase 4): el mensaje de datos faltantes nombra el paso de cada uno (R8).
