# Quickstart: validar la inscripción en vigilancia (spec 006)

## Requisitos

`.env.local` cargado solo como entorno; `npm install`; sin Vite huérfano en `:5173`.

## Comprobaciones automáticas

```bash
npm run typecheck && npm run lint && npm test
npm run validate-codes              # incluye 11341-5 y 74159-5
npm run seed:worksites              # crea o confirma 4 empresas y 4 faenas
npm run seed:worksites              # segunda vez: sin duplicados (SC-007)
npm run spike:enrollment            # opcional: vuelve a medir R1–R5 y limpia
```

## Escenarios manuales (`npm run dev`, paciente de prueba adulto creado en la app)

1. **Inscribir (US1, SC-001, SC-003):** paciente de 38 años sin RUT → *Enroll in surveillance* → RUT
   válido, *Cerro Alto*, *Servicios Andinos*, 7x7, *Chronic intermittent*, inicio hoy → "Enrolled in
   surveillance"; encabezado "Enrolled · Cerro Alto · 4,200 m"; la sección muestra la vigente; el RUT
   aparece en el encabezado.
2. **Extrema (FR-006):** en el diálogo elegir *Cumbre Andina* → alerta SEREMI, se puede inscribir;
   la ficha muestra *Extreme altitude* y la alerta en la sección.
3. **Validaciones:** menor de 18 → *Enroll* deshabilitado con el motivo (SC-002); sin fecha de
   nacimiento → "Add the birth date to enroll."; RUT de otro paciente → error con *Open chart*;
   inicio en que tenía 17 años → error; inicio futuro → error.
4. **Lista (US2, SC-005):** la columna muestra "Cerro Alto · 4,200 m" en el paciente y "Not
   enrolled" en el resto; las filas aparecen antes que la columna.
5. **Cambiar y terminar (US3, SC-004):** *Change worksite* a *Pampa Norte* con fecha de hoy →
   historial con Cerro Alto cerrado hoy y Pampa Norte vigente desde hoy; *End exposure* hoy → "Not
   enrolled", historial con ambas.
6. **Worksites (US4, SC-006):** el menú *Worksites* lista las 4 faenas con altitud, mandante y
   conteos; *Cumbre Andina* marcada; el detalle de la faena con inscritos enlaza a la ficha.
7. **Home (DS57):** la tarjeta *Worksites* muestra 4 faenas y el número de inscritos.
8. **Conflicto:** abrir el diálogo de inscripción en dos pestañas; inscribir en una y luego en la
   otra con RUT nuevo → "Someone else changed this patient" con *Reload*.
9. **Archivado:** archivar el paciente → la sección es de solo lectura.
10. **Hito A y Fase 4 intactos (FR-019):** `npm run e2e:patients` 11/11; *Overview* y el asistente
    funcionan igual.
