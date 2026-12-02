# Quickstart: validar la spec 010

## Comprobaciones automáticas

```bash
npm test               # seedSurveillance (7 trabajadores, color y regla), seedReset (plan), seedWorksites
npm run typecheck
npm run lint
npm run validate-codes # sin códigos nuevos
```

## Contra el servidor

| # | Paso | Resultado esperado | Spec |
|---|---|---|---|
| 1 | Contar recursos con la etiqueta `seed` (script de conteo) | Número base | — |
| 2 | `npm run seed` | Faena Cima Blanca y 4 trabajadores "created"; los 3 de la 008 "already existed"; código 0 | US1, FR-001 |
| 3 | `npm run seed` otra vez | Todo "already existed"; conteo `seed` igual al del paso 2; código 0 | SC-002 |
| 4 | `npm run seed -- --reset` (sin `--yes`) | Lista "would delete n records" / "skipped"; conteo `seed` sin cambios | SC-006, FR-014 |
| 4b | Revisar la línea de Framingham | Adultos activos sin Framingham → "created"; los 2 menores de 18 sin él; segunda corrida "already had one" |
| 5 | `npm run fitness:report` | Matías amarillo (PA), Fernanda rojo (IMC), Jorge amarillo (examen vencido), Ignacio rojo (faena extrema) y los 3 de la 008 como antes | SC-004 |

**Nunca** correr `--reset --yes` (decisión del responsable).

## En el navegador

| # | Paso | Resultado esperado |
|---|---|---|
| 6 | Lista de pacientes | Los 7 trabajadores, inscritos en su faena |
| 7 | Matías → *Surveillance* → *Trends* → PA | Tres puntos, el último sobre 139/89; semáforo amarillo |
| 8 | Fernanda → *Trends* → IMC | Tres puntos, el último sobre 35; semáforo rojo |
| 9 | Jorge → *Surveillance* | Amarillo; examen ocupacional *Expired* en *Exams* |
| 10 | Ignacio → *Surveillance* | Rojo por faena extrema sin test de esfuerzo; nota SEREMI |
| 11 | README | Sección "Demo data" con los 7 trabajadores |
