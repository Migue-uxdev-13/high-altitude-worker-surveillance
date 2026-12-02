# Contrato: comando `npm run seed` (spec 010)

Herramienta de desarrollo (terminal). Lee `.env.local` como entorno; nunca imprime el token ni la
URL base. Escribe solo recursos con la etiqueta `seed`.

## `npm run seed`

```text
# Seed · <fecha base>
Worksites and companies: created 1 · already existed 8
Camila Fernanda Rojas Tapia: patient already existed · assignment already existed · 1 evaluation already existed
…
Ignacio Andrés Paredes Lagos: patient created · assignment created · 1 evaluation created
Framingham for other active patients: created 10 · already had one 2 · under 18 2
Done: 7 workers, 0 failed
```

| Situación | Salida | Código |
|---|---|---|
| Todo bien (con o sin creaciones) | Línea por trabajador con "created" / "already existed" | 0 |
| Falla la transacción de faenas | "Worksites and companies failed: <motivo>"; no sigue con trabajadores | 1 |
| Falla un trabajador | Su línea con el error; sigue con los demás; resumen "n failed" | 1 |

## `npm run seed -- --reset`

Sin `--yes`: solo lectura.

```text
# Seed reset (dry run) · nothing is deleted without --yes
Camila Fernanda Rojas Tapia: would delete 14 records
Rodrigo Andrés Muñoz Pérez: skipped: has records created in the app
…
```

## `npm run seed -- --reset --yes`

Por trabajador con plan `delete`: transacción de borrado (dependientes + paciente + `AuditEvent`
"Test data reset"); luego la carga normal. Empresas, faenas y recursos `app` nunca se borran.
**No se ejecuta durante la implementación ni la verificación** (FR-014).

## Lecturas y escrituras FHIR

| Paso | Interacción |
|---|---|
| Faenas | `POST /` transacción con `ifNoneExist` por identificador (spec 006) |
| Paciente | `POST Patient` con `If-None-Exist: identifier=RUN|<rut>` |
| Inscripción | `GET Observation?…date=gt<hoy>` (`currentAssignmentParams`) → `POST` si no hay |
| Evaluación | `GET Encounter?identifier=<sistema>|<uuid>` → transacción de la 005 si no existe |
| Framingham de otros pacientes | `GET Patient?active:not=false`, `framinghamParams` por paciente → `POST Observation` con `If-None-Exist: identifier=…seed-framingham|<id>` |
| Reset (lectura) | `GET Patient?identifier=…`, `findPatientDependents`, `GET <Tipo>?patient=<id>&_tag:not=<sistema>|seed&_summary=count` |
| Reset (`--yes`) | `POST /` transacción de borrado (spec 002) |
