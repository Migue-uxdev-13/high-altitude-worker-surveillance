# Verificación: spec 010 (2026-12-02)

Corridas contra el servidor del challenge y navegador (Chrome, 1440 px) con `npm run dev`.
`npm run seed -- --reset --yes` **no** se ejecutó (FR-014, decisión del responsable).

## Criterios de éxito

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 Los 7 trabajadores con su resultado en la app | ✅ | Matías: *Trends* PA con 3 mediciones, "Above 139/89", "crossed the 139/89 cut-off"; Fernanda: fila IMC "36 kg/m² · 3 measurements · Above 35" y semáforo rojo "BMI 36 above 35"; Jorge: amarillo con "Occupational exam expired on 2026-10-03" y *Expired* en *Exams*; Ignacio: rojo con una razón (test de esfuerzo en faena de 5.600 m) y la nota SEREMI. Camila, Rodrigo y Valentina como en las specs 008 y 009 |
| SC-002 Segunda corrida sin creaciones | ✅ | Recursos con la etiqueta `seed`: 77 antes → 191 tras la primera corrida → 191 tras la segunda (todo "already existed"); código 0 en ambas |
| SC-003 Tests del resultado esperado | ✅ | `src/fhir/seedSurveillance.test.ts`: los 7 pasan por `evaluateFitness` con color y regla esperados (además de los datos de cada caso) |
| SC-004 `fitness:report` con los colores esperados | ✅ | Camila 🟢, Rodrigo 🔴, Valentina 🟢, Matías 🟡, Fernanda 🔴, Jorge 🟡 (examen vencido), Ignacio 🔴 (test de esfuerzo, 5.600 m) |
| SC-005 README con los casos | ✅ | Sección "Demo data" con los 7 trabajadores, faena, caso y qué se ve |
| SC-006 Reset en seco no borra | ✅ | `npm run seed -- --reset`: "would delete" 18–34 registros por trabajador; Rodrigo "skipped: has records created in the app" (tiene la decisión de aptitud registrada en la app); conteo `seed` igual (191); código 0 |

## Primera corrida de `npm run seed`

- Faenas y empresas: 1 creada (Cima Blanca), 8 ya existían.
- Camila y Valentina: su evaluación con Framingham creada; Rodrigo sin cambios.
- Matías, Fernanda, Jorge e Ignacio: paciente, inscripción y evaluaciones creados.
- Framingham de pacientes activos: 9 creados, 9 ya tenían uno, 2 menores de 18 sin él.

## Observaciones

- Con el Framingham necesario a toda edad, los 2 pacientes de Synthea de 17 años quedan amarillos en
  `fitness:report` por "Missing Framingham score"; no pueden inscribirse, así que la app no les
  muestra semáforo.
- En la tendencia de PA, la etiqueta "Systolic" del último punto queda cerca de la etiqueta del
  corte "139" cuando el último valor está justo sobre el corte; se lee, pero se podría separar.

## Comprobaciones

`typecheck` 0 · `lint` 0 · `test` 1196/1196 · `build` 0 · `check-secrets` 0 · `validate-codes` 75/75 ·
`e2e:patients` 11/11.
