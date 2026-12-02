# Quickstart: validar la pestaña Surveillance (spec 008)

## Requisitos

`npm install`; `.env.local` con `FHIR_BASE_URL` y `FHIR_TOKEN`; seed de faenas de la 006 ya cargado.

## 1. Trabajadores de prueba

```bash
npm run seed:surveillance   # dos veces
```

Esperado: la primera crea 3 trabajadores (Camila Rojas, Rodrigo Muñoz, Valentina Díaz) con sus
evaluaciones; la segunda, "already existed" en todo (SC-006). Aparecen en la lista con su faena.

## 2. Semáforo (US1)

`npm run dev` y abrir *Surveillance*:

| Trabajador | Esperado |
|---|---|
| Rodrigo Muñoz | Rojo "Contraindication found"; razón "Hemoglobin 18.9 g/dL above 18.5 (male): polycythemia" con valor, fecha, "Recorded in this app"/fuente, *Transitory* y *Open evaluation* (SC-001) |
| Camila Rojas | Verde con "All rules were checked…" |
| Valentina Díaz | Nota SEREMI; el Lake Louise 7 no cambia el color |
| Paciente no inscrito | Tarjeta DS74 sin semáforo |

Al entrar sin caché: "Computing fitness light…" mientras exposición, decisión y exámenes ya se ven
(SC-005). Con la red cortada para una lectura (DevTools → bloquear `Condition`): error sin color y
*Retry* (SC-004).

## 3. Decisión (US2)

En Rodrigo: *Record fitness decision* → *Fit with restrictions* sin casillas (error) → marcar
*Requires follow-up in 3 months* → guardar. Esperado: tarjeta con la decisión, "Valid until …",
el badge y la nota "Differs from the fitness light…"; sigue tras recargar (SC-003, < 1 min).
*Temporarily unfit* sin notas: error. *Mark as entered in error* con motivo: desaparece y queda
`AuditEvent`.

## 4. Exámenes (US3) y compacto (US4)

Tabla con 6 filas y estados según los datos de cada trabajador; en *Overview* de un inscrito, el
semáforo compacto con *View surveillance*; en un no inscrito, no aparece.

## 5. Comprobaciones

```bash
npm run typecheck && npm run lint && npm test && npm run validate-codes && npm run build
npm run e2e:patients
```
