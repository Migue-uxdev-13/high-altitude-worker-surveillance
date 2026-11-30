# Quickstart: validar la ficha clínica (003)

Guía de validación de punta a punta. El detalle de peticiones está en
[contracts/fhir-interactions.md](./contracts/fhir-interactions.md) y la UI en
[contracts/ui-components.md](./contracts/ui-components.md).

## Prerrequisitos

- `.env.local` con `FHIR_BASE_URL` y `FHIR_TOKEN` (no se abre ni se imprime).
- `npm install`. Sin procesos huérfanos en `:5173` (ver `docs/HANDOFF.md` §5).

## 1. Controles automáticos

```bash
npm run typecheck && npm run lint && npm test
npm run validate-codes          # incluye los 4 códigos SNOMED nuevos
```

Esperado: todo en verde; los tests de `src/domain/vitals`, `conditions`, `medications` y
`src/fhir/chartSearch` pasan con los fixtures de Synthea.

## 2. Evidencia del servidor (opcional, solo lectura)

```bash
npm run spike:chart          # latencias de research R1
```

Esperado: las búsquedas `_count=1` en < 1 s; la combinada de 20–50 en 15–27 s.

## 3. Ficha con datos (US1, US3, US4 · SC-001, SC-004, SC-005, SC-006)

`npm run dev` → abrir un paciente Synthea con hipertensión (p. ej. el que tiene 9 condiciones y
5 prescripciones).

- El encabezado aparece primero (SC-002, < 2 s).
- *Vital signs*: 8 tiles en orden SpO₂, BP, HR, RR, Temp, Weight, Height, BMI. SpO₂ dice
  "Not recorded". PA como `138/99 mmHg` (o el valor real), con fecha.
- *Active conditions*: "Essential hypertension", "Chronic pain" y "Chronic low back pain" en la
  lista; empleo, estrés, educación, antecedentes y obesidad dentro de "Findings (n) · not diseases"
  (cerrado).
- *Active medications*: 5 filas con "Prescription (MedicationRequest)"; las sin texto de dosis
  dicen "No dosage recorded"; "Every four to six hours" sin "(qualifier value)".

## 4. Historial (US2)

- Seleccionar el tile *Weight* → modal "Weight history" con filas fecha/valor descendentes.
- Cambiar a *Blood pressure* en el selector → filas `sist/diast mmHg`.
- Abrir *SpO₂* → "No SpO₂ measurements recorded."
- Escape cierra y el foco vuelve al tile.

## 5. Resiliencia (US5 · SC-003, SC-007)

- DevTools → Network → bloquear `*/api/fhir/Condition*` → recargar: *Active conditions* muestra
  error con **Retry**, las otras secciones cargan. Desbloquear → **Retry** recupera solo esa sección.
- Throttling "Slow 3G": tras 5 s aparece "Still loading — FHIR searches can take up to 40 s."
- Volver a la lista y abrir de nuevo el paciente: los datos aparecen al instante (< 1 s).

## 6. Casos borde

- Paciente creado en la app (sin datos clínicos): 8 tiles "Not recorded" y las dos secciones con
  su estado vacío; ningún error.
- Paciente archivado: el resumen aparece debajo de la alerta de archivado.
- Vista a 375 px: tiles en 2 columnas; condiciones y medicamentos en una columna; el modal usa el
  ancho completo.

## 7. Producción

Tras el merge, repetir §3 y §5 en el despliegue de Vercel.
