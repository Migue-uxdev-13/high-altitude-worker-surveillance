# Quickstart: validar el registro de datos clínicos (spec 005)

## Requisitos

- `.env.local` con `FHIR_BASE_URL` y `FHIR_TOKEN` (no se lee ni se muestra; solo se carga).
- `npm install`. Verificar que no haya un Vite huérfano en `:5173` (HANDOFF §5).

## Comprobaciones automáticas

```bash
npm run typecheck && npm run lint && npm test   # builders, rangos, Lake Louise, anulación, auditoría
npm run validate-codes                           # incluye los 15 códigos nuevos (research R7)
npm run spike:entry                              # opcional: vuelve a medir R2–R5 y limpia
```

Esperado: todo en verde; `validate-codes` sin `invalid`; el spike deja 0 recursos con la etiqueta
de spike.

## Escenarios manuales (`npm run dev`, paciente activo de prueba creado en la app)

Usar un paciente creado para la prueba (no un paciente Synthea compartido) y eliminarlo al final con
el flujo de la spec 002.

1. **Evaluación completa (US1, SC-001, SC-003):** *New evaluation* → *Periodic occupational*, ahora,
   profesional → PA 128/82, FC 72, SpO₂ 93, peso 80, talla 175 (IMC 26.1 "calculated") → Hb 17,2
   (con coma) → Lake Louise 1/0/0/0 (total 1 / 12) → ECG *Normal* → *Review* → *Save evaluation*.
   Esperado: "Evaluation saved", el detalle se abre al instante con los 4 grupos y *Overview* muestra
   PA 128/82 y SpO₂ 93 con la fecha de la evaluación.
2. **Validación (US1 escenarios 2, 4 y 4b; SC-005):** sin tipo ni profesional → alerta "Complete 2
   required fields" y paso marcado con error; Hb 26 → "Unusual value…" y *Confirm unusual value*
   (sin confirmar no guarda; confirmado aparece en *Review*); glucosa 0 → "Not a valid value";
   sistólica sin diastólica → error; solo tipo y fecha → "Add at least one measurement, score or
   study".
3. **Fallo del guardado (SC-002):** con DevTools en *Offline*, *Save evaluation* → "Nothing was
   saved" con *Retry* y los datos intactos; volver a *Online* y *Retry* → se guarda una sola vez
   (revisar que la pestaña *Evaluations* tenga una sola evaluación nueva).
4. **Salir sin guardar (FR-014):** con datos en 2 pasos, clic en *Patients* → "Discard this
   evaluation?"; *Keep editing* conserva todo.
5. **Lista y detalle (US2):** pestaña *Evaluations* → la evaluación arriba con fecha, tipo y
   profesional; *Open* → detalle; recargar la página del detalle → los grupos cargan por separado.
6. **Condición y medicamento (US3, SC-008):** *Add condition* → *Sleep apnea*, *Active*,
   *Provisional* → aparece con "added in this app"; *Add condition* → *Hypertension* en un paciente
   con hipertensión activa → "Already recorded as active"; en un paciente masculino no aparece
   *Pregnancy*; *Add medication* → *Losartan*, "50 mg once daily" → aparece como "Reported
   (MedicationStatement)"; las prescripciones no tienen menú.
7. **Anular un dato (US4, SC-007):** en el detalle, menú de la Hb → *Wrong value* → desaparece; el
   `AuditEvent` existe (buscar `AuditEvent?_tag=…` con la etiqueta de la app) y no tiene nombre ni
   valor. Anular la última PA desde el historial → *Overview* muestra la anterior o "Not recorded".
8. **Conflicto (US4 escenario 4):** abrir el mismo detalle en dos pestañas; anular la Hb en una e
   intentar anularla en la otra → "Someone else changed this record" con *Reload*.
9. **Anular la evaluación (FR-026b):** *Mark evaluation as entered in error* (deshabilitado hasta
   que cargan los grupos) → el diálogo muestra el conteo por grupo → confirmar → desaparece de la
   lista y sus signos vitales de *Overview*.
10. **Archivado (FR-001, FR-023):** archivar el paciente → no hay *New evaluation*, *Add …* ni menús
    de anulación; abrir `/patients/:id/evaluations/new` a mano → vuelve a la ficha.
11. **Teclado y 375 px (FR-035):** recorrer el asistente solo con teclado (Tab, flechas en los
    segmentados, Enter); a 375 px el stepper se reduce a "Step N of 6" y no hay scroll horizontal.
12. **Hito A intacto (SC-009):** la lista de pacientes y *Overview* de un paciente Synthea se ven
    igual y con los mismos tiempos (`npm run e2e:patients` 11/11).
