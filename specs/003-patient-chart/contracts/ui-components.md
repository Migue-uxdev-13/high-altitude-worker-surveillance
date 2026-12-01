# Contract: UI de la ficha (Overview)

Ruta sin cambios: `/patients/:id` (`PatientPage`). Textos en inglés, iguales a
`docs/design/screens/source/PatientChart*.dc.html`. Componentes según
`docs/design/components/SectionCard.md` y `VitalTile.md`.

## Composición (DS29)

```text
PatientPage
├── Breadcrumbs · PatientHeader · (alerta de archivado)          ← ya existen (spec 002)
└── ClinicalSummary patientId
    ├── VitalSignsSection                (ancho completo)
    │   ├── SectionCard "Vital signs"  · acción: "View history"
    │   │   ├── SimpleGrid cols={{ base: 2, sm: 4 }} → 8 × VitalTile
    │   │   └── nota: "Latest value of each measure. Select a tile to see its history."
    │   └── VitalHistoryModal (abierto con una VitalKey)
    └── SimpleGrid cols={{ base: 1, md: 2 }}
        ├── ConditionsSection  → SectionCard "Active conditions"
        └── MedicationsSection → SectionCard "Active medications"
```

## `SectionCard` (`src/components/SectionCard.tsx`)

| Prop | Tipo | Uso |
|---|---|---|
| `title` | `string` | `Title order={3}` |
| `state` | `'loading' \| 'ready' \| 'empty' \| 'error'` | Derivado de la consulta |
| `refreshing` | `boolean` | `Loader size="xs"` junto al título |
| `skeleton` | `ReactNode` | Forma del contenido mientras carga |
| `emptyText` | `string` | Estado vacío |
| `errorTitle` | `string` | p. ej. "Could not load conditions" |
| `onRetry` | `() => void` | Botón **Retry** |
| `actions` | `ReactNode?` | Hasta dos botones `subtle` |

- `loading` durante más de 5 s añade "Still loading — FHIR searches can take up to 40 s."
- `error` muestra el título, "Other sections are not affected." y **Retry**.
- Accesibilidad: `aria-busy` mientras carga; el contenido usa `section` con `aria-labelledby` del título.

## `VitalTile` (`src/features/chart/VitalTile.tsx`)

| Prop | Tipo |
|---|---|
| `label` | `string` |
| `summary` | `VitalSummary` (data-model) |
| `onOpen` | `() => void` |

- Toda la tarjeta es un `UnstyledButton` con nombre accesible
  "`{label}`: `{value} {unit}`, `{date}`. Show history".
- Sin dato: "Not recorded" en `dimmed`, sin fecha.
- `stale`: borde de revisión + icono + "Over 12 months old".
- IMC calculado: la fecha agrega " · calculated from weight and height".

## `VitalHistoryModal` (`src/features/chart/VitalHistoryModal.tsx`)

- `Modal` de Mantine, título "`{label}` history". Selector de medida (`Select` con las 8 medidas).
- Tabla `Date` · `Value`, de la más reciente a la más antigua; PA como `128/82 mmHg`.
- Estados: skeleton, vacío "No `{label}` measurements recorded.", error con **Retry**.
- "Show older measurements" mientras exista página siguiente.
- Cierre con Escape o botón; el foco vuelve al tile que lo abrió (comportamiento de `Modal`).

## `ConditionsSection` (`src/features/chart/ConditionsSection.tsx`)

- Lista de enfermedades: nombre + "Since `{date}`".
- Solo hallazgos: "No active diseases recorded." encima del bloque de hallazgos.
- Bloque colapsable (cerrado) "Findings (`n`) · not diseases" con la misma fila.
- Vacío total: "No active conditions recorded."
- Error: "Could not load conditions".

## `MedicationsSection` (`src/features/chart/MedicationsSection.tsx`)

- Fila: nombre (peso 500), dosis o "No dosage recorded", "Since `{date}`", y como texto
  secundario "Prescription (MedicationRequest)" / "Reported (MedicationStatement)".
- Vacío: "No active medications recorded."
- Error: "Could not load medications".

## Estados por paciente archivado

El resumen se muestra igual (solo lectura) bajo la alerta "This patient is archived" (FR, US5-6).
