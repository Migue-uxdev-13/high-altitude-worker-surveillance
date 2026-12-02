# Quickstart: validar la spec 009

## Prerrequisitos

- `.env.local` con el proxy configurado; `npm install` (agrega Recharts).
- Seed de la 008 presente: `npm run seed:surveillance` (idempotente).
- `npm run dev` y abrir la app.

## Comprobaciones automáticas

```bash
npm test               # trends, acclimatization (bordes 6/7 y 2/3, agrupación), trendSearch
npm run typecheck
npm run lint
npm run validate-codes # sin códigos nuevos: debe seguir en verde
npm run build          # Recharts en un chunk aparte (lazy)
npm run spike:trends   # solo lectura: cuentas, series y lecturas por control
```

## Escenarios en el navegador

| # | Paso | Resultado esperado | Spec |
|---|---|---|---|
| 1 | Rodrigo Muñoz → *Surveillance*, bajar a *Trends* | Sección cerrada; en la pestaña de red no hay búsquedas `_offset` (solo 4 `_summary=count`); fila *Hemoglobin* "18.9 g/dL", "3", "Above 18.5" | US1, FR-001, SC-004 |
| 2 | Abrir *Hemoglobin* | Puntos 17.2 → 18.0 → 18.9 con líneas 18,5 y 12; el último con rombo; resumen "crossed the polycythemia cut-off"; tooltip con fuente *Recorded in this app* / *Sample data* | US1, SC-001 |
| 3 | *Show data table* | Tabla con los 3 valores y la nota del último | FR-004 |
| 4 | Camila → abrir *Hemoglobin* | Líneas 17,5 y 11 | US1-2 |
| 5 | Abrir *Blood pressure*, *BMI*, *SpO₂* en un paciente de Synthea | Líneas 139/89 y 30/35; SpO₂ sin cortes; cada uno < 10 s | US2, SC-004 |
| 6 | Paciente con > 20 PA (si existe) | "Last 20 measurements" | FR-005 |
| 7 | DevTools → bloquear la serie de una fila y abrirla | "Could not load this trend." + *Retry*; las otras filas funcionan | US2-4 |
| 8 | Valentina → *Acclimatization* | Tabla *Arrival · 24 h · 48 h*; a las 24 h Lake Louise 7 y "Descend or treat · Total 7 above 6"; indicador rojo en la pestaña desde cualquier pestaña | US3, SC-002 |
| 9 | Valentina → *Surveillance* | Semáforo igual que antes de abrir *Acclimatization*; sin alerta de descenso | FR-012 |
| 10 | Valentina → *New acclimatization control* | Asistente con el tipo sugerido elegido | FR-011 |
| 11 | Paciente no inscrito → *Acclimatization* | "Acclimatization applies to enrolled patients." + *Enroll in surveillance* | FR-007 |
| 12 | Paciente archivado (Spike Evaluacion Prueba) → *Acclimatization* | Sin botón; texto de solo lectura | Edge |
| 13 | 375 px | Filas de *Trends* apiladas; controles como tarjetas Arrival → 24 h → 48 h | FR-010 |
| 14 | Lector de pantalla / teclado en *Trends* | Cada fila anuncia tema, último valor y si cruzó un corte sin abrir el gráfico; el tooltip se recorre con flechas | SC-005 |
