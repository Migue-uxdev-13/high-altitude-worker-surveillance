# Plan de construcción: High-Altitude Worker Surveillance (FHIR R4)

> **Estado:** borrador para revisión (2026-11-30). Después de la revisión, cada fase se convierte en una o más *specs* (Spec-Driven Development).
> **Fuente del dominio:** [`vigilancia-gran-altitud-brief-fhir.md`](./vigilancia-gran-altitud-brief-fhir.md).
> **Prioridad:** primero lo esencial del challenge (fases 0 a 3, **Hito A**). Después, el valor agregado de vigilancia en altura (fases 4 a 8, **Hito B**).
> **UI:** en inglés. El diseño visual está en [`DESIGN-SYSTEM.md`](./DESIGN-SYSTEM.md) (decisiones DS1–DS20, generado con Claude Design). Este plan define *qué* muestra cada pantalla, no *cómo* se ve.

---

## 1. Objetivo

Construir una app web para médicos y enfermeras de policlínico de faena o de mutualidad, conectada al servidor FHIR del Medblocks FHIR App Challenge, que:

1. **(Challenge)** liste, cree, edite y busque pacientes, y muestre una ficha con demográficos, signos vitales, condiciones activas y medicamentos activos;
2. **(Valor agregado)** registre las evaluaciones de salud de trabajadores expuestos a gran altitud y calcule un **semáforo de aptitud** con las reglas de la Guía Técnica MINSAL, además del vencimiento de exámenes y las tendencias.

> La app es **apoyo a la decisión**: *"The fitness traffic light is decision support. Fitness for work is signed by a physician."*

---

## 2. Decisiones tomadas (registro)

