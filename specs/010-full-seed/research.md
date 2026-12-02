# Research: Seed completo (spec 010)

Sin spike nuevo: el seed reutiliza lo medido en las specs 006 y 008 (transacción de faenas,
creación condicional por RUT, evaluaciones como transacción de la 005, todo en < 1 s por recurso).
El reset solo se ejecuta contra el servidor sin `--yes` (lectura), por decisión del responsable.

## R1. Un solo comando (FR-001, FR-009, aclaración 2)

**Decisión:** `scripts/seed.mts` (`npm run seed`) hace, en orden:

1. La transacción de empresas y faenas (`buildSeedTransaction`, spec 006), con creaciones
   condicionales por identificador.
2. Por cada trabajador de `SEED_WORKERS` (los 3 de la 008 + 4 nuevos): paciente condicional por
   RUT, inscripción si no hay una vigente, y cada evaluación si su identificador fijo no existe
   (la lógica actual de `scripts/seed-surveillance.mts`).

Se eliminan `scripts/seed-worksites.mts`, `scripts/seed-surveillance.mts` y sus entradas de
`package.json`; los módulos de datos (`src/fhir/seedWorksites.ts`, `src/fhir/seedSurveillance.ts`)
se mantienen y crecen. Si la transacción de faenas falla, el comando termina sin crear
trabajadores (edge case de la spec).

**Alternativas descartadas:** mantener los tres comandos (aclaración 2); un único bundle con todo
(una falla en un trabajador abortaría a los demás y se pierde el informe por elemento).

## R2. Faena de 5.600 m (FR-004)

**Decisión:** nueva entrada en `SEED_WORKSITES`: `cima-blanca` "Cima Blanca", 5.600 m, mandante
Compañía Minera del Salar, coordenadas ficticias en el altiplano. Entra en la misma transacción
condicional: en un servidor que ya tiene las otras faenas solo se crea esta.

## R3. Trabajadores nuevos y su resultado (FR-005 a FR-007, FR-012, aclaración 1)

**Decisión:** cuatro trabajadores con valores normales salvo su hallazgo, verificados por el motor
de la spec 007 en los tests (ver [data-model.md](./data-model.md)):

| Caso | Por qué da ese color sin otras razones que lo cambien |
|---|---|
| PA 145/92 sin HTA → amarillo | Sin condición de HTA; Framingham 5 % (< 6, sin regla de test de esfuerzo); IMC 25; examen periódico vigente |
| IMC 36 → rojo | IMC > 35 es rojo por sí solo; Framingham 3 % |
| Examen vencido → amarillo | 52 años: vigencia 2 años; último examen periódico hace 790 días (2 años y 2 meses). Sus datos tienen > 12 meses, que también es amarillo ("Outdated", aclaración de la 007), sin razones rojas |
| 5.600 m → rojo | Faena > 5.500 m sin test de esfuerzo normal del último año (aclaración 2 de la 007), nota SEREMI; Framingham 1 % registrado (R6) |

**Historial de PA e IMC (aclaración 1):** tres evaluaciones a 400, 200 y 30 días; PA 134/84 →
138/88 → 145/92 y peso que da IMC 33,5 → 34,8 → 36 con talla fija (el IMC se guarda calculado por
la transacción de la 005, así la tendencia lo encuentra). Solo la última cruza el corte.

**Identificadores fijos:** las evaluaciones nuevas siguen la serie de la 008
(`6d1f3c2a-8b1e-4c55-9a51-0c2f7e1a0009` … `…0016`).

## R4. `--reset` protegido (FR-013, FR-014, aclaración 3)

**Decisión:** `npm run seed -- --reset [--yes]`:

1. Por cada trabajador del seed, busca el paciente por RUT; si no existe, "not found".
2. Lee sus dependientes con `findPatientDependents` (spec 002) y, aparte, cuenta por tipo los que
   **no** llevan la etiqueta `seed` (`_tag:not={system}|seed`, `_summary=count`).
3. Función pura `planSeedReset(patient, dependents, foreignCount)`:
   - paciente sin etiqueta `seed` o con recursos ajenos (`foreignCount > 0`) → `skip` con el
     motivo ("has records created in the app");
   - si no, `delete` con un `DeletionPlan` (dependientes + paciente).
4. Sin `--yes`: imprime por trabajador "would delete n records" o el motivo del `skip`, y termina
   sin escribir.
5. Con `--yes`: `buildDeleteTransaction` (spec 002, con `AuditEvent` de borrado y motivo
   "Test data reset") por trabajador, y luego la carga normal del seed.

Empresas y faenas nunca entran al plan. El borrado definitivo de la app exige paciente archivado;
el reset arma el `DeletionPlan` directamente (es una herramienta de desarrollo) pero conserva la
auditoría.

**Verificación sin borrar (FR-014):** tests de `planSeedReset` (delete / skip por etiqueta / skip
por recursos `app` / not found) y una corrida `--reset` sin `--yes` contra el servidor, que debe
dejar igual el conteo de recursos con la etiqueta `seed` (SC-006).

**Alternativas descartadas:** borrar por etiqueta `seed` en todo el servidor (incluiría empresas y
faenas, opción descartada por el responsable); archivar antes de borrar (dos escrituras más sin
beneficio en una herramienta de desarrollo).

## R6. Framingham a toda edad (FR-015, FR-016, aclaración 4)

**Decisión:** en `src/domain/fitness/rules.ts`, `neededData` deja de condicionar el Framingham a
35–74 años (se elimina `FRAMINGHAM_AGES`); los tests del motor que esperaban "sin Framingham" bajo
35 o sobre 74 pasan a esperar la razón amarilla. `docs/terminology/fitness-rules.md` y la regla
`missing-data` se actualizan. La sugerencia del asistente (D27) no cambia: la tabla chilena solo
cubre 35–74, así que fuera de ese rango el campo pide escribir el valor.

**Efecto en el seed:** Camila (32) y Valentina (29) no tienen Framingham. Como el seed no modifica
evaluaciones existentes, cada una recibe una evaluación nueva de tipo *Surveillance* con Framingham
1 % (escrito por el clínico) y tabaquismo *Never smoked*: `…0017` (Camila, 39 días) y `…0018`
(Valentina, 59 días). Ignacio (34) lleva Framingham 1 % en su evaluación de extrema altitud.

**Efecto en otros pacientes (aclaración 5):** el seed agrega un Framingham a los pacientes activos
de 18 años o más que no lo tienen. Inventario del 2026-12-02 (16 activos: 10 de Synthea, 3 de la
app, 3 del seed): 12 sin Framingham; 2 son menores de 17 años de Synthea y quedan sin él. Se crea
una `Observation` suelta (código local `framingham-cl`, sin encuentro, `method` "Sample value
added by the seed", etiqueta `seed`) con `identifier` `{BASE}/identifier/seed-framingham|<patientId>`
y `ifNoneExist`, así una segunda corrida no la duplica. Valor 1 % (< 35 años), 4 % (35–74) o 5 %
(≥ 75): bajo los umbrales de 6 % y 10 %, así no dispara otras reglas. Fecha: hoy menos 30 días.

## R5. README (FR-010)

**Decisión:** sección "Demo data" en inglés (D24) con la tabla de los 7 trabajadores (nombre, faena,
caso, resultado esperado) y `npm run seed`. El `--reset` se documenta solo en `CLAUDE.md` y el
contrato del comando, como herramienta de desarrollo.
