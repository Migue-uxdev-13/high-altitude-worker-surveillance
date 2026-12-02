# Verificación: spec 009 (2026-12-02)

Navegador (Chrome, 1440 px) contra el servidor del challenge con `npm run dev`; pacientes del seed
de la 008.

## Criterios de éxito

| Criterio | Resultado | Evidencia |
|---|---|---|
| SC-001 Tendencia de Hb cruzando 18,5 | ✅ | Rodrigo Muñoz: fila *Hemoglobin* "18.9 g/dL · 3 · Above 18.5"; al abrirla, 17,2 → 18,0 → 18,9 con líneas *Polycythemia 18.5* y *Anemia 12*, el último punto con rombo y el resumen "crossed the polycythemia cut-off" |
| SC-002 Lake Louise 7 en *Acclimatization*, semáforo sin cambios | ✅ | Valentina Díaz: tabla *Arrival · 24 h · 48 h* (22, 23 y 24 nov), a las 24 h "Descend or treat · 3 points in headache · Total 7 above 6"; *Surveillance* sigue con su semáforo y sin alerta de descenso. Sin ícono en la pestaña: su último control (48 h) no tiene alerta, como pide FR-014 |
| SC-003 Tests de bordes | ✅ | `src/domain/acclimatization.test.ts` (24): total 6/7, síntoma 2/3, incompleto, ventana 7 días vs 7 días y 1 min, 24 h sin llegada, tipo repetido, una alerta por subida, indicador; `src/domain/trends.test.ts` (27): Hb 18,5/18,6, 12/11,9, mujer 17,5/17,6, PA 139/89 vs 140/89, IMC 30/30,1/35/35,1, g/L → g/dL, > 20 mediciones |
| SC-004 Sin series con *Trends* cerrada; serie < 10 s | ✅ | Con la sección cerrada no hubo búsquedas `_offset` (pestaña de red); al abrir Hb y PA, el gráfico apareció en < 3 s. Spike: series < 1 s |
| SC-005 Resumen accesible sin abrir el gráfico | ✅ (lectura del árbol de accesibilidad) | Cada fila es un botón con nombre "Hemoglobin Last value 18.9 g/dL on 12 Nov 2026 3 measurements Above 18.5"; el panel abierto tiene el resumen en texto y *Show data table* |

## Escenarios del quickstart

| # | Resultado |
|---|---|
| 1–3 | ✅ Rodrigo (Hb, resumen, tabla) |
| 4 | Cubierto por tests (Camila no se abrió en el navegador) |
| 5 | ✅ PA de Rodrigo con dos series, cortes 139/89 y "One measurement: no trend yet"; IMC y SpO₂ con una medición |
| 6 | No verificable: ningún paciente de la muestra supera 20 mediciones (cubierto por tests) |
| 7 | Pendiente (no se forzó un error de red) |
| 8–9 | ✅ Valentina |
| 10 | ✅ *New acclimatization control* → asistente con *Acclimatization · arrival* (subida completa y de hace más de 7 días); se salió sin guardar |
| 11–12 | Pendiente en el navegador (mismo patrón que *Surveillance*) |
| 13 | Pendiente: la ventana no bajó a 375 px con la herramienta del navegador; revisar a mano |
| 14 | Parcial: nombres de las filas verificados; el recorrido del tooltip con teclado queda para la revisión manual |

## Ajustes hechos durante la verificación

- Etiqueta "Polycythemia 18.5" cortada a la derecha → margen del gráfico ampliado.
- "1 measurements" en el texto oculto de la fila → singular.
- Eje Y con números no redondos (71, 91, 111) → extremos redondeados a 1, 5 o 10.

## Comprobaciones

`typecheck` 0 · `lint` 0 · `test` 1166/1166 · `build` 0 (Recharts en `TrendChart-*.js`, 119 kB gzip,
cargado al abrir una fila) · `check-secrets` 0 · `validate-codes` 75/75 · `e2e:patients` 11/11.