| # | Tema | Decisión |
|---|---|---|
| D1 | Servidor | Servidor del challenge: HAPI FHIR 8.8.1, FHIR **R4 4.0.1**. Bearer token. CORS abierto |
| D2 | Seguridad del token | **Proxy serverless en Vercel** (`/api/fhir/*`). El token vive solo en el servidor (`FHIR_TOKEN`, sin prefijo `VITE_`) |
| D3 | SMART on FHIR | Fuera de alcance |
| D4 | Stack | React + TypeScript + Vite · Mantine · React Router · TanStack Query · react-hook-form + zod · Recharts · Vitest · `@types/fhir` |
| D5 | Deploy / repositorio | Vercel · GitHub público `Migue-uxdev-13/high-altitude-worker-surveillance` |
| D6 | Sexo | `Patient.gender` obligatorio, **solo male / female** en los formularios. Si llega `other` o `unknown` desde otro sistema: se muestra igual, el semáforo sale amarillo y la edición obliga a elegir |
| D7 | Identificador | RUT inspirado en CL Core: `system = http://regcivil.cl/Validacion/RUN`, normalizado sin puntos (`15236327-K`) y con dígito verificador validado. Opcional en general, **obligatorio al inscribir en vigilancia** |
| D8 | Terminología | LOINC, SNOMED CT, RxNorm + ATC. CodeSystem local para lo que no tenga estándar. **Validación contra `tx.fhir.org`** |
| D9 | Conjuntos de códigos | Cada concepto clínico se busca por un **conjunto de códigos equivalentes** (p. ej. creatinina = {2160-0, 38483-4}) |
| D10 | Medicamentos | Lectura de **MedicationRequest y MedicationStatement** activos. Lista curada de fármacos con codificación **RxNorm + ATC** en el mismo `CodeableConcept` |
| D11 | Condiciones | Enfermedades (*disorder*) arriba. Hallazgos (*finding*, p. ej. empleo o estrés) en un bloque colapsable |
| D12 | Rendimiento | Búsquedas por paciente lentas (Observation 10–23 s, Condition 16–19 s; Patient 0,1 s; ver `docs/spikes/001-delete-and-latency.md`). Consultas en paralelo, caché TanStack Query, carga progresiva por sección y consultas acotadas por código. **La lista de pacientes no calcula el semáforo** |
| D13 | Semáforo | Solo **aptitud para trabajar en altura**. La aclimatación (Lake Louise, SpO₂) se muestra en una vista aparte |
| D14 | Puntajes | Framingham, PSQI y Lake Louise **los ingresa el clínico**. La app solo calcula IMC (desde peso y talla) y Cockcroft-Gault |
| D15 | Vigencia | Se **calcula al mostrar** (edad + tipo de evaluación + fecha del último examen). No se guarda |
| D16 | Datos ocupacionales | `Observation` basada en HL7 ODH "Past or Present Job" + `Organization` (empresa) + `Location` (faena con `position.altitude`) |
| D17 | Evaluaciones | `Encounter.type` con un CodeSystem local. Resultado en `DiagnosticReport.conclusionCode` |
| D18 | Extrema altitud | Se deduce de altitud ≥ 5.500 m. Aviso *"Verify SEREMI authorization (MINSAL responsibility)"* |
| D19 | Pacientes de ejemplo | Se muestran como **"Not enrolled"**. Acción *"Enroll in surveillance"* solo para personas de 18 años o más |
| D20 | Datos propios | Recursos creados por la app o por el seed llevan `meta.tag` del proyecto |
| D21 | Eliminación | Dos niveles. **Archivar** (reversible, queda registro): `Patient.active = false`; los datos clínicos se marcan como `entered-in-error`. **Eliminar definitivamente** (solo pacientes): exige archivar antes, escribir el nombre completo para confirmar y dar un motivo obligatorio. Borra todos los recursos del paciente y deja un `AuditEvent` sin datos clínicos. **Spike 001:** el servidor no protege referencias, ignora `_cascade` y bloquea `$everything` y `$expunge`; la app lista los dependientes por tipo y los borra en una transacción, y avisa que el historial se conserva |
| D22 | Contacto | Teléfono y email opcionales en el formulario de paciente, con validación de formato |
| D23 | Latencia de la lista | Medido el 2026-11-30: toda búsqueda cuesta ~1 s por resultado (11 pacientes ≈ 12 s, también con `_elements=id`), mientras que una búsqueda de 0–1 resultados o una lectura por id tarda ~0,13 s; además ~7 % de las peticiones se quedan pegadas 10–24 s al azar. La lista se carga como `_summary=count` + una búsqueda `_count=1&_offset=k` por fila, en paralelo (0,3–1 s). Las lecturas rápidas se **duplican si no responden en 2 s** (`src/fhir/hedge.ts`, solo GET) y el proxy corta la petición perdedora (`supportsCancellation`). La lista sin búsqueda y el conteo se guardan en `localStorage` 24 h para mostrarse al instante y refrescarse en segundo plano; no se guardan búsquedas ni datos clínicos. Aceptable porque solo hay datos ficticios (principio VI); con datos reales requiere revisión de privacidad |
| D24 | Idioma del README | `README.md` en **inglés** para los evaluadores del Medblocks FHIR App Challenge (decisión del responsable, 2026-12-01). Es la única excepción a la regla de idioma de la constitución: specs, planes y `docs/` siguen en español. Justificada en `specs/004-challenge-delivery/plan.md` (Complexity Tracking) |
| D25 | Puntajes calculados (excepción a D14) | El **total de Lake Louise** lo calcula la app como la suma de los 4 síntomas y no es editable (spec 005, aclaración 2026-12-01): es una suma sin interpretación clínica y evita incoherencias entre síntomas y total. Los demás puntajes (PSQI, Framingham) los sigue ingresando el clínico |
| D26 | Framingham | La tabla que usa MINSAL es la **función de Framingham adaptada a la población chilena** (riesgo coronario a 10 años; Icaza et al., Rev Méd Chile 2009; Universidad de Talca). No coincide con LOINC 65853-4 (riesgo cardiovascular general, D'Agostino) ni con 65851-8 (riesgo coronario, Wilson 1998, sin calibrar): se registra con el código local `framingham-cl` del CodeSystem `altitude-scores` (spec 005, research R1) |
| D27 | Framingham sugerido (reemplaza D14 para Framingham) | La app **sugiere** el % de Framingham con la función chilena (Icaza et al., Rev Méd Chile 2009: coeficientes de Wilson 1998 + prevalencias chilenas de la Tabla 1 + incidencia a 10 años 2,7 % hombres y 1,0 % mujeres, recalibración de D'Agostino/Marrugat) cuando tiene edad (35–74), sexo male/female, colesterol total, HDL, PA, diabetes (de las condiciones activas) y **tabaquismo**, que se pregunta en el paso *Scores*. La sugerencia aparece dentro del campo y el clínico puede escribir otro valor (decisión del responsable, 2026-12-01). Se guarda con `method` "Calculated by the app…" y `derivedFrom`; un valor escrito a mano no los lleva. Fuente y coeficientes en `docs/terminology/framingham-chile.md` |
| D28 | Búsqueda, filtros y orden de la lista | Una caja busca por **nombre o RUT**: un término que empieza con un dígito se trata como el **inicio de un RUT** ("17.92" encuentra 17.920.181-K) y se compara en el navegador con los RUT de los pacientes (índice en caché de 60 s; el servidor no busca tokens por prefijo), enviando los ids con `_id`. *Advanced search* reúne todos los filtros: del paciente (vigilancia, sexo, aptitud, archivados) y de la **asignación vigente** (faena, empresa, cargo, exposición, extrema altitud). Los del paciente van al servidor (`gender`); los de la asignación y la aptitud se resuelven en el navegador sobre las asignaciones vigentes y se envían como `_id=a,b` o `_id:not=a,b` (medido: repetir `_id:not` no excluye), así la lista sigue paginada por el servidor (D23). **Orden** al hacer clic en los encabezados Name, Age y Gender (A–Z / menor a mayor y al revés), en el servidor con desempate (`family,_id`, `-birthdate,_id`, `gender,family`): sin desempate, `_sort=gender` repite filas al leer por `_offset`. Columna **Age** en vez de la fecha de nacimiento. La columna **Fitness** muestra la **última decisión del médico** y su vigencia, no el semáforo (se mantiene D12). Filtros y orden en la URL. Decisión del responsable, 2026-12-02 |

---

## 3. Arquitectura

```
┌────────────── Navegador (React SPA) ──────────────┐
│ Pages ─► hooks (TanStack Query) ─► fhir/client.ts │
│                 │                                 │
│        domain/ (reglas puras, sin I/O)            │
└─────────────────────────┬─────────────────────────┘
                          │  /api/fhir/*  (sin token)
                ┌─────────▼──────────┐
                │ Vercel Function    │  + Authorization: Bearer $FHIR_TOKEN
                │ api/fhir/[...path] │  reescribe URLs absolutas de Bundle.link
                └─────────┬──────────┘
                          │
                ┌─────────▼──────────┐
                │ Medblocks HAPI FHIR│
                └────────────────────┘
```

### 3.1 Proxy (`api/fhir/[...path].ts`)
- Reenvía método, query, body y los headers `Content-Type`, `Accept`, `If-Match`, `If-None-Exist` y `Prefer`. Devuelve el status y los headers `ETag`, `Location` y `Content-Location`.
- Agrega `Authorization` desde `FHIR_TOKEN`. Lee el destino desde `FHIR_BASE_URL`.
- **Reescribe** en la respuesta las URLs absolutas del servidor (por ejemplo `Bundle.link.next` o `fullUrl`) a `/api/fhir/...`, para que la paginación pase por el proxy y la URL base no quede expuesta.
- Lista de métodos permitidos: `GET`, `POST`, `PUT`, `PATCH` y `DELETE`. `DELETE` se usa solo desde el flujo de eliminación definitiva (D21).
- En local se usa `vercel dev`, que corre Vite y la función juntos con el mismo `.env.local`.

### 3.2 Estructura de carpetas (propuesta)
```
api/fhir/[...path].ts          # proxy
src/
  app/                         # router, providers, layout
  fhir/
    client.ts                  # fetch fino: read, search, create, update, transaction, paginación
    codes.ts                   # conjuntos de códigos (LOINC, SNOMED, RxNorm+ATC, locales)
    mappers/                   # FHIR ⇄ modelos de UI (Patient, VitalSign, ...)
    builders/                  # construyen recursos FHIR desde formularios
  domain/
    rut.ts                     # validación y normalización de RUT
    vitals.ts                  # último valor por signo vital, IMC
    fitness/                   # motor del semáforo (Hito B)
    validity.ts                # vigencia de exámenes (Hito B)
  features/
    patients/                  # lista, búsqueda, formulario crear/editar
    chart/                     # ficha del paciente
    surveillance/              # Hito B
  components/                  # UI compartida (definida en /design)
scripts/
  validate-codes.ts            # valida codes.ts contra tx.fhir.org
  seed.ts                      # carga trabajadores de prueba (transaction Bundle)
docs/
```

### 3.3 Patrones de datos
- **Una función por consulta** en `fhir/`, envuelta en un hook `useXxx` de TanStack Query con `staleTime` alto (5 min).
- **Ficha:** 4 consultas en paralelo (Patient por id, Observation, Condition y medicamentos). Cada sección se renderiza al llegar su dato.
- **Escrituras:** `PUT` con `If-Match` (ETag) para no pisar ediciones concurrentes. `POST` con `If-None-Exist` por RUT para evitar duplicados. Después de escribir se **actualiza la caché** con la respuesta, sin volver a buscar.
- **Búsqueda por nombre:** `Patient?name=<texto>&_count=20&_sort=family`, con debounce de 400 ms, cancelación de la consulta anterior y paginación por `link.next`.

---

## 4. Fases

Cada fase indica su objetivo, su alcance, sus criterios de aceptación (que se convertirán en la spec) y sus dependencias.

### HITO A: Challenge (lo esencial)

#### Fase 0. Fundaciones
**Objetivo:** proyecto que compila, se despliega y habla con el servidor por el proxy.
- Crear el proyecto con Vite (React + TS), ESLint y Prettier, y alias `@/`.
- Instalar Mantine (tema base, sin diseño final), React Router y TanStack Query.
- Proxy `api/fhir/[...path].ts` con reescritura de links, más `vercel dev` en local.
- `fhir/client.ts`: `read`, `search` (con paginación), `create`, `update` (con ETag) y `transaction`. Manejo de `OperationOutcome` como error tipado.
- Proyecto Vercel vinculado al repositorio, con variables `FHIR_BASE_URL` y `FHIR_TOKEN` en Production y Preview.
- GitHub Actions: `typecheck`, `lint` y `test` en cada PR.
- `scripts/validate-codes.ts` contra `tx.fhir.org` (`CodeSystem/$lookup`), con los códigos de vitales, laboratorio y condiciones ya conocidos.
- `.env.example` y un README mínimo.
- **Spike de eliminación** con un paciente de prueba (con tag del proyecto) y una Observation asociada:
  - ¿`DELETE Patient/{id}` falla si hay recursos que lo referencian? ¿Funciona `?_cascade=delete`?
  - ¿Un transaction Bundle con entradas `DELETE` (lista obtenida de `Patient/$everything`) borra todo?
  - ¿El servidor permite `$expunge`, o el historial (`_history`) queda accesible después del DELETE?
  - Resultado documentado en `docs/` como decisión de implementación.

**Aceptación:**
- [ ] `vercel dev` muestra una página que lista el total de pacientes leído por el proxy.
- [ ] El token no aparece en el bundle del cliente (verificado buscando el valor en `dist/`).
- [ ] El deploy de Preview en Vercel funciona.
- [ ] La CI pasa.
- [ ] `validate-codes` reporta todos los códigos del Hito A como válidos, o lista los que hay que corregir.

#### Fase 1. Gestión de pacientes
**Objetivo:** cumplir la semana 1 del challenge.
- **Lista:** nombre completo, género y fecha de nacimiento (más la edad). Paginada. Estado de carga visible, porque el servidor es lento.
- **Búsqueda por nombre:** campo con debounce. Resultados paginados. Estado vacío.
- **Crear:** formulario con zod:
  - Nombre(s) y apellido(s) obligatorios, sin solo espacios.
  - `gender` obligatorio: male o female.
  - `birthDate` obligatoria, no futura y edad ≤ 120.
  - RUT opcional; si se ingresa, se valida el dígito verificador y se normaliza.
  - Teléfono y email opcionales con formato.
- **Editar:** mismo formulario, precargado. Guarda con `PUT` + `If-Match`. Ante un conflicto (412) avisa y recarga. **Conserva los campos que la app no maneja** (extensiones y otros identificadores, como los de Synthea): se edita sobre el recurso original, no se reconstruye desde cero.
- Paciente con `gender` other o unknown: se muestra, y al editar obliga a elegir.
- La lista muestra la columna "Surveillance": *Not enrolled* para todos por ahora (Fase 5 la completa).
- **Archivar / restaurar** (D21; va más allá del mínimo del challenge):
  - "Archive patient" pone `active = false`. La lista oculta a los archivados por defecto, con un filtro "Show archived".
  - "Restore" vuelve a `active = true`.
  - Cada acción crea un `AuditEvent` (acción, fecha, motivo opcional).
- **Eliminar definitivamente** (D21), con estos requisitos:
  1. El paciente debe estar archivado.
  2. Diálogo que exige escribir el nombre completo del paciente.
  3. Motivo obligatorio: *duplicate*, *created in error*, *data subject request* u *other* (texto).
  4. Borra el paciente y todos sus recursos. Según el spike 001, `$everything` y `_cascade` no sirven: la app busca los dependientes por tipo (`?patient={id}&_elements=id`, en paralelo) y envía un transaction Bundle con un `DELETE` por recurso, con el Patient al final. Verificar en la spec 002 que la transacción con `DELETE` funciona con este token.
  5. Crea un `AuditEvent` con id del paciente, motivo y fecha, sin datos clínicos ni nombre.
  6. `$expunge` está bloqueado (spike 001): la UI aclara que el servidor conserva versiones históricas.

**Aceptación:**
- [ ] Se ven los 10 pacientes de ejemplo con nombre, género y fecha de nacimiento.
- [ ] Buscar "Tremblay" devuelve los 2 pacientes correspondientes.
- [ ] Un paciente con fecha de nacimiento futura no se puede crear (mensaje en el campo).
- [ ] El paciente creado aparece en la lista sin recargar la página.
- [ ] Al editar un paciente Synthea se conservan sus identificadores y extensiones originales (verificado con GET).
- [ ] Un paciente archivado desaparece de la lista por defecto y se puede restaurar.
- [ ] No se puede eliminar definitivamente un paciente activo, ni confirmar sin el nombre exacto y el motivo.
- [ ] Después de la eliminación definitiva, `Patient/{id}` y sus Observations devuelven 404/410, y existe el `AuditEvent`.
- [ ] Hay tests unitarios del esquema zod y de `rut.ts`.

#### Fase 2. Ficha del paciente
**Objetivo:** cumplir la semana 2 del challenge.
- **Encabezado:** nombre, género, fecha de nacimiento, edad y RUT si existe.
- **Signos vitales:** último valor, unidad y fecha de PA (sistólica/diastólica desde los componentes de 85354-9), FC, T°, FR, SpO₂, talla, peso e IMC. Si no hay IMC pero sí peso y talla del mismo día, se calcula y se marca como *calculated*. "No data" cuando falta.
  - Conjuntos de códigos: SpO₂ {2708-6, 59408-5}, T° {8310-5}, FR {9279-1}, FC {8867-4}, PA {85354-9 / 8480-6, 8462-4}, peso {29463-7}, talla {8302-2}, IMC {39156-5}.
  - Historial simple por signo vital (lista o mini gráfico, según `/design`).
- **Condiciones activas:** `clinicalStatus` active, recurrence o relapse. Separación *disorder* / *finding* por el sufijo del display SNOMED, con una lista de excepciones. Muestra la fecha de inicio.
- **Medicamentos activos:** `MedicationRequest?status=active` + `MedicationStatement?status=active`, unificados. Muestra nombre, dosis (`dosageInstruction.text` si existe) y fecha.
- Cada sección tiene su propio estado de carga, error y reintento.

**Aceptación:**
- [x] Al abrir un paciente de ejemplo se ven las 4 secciones. Las que no tienen datos dicen "Not recorded" o su estado vacío (spec 003).
- [x] La PA se muestra como `120/80 mmHg` desde los componentes.
- [x] Un medicamento activo de Synthea (MedicationRequest) aparece en la lista.
- [x] Los hallazgos sociales no aparecen mezclados con las enfermedades.
- [x] Una sección lenta o con error no bloquea las demás.
- [x] Hay tests de `vitals.ts` (último valor, cálculo de IMC, extracción de PA).

> Implementado en `specs/003-patient-chart` (2026-11-30). Las consultas usan la búsqueda por posición
> (D23) en lugar de una búsqueda por sección: cada sección responde en < 1 s.

#### Fase 3. Entrega del challenge
- Deploy a producción en Vercel.
- README con qué hace la app, cómo correrla, arquitectura, decisiones (enlace a este plan) y capturas.
- Prueba manual completa contra los 10 pacientes de ejemplo.
- Tag `v0.1.0-challenge`.

**Aceptación:**
- [x] La URL de producción cumple todos los puntos del challenge (`specs/004-challenge-delivery/checklists/verification.md`).
- [x] El README permite a un tercero correr la app en local (README en inglés, D24; la prueba con una persona externa quedó pendiente).
- [ ] Tag `v0.1.0-challenge` (tras el merge de la spec 004).

---

### HITO B: Vigilancia en altura (valor agregado)

#### Fase 4. Registro de datos clínicos
**Objetivo:** que el clínico pueda ingresar los datos de una evaluación.
- **Encounter de evaluación:** tipo (CodeSystem local `tipo-evaluacion`: preocupacional, ocupacional-periodica, vigilancia, esporadica, extrema-altitud, pre-egreso, aclimatacion-llegada, aclimatacion-24h y aclimatacion-48h), fecha y profesional (texto).
- **Formulario de vitales:** PA, FC, T°, FR, SpO₂, peso, talla e IMC calculado (editable). Perfil Vital Signs R4 (`category = vital-signs`, SpO₂ 2708-6).
- **Formulario de laboratorio:** Hb, Hct, glicemia, creatinina, HbA1c, colesterol total, HDL, LDL y TG, con unidades UCUM fijas y rangos de plausibilidad (no clínicos) para evitar errores de tipeo.
- **Puntajes:** Lake Louise (un componente por síntoma más el total), PSQI global y Framingham (%). Los ingresa el clínico.
- **Estudios:** ECG, radiografía de tórax y test de esfuerzo como `DiagnosticReport` (fecha + conclusión breve).
- **Condición:** selector de una **lista cerrada SNOMED** (HTA, diabetes, apnea del sueño, embarazo, insuficiencia cardíaca, arritmia, epilepsia, HAPE, HACE, anemia, policitemia, obesidad) con estado clínico y de verificación.
- **Medicamento:** selector de la **lista curada RxNorm + ATC** (antihipertensivos, hipolipemiantes, antidiabéticos, acetazolamida y los presentes en Synthea) → `MedicationStatement`.
- Cada evaluación se guarda en un **transaction Bundle** (Encounter + Observations + DiagnosticReports), todo o nada.
- **Anular un dato clínico** (D21): "Mark as entered in error" en una Observation, Condition, MedicationStatement o DiagnosticReport. El dato queda en el servidor (`status` o `verificationStatus` = `entered-in-error`), desaparece de la ficha y del semáforo, y se registra un `AuditEvent` con el motivo. No hay borrado físico de datos clínicos individuales.

**Aceptación:**
- [x] Una evaluación completa se guarda en una sola transacción y aparece en la ficha (spec 005, verificado contra el servidor).
- [x] `validate-codes` cubre las listas SNOMED, RxNorm y ATC (67 códigos válidos).
- [x] Hay tests de los *builders* (formulario → recurso FHIR válido).

#### Fase 5. Datos ocupacionales e inscripción
- Seed de `Organization` (mandantes y contratistas) y `Location` (faenas con altitud).
- **"Enroll in surveillance":** solo para personas de 18 años o más. Exige el RUT y crea la `Observation` ODH (empleador, faena, turno, tipo de exposición crónica o esporádica, altitud y periodo).
- Cambio de faena: cierra el periodo de la Observation anterior y crea una nueva (queda historial).
- Lista de pacientes: la columna "Surveillance" muestra faena y altitud, o *Not enrolled*. Requiere una consulta adicional de Observations ODH con `_tag`.
- Aviso para altitud ≥ 5.500 m: *Verify SEREMI authorization*.

**Aceptación:**
- [x] Inscribir un paciente de ejemplo adulto lo muestra con faena y altitud en la lista (spec 006, verificado contra el servidor).
- [x] No se puede inscribir a un menor de 18 años.

#### Fase 6. Motor de reglas: semáforo y vigencia
**Objetivo:** lógica clínica en funciones puras y testeadas.
- `domain/fitness/`: recibe un "snapshot" del paciente (sexo, edad, últimas observaciones por concepto, condiciones, medicamentos por clase, estudios, exposición) y devuelve `{ color, reasons[] }`. Cada *reason* indica regla, valor, fecha y fuente.
- Reglas según la sección 3.2 del brief y el informe de decisiones FHIR:
  - **Rojo:** Hb fuera de los cortes por sexo; IMC > 35; Framingham ≥ 10 % sin test de esfuerzo ni tratamiento; HbA1c ≥ 7 en diabético; Cockcroft-Gault < 60; TG > 500 sin hipolipemiante; HTA sin tratamiento o con PA > 139/89; condiciones de la lista absoluta o transitoria.
  - **Amarillo:** PA > 139/89 sin diagnóstico de HTA; IMC 30 a 35 con Framingham 6 a 9 %; examen vencido o por vencer (30 días); dato necesario faltante; sexo no evaluable; condición no confirmada; fármaco sin código reconocible.
  - **Verde:** ninguna de las anteriores.
  - Distinguir **transitoria** (estudio o tratamiento y reevaluación) de **absoluta** (reubicación bajo 3.000 m).
- `domain/validity.ts`: vigencia según el tipo de la última evaluación y la edad (< 40 → 3 años, 40 a 55 → 2, > 55 → 1; Rx cada 5 años; preocupacional, esporádica y extrema → 1 año). Solo se revisa el último examen.
- Cockcroft-Gault calculado desde edad, peso, sexo y creatinina (`domain/`).
- Mensaje *"evaluated on recorded conditions"* y disclaimer de apoyo a la decisión.

**Aceptación:**
- [x] Tests con tabla de casos que cubren cada regla y sus bordes (por ejemplo Hb 18,5 vs 18,6 en hombre) (spec 007).
- [x] Cada caso de la sección 8 del brief produce el color esperado (spec 007; la faena de 5.600 m sin test de esfuerzo es roja, aclaración 2).

#### Fase 7. Vista de vigilancia
- **Panel de semáforo** en la ficha (solo pacientes inscritos), con las razones expandibles y su fuente.
- **Tendencias** (Recharts): Hb con las líneas de corte según sexo, PA, IMC y SpO₂.
- **Vista de aclimatación**, separada del semáforo: controles de llegada, 24 h y 48 h con SpO₂, PA y Lake Louise, más la alerta "3 puntos en un síntoma o suma > 6 → descenso o tratamiento".
- **Exámenes:** tabla con el último de cada tipo, su fecha, vencimiento calculado y estado (vigente, por vencer o vencido).
- **Resultado de aptitud:** registro por el médico (`DiagnosticReport.conclusionCode`: apto, apto con restricción, no apto transitorio, no apto absoluto) mostrado junto al semáforo, sin sustituirlo.

**Aceptación:**
- [x] El trabajador "policitemia" del seed muestra su tendencia de Hb cruzando el corte y el semáforo rojo con la razón (Rodrigo Muñoz: semáforo en la spec 008, tendencia 17,2 → 18,0 → 18,9 en la spec 009).
- [x] El caso de Lake Louise con suma 7 aparece en la vista de aclimatación, no en el semáforo (Valentina Díaz, spec 009).

#### Fase 8. Datos de prueba (seed)

> **Implementada en la spec 010:** `npm run seed` (`scripts/seed.mts`) en vez de `scripts/seed.ts`;
> `--reset` limitado a los trabajadores del seed y protegido con `--yes` (decisión del responsable).

- `scripts/seed.ts`: transaction Bundle idempotente (`If-None-Exist` por RUT e identificadores) con `meta.tag` del proyecto.
- 6 a 10 trabajadores ficticios con RUT válidos que cubren los casos de la sección 8 del brief: verde, policitemia progresiva, PA 145/92, IMC 36, examen vencido, faena a 5.600 m y Lake Louise 7.
- `scripts/seed.ts --reset` borra solo lo que lleva el tag del proyecto.
- **Nota de orden:** el seed se escribe en paralelo a las fases 4 a 7 para tener datos con qué probarlas. Se lista al final porque es una herramienta, no una funcionalidad.

**Aceptación:**
- [x] Los 7 casos de la sección 8 del brief cargados con `npm run seed` y con el resultado esperado en `npm run fitness:report` (spec 010).
- [x] Una segunda corrida no crea nada (spec 010).

---

## 5. Roadmap (fuera de alcance)
- Vista de RR.HH. (solo apto / no apto + vigencia) con `Consent`.
- Nómina de expuestos (`Group`) y reporte a la mutualidad o SISESAT.
- Autorización SEREMI como `DocumentReference`.
- Firma médica del informe de aptitud.
- `Flag` con el último semáforo, para mostrarlo en la lista sin recalcularlo.
- Login o protección del despliegue.
- SMART on FHIR / conexión a EHR.
- Derivación a APS (`ServiceRequest`).

---

## 6. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Las búsquedas por paciente tardan 10–23 s (spike 001) | UX lenta, posibles timeouts en Vercel (límite de la función) | Caché, carga progresiva, consultas acotadas. `maxDuration: 60` y `FHIR_TIMEOUT_MS = 55000` (más de 2× el máximo medido) |
| Códigos SNOMED, LOINC o ATC no verificados | Datos inválidos o reglas que no disparan | `validate-codes` contra tx.fhir.org en las Fases 0 y 4 |
| Editar un paciente Synthea y perder datos | Corrupción de datos de ejemplo | Editar sobre el recurso original y tests de "round-trip" |
| La URL de la app es pública y el proxy permite escribir y borrar | Terceros podrían modificar o borrar datos | Datos ficticios. Borrado definitivo con requisitos (D21) y `AuditEvent`. Los pacientes de ejemplo se pueden recargar desde Medblocks. Protección del despliegue en el roadmap |
| Borrado en cascada no soportado y `$expunge` bloqueado (**confirmado**, spike 001) | Borrado incompleto o historial recuperable | La app lista y borra los dependientes en una transacción; aviso en la UI de que el historial se conserva |
| Uso de `DiagnosticReport.conclusionCode` y de ODH sin conformidad formal | Observaciones de un revisor FHIR | Documentado como convención en `docs/` |
| Framingham 65853-4 podría no coincidir con la tabla de MINSAL | Código semánticamente incorrecto | **Resuelto (D26):** no coincide; se usa el código local `framingham-cl` |

---

## 7. Siguientes pasos
1. **Revisión de este plan** por el usuario.
2. **Paso a SDD:** crear `specs/` con una spec por fase (o por funcionalidad del Hito A): requisitos, criterios de aceptación (los de arriba), modelo de datos FHIR y casos de prueba. Luego, tareas derivadas de cada spec.
3. **Diseño de UI con Claude Design** para las pantallas del Hito A (lista, formulario, ficha y diálogos de archivar y eliminar) antes de implementar las Fases 1 y 2.
4. Implementar la Fase 0, que no depende del diseño, en paralelo al diseño.
