# Arquitectura de la Información

> **Proyecto:** High-Altitude Worker Surveillance (FHIR R4).
> **Base:** [`PLAN.md`](./PLAN.md) (decisiones D1–D22) y [`vigilancia-gran-altitud-brief-fhir.md`](./vigilancia-gran-altitud-brief-fhir.md).
> **Alcance:** pantallas, navegación, procesos y forma en que interactúa el usuario. **No** define el diseño visual; eso se hace en Claude Design.
> **Idioma:** los nombres de pantallas, rutas y acciones están en inglés, porque así aparecerán en la UI. Las explicaciones están en español.

**Leyenda de hitos:** 🅰 = Hito A (challenge) · 🅱 = Hito B (vigilancia en altura)

---

## 1. Usuario y contexto de uso

| | |
|---|---|
| **Usuario** | Médico o enfermera de policlínico de faena o de mutualidad (un solo rol en el MVP, sin login) |
| **Tareas principales** | Encontrar a un trabajador → revisar su ficha → registrar una evaluación → decidir su aptitud |
| **Restricción clave** | El servidor tarda de 10 a 40 s por búsqueda. La UI siempre muestra progreso y nunca bloquea toda la pantalla por una sola sección (D12) |
| **Principio** | El semáforo es apoyo a la decisión. La aptitud la decide y registra el médico |

---

## 2. Mapa del sitio

```mermaid
flowchart TD
    ROOT["🅰 Home<br/>/"] --> PL

    subgraph GLOBAL["Navegación global (header)"]
        PL["🅰 Patients<br/>/patients"]
        WS["🅱 Worksites<br/>/worksites"]
        AB["🅰 About & disclaimer<br/>/about"]
    end

    PL --> PN["🅰 New patient<br/>/patients/new"]
    PL --> PC

    subgraph CHART["Patient chart /patients/:id"]
        PC["🅰 Overview<br/>demographics · vitals · conditions · medications"]
        SV["🅱 Surveillance<br/>fitness light · trends · exams"]
        AC["🅱 Acclimatization<br/>arrival · 24 h · 48 h"]
        EV["🅱 Evaluations<br/>history"]
        PC --- SV --- AC --- EV
    end

    PC --> PE["🅰 Edit patient<br/>/patients/:id/edit"]
    EV --> EN["🅱 New evaluation<br/>/patients/:id/evaluations/new"]
    EV --> ED["🅱 Evaluation detail<br/>/patients/:id/evaluations/:encId"]
    AC --> AN["🅱 New acclimatization control<br/>/patients/:id/acclimatization/new"]
    WS --> WD["🅱 Worksite detail<br/>/worksites/:id"]

    subgraph DIALOGS["Diálogos (modales sobre la ficha o la lista)"]
        D1["🅰 Archive / Restore patient"]
        D2["🅰 Delete permanently"]
        D3["🅱 Enroll in surveillance"]
        D4["🅱 Change worksite"]
        D5["🅱 Add condition"]
        D6["🅱 Add medication"]
        D7["🅱 Mark as entered in error"]
        D8["🅱 Record fitness decision"]
    end

    PC -.-> D1 & D2 & D3 & D5 & D6 & D7
    SV -.-> D4 & D8
```

---

## 3. Inventario de pantallas

| Ruta | Pantalla | Hito | Contenido | Acciones | Recursos FHIR |
|---|---|---|---|---|---|
| `/` | **Home** | 🅰 | Saludo y fecha; tarjetas Patients (con conteo de activos), New patient, *Recently opened* (3 últimos, guardados en el navegador) y About; panel *Signed in as* con un perfil de demostración (DS38–DS41) | Open Patients · New patient · Open a recent chart · About | Patient (`_summary=count`) |
| `/patients` | **Patients** | 🅰 | Tabla: nombre y RUT, edad (fecha de nacimiento en el tooltip), género, columna *Surveillance* (🅱: faena y altitud, o *Not enrolled*) y *Fitness* (🅱: última decisión de aptitud y vigencia, no el semáforo). Orden por Name, Age y Gender desde el encabezado. Búsqueda por nombre o RUT; *Advanced search* con vigilancia, sexo, aptitud y archivados, y faena, empresa, cargo, exposición y extrema altitud de la asignación vigente (en la URL, D28). Paginación | Search · Advanced search · Sort · New patient · Open chart · Archive | Patient (🅱 + Observation ODH, DiagnosticReport) |
| `/patients/new` | **New patient** | 🅰 | Formulario: given name(s), family name(s), gender (male / female), birth date, RUT (opcional), phone, email | Save · Cancel | Patient (`POST` + `If-None-Exist`) |
| `/patients/:id/edit` | **Edit patient** | 🅰 | Mismo formulario, precargado. Aviso si el gender actual es other/unknown | Save · Cancel | Patient (`PUT` + `If-Match`) |
| `/patients/:id` | **Patient chart · Overview** | 🅰 | Encabezado demográfico. Tarjetas: Vital signs (último valor, fecha, historial), Active conditions (disorders + *findings* colapsable), Active medications | Edit · Archive · Delete · 🅱 Enroll · 🅱 Add condition / medication · 🅱 Mark as entered in error | Patient, Observation, Condition, MedicationRequest, MedicationStatement |
| `/patients/:id/surveillance` | **Surveillance** | 🅱 | Fitness light + razones (con fuente). Disclaimer. Exposición actual (faena, altitud, turno, tipo). Tendencias (Hb con cortes, PA, IMC, SpO₂). Tabla de exámenes con vigencia. Última decisión de aptitud | Record fitness decision · Change worksite · New evaluation | Observation, Condition, MedicationStatement/Request, DiagnosticReport, Encounter, Location |
| `/patients/:id/acclimatization` | **Acclimatization** | 🅱 | Controles de llegada, 24 h y 48 h: SpO₂, PA, Lake Louise por síntoma y total. Alerta de descenso | New acclimatization control | Encounter, Observation |
| `/patients/:id/acclimatization/new` | **New acclimatization control** | 🅱 | Formulario corto: control (Arrival · 24 h · 48 h), fecha y hora, profesional, PA, SpO₂ y Lake Louise; alerta "Descend or treat" en vivo | Save control · Cancel | Encounter, Observation |
| `/patients/:id/evaluations` | **Evaluations** | 🅱 | Línea de tiempo de evaluaciones (tipo, fecha, profesional, resultado) | New evaluation · Open detail | Encounter, DiagnosticReport |
| `/patients/:id/evaluations/new` | **New evaluation** | 🅱 | Asistente por pasos (ver §5.7) | Save (transaction) · Cancel | Encounter, Observation, DiagnosticReport |
| `/patients/:id/evaluations/:encId` | **Evaluation detail** | 🅱 | Todo lo registrado en esa visita | Mark item as entered in error | Encounter + `_revinclude` |
| `/worksites` | **Worksites** | 🅱 | Faenas con altitud, empresa mandante, n.º de inscritos, aviso ≥ 5.500 m | Open detail | Location, Organization |
| `/worksites/:id` | **Worksite detail** | 🅱 | Datos de la faena y trabajadores inscritos | Open patient chart | Location, Observation ODH |
| `/about` | **About** | 🅰 | Propósito, disclaimer de apoyo a la decisión, fuentes normativas, datos ficticios | — | — |

**Estados transversales (todas las pantallas):** *loading* por sección · *empty* ("No data") · *error* con *Retry* · *saving* · confirmación de éxito (toast).

---

## 4. Navegación principal (recorrido típico)

```mermaid
flowchart LR
    A([Open app]) --> B[Patients]
    B -->|search by name| B
    B -->|New patient| C[New patient form]
    C -->|saved| D
    B -->|select row| D[Patient chart · Overview]
    D -->|Edit| E[Edit patient] -->|saved| D
    D -->|🅱 Enroll| F{{Enroll dialog}} -->|enrolled| G
    D -->|🅱 tab| G[Surveillance]
    G -->|New evaluation| H[New evaluation wizard] -->|saved| G
    G -->|Record fitness decision| I{{Fitness decision dialog}} --> G
    D -->|🅱 tab| J[Acclimatization]
    D -->|🅱 tab| K[Evaluations] --> L[Evaluation detail]
    D -->|Archive| M{{Archive dialog}} -->|archived| B
```

---

## 5. Procesos (flujos de usuario)

### 5.1 🅰 Buscar y abrir un paciente

```mermaid
flowchart TD
    S([Patients]) --> T[Type name in search box]
    T --> W[Debounce 400 ms<br/>cancel previous request]
    W --> Q["GET Patient?name=…&_count=20"]
    Q --> L[Show loading indicator<br/>keep previous results visible]
    L --> R{Results?}
    R -- yes --> TB[Show table + pagination]
    R -- no --> EM["Empty state: 'No patients match …'<br/>+ New patient button"]
    R -- error --> ER[Error message + Retry]
    TB -->|click row| CH([Patient chart])
    TB -->|Next page| NP["GET link.next via proxy"] --> TB
```

### 5.2 🅰 Crear un paciente

```mermaid
flowchart TD
    A([New patient]) --> B[Fill form]
    B --> V{Client validation<br/>zod}
    V -- invalid --> E[Inline field errors<br/>birth date in future · missing gender · invalid RUT · bad email] --> B
    V -- valid --> P["POST Patient<br/>If-None-Exist: identifier=RUT (if given)"]
    P --> R{Response}
    R -- 201 created --> C[Update cache · toast 'Patient created'] --> CH([Patient chart])
    R -- 200 already exists --> DUP["Warning: 'A patient with this RUT already exists'<br/>Open existing"] --> CH
    R -- 4xx/5xx --> OO[Show OperationOutcome message<br/>form keeps data] --> B
```

### 5.3 🅰 Editar un paciente

```mermaid
flowchart TD
    A([Edit patient]) --> L["GET Patient/:id (keep ETag)"]
    L --> G{gender is other/unknown?}
    G -- yes --> W[Notice: 'Select male or female to continue'] --> F
    G -- no --> F[Form prefilled]
    F --> V{Valid?}
    V -- no --> F
    V -- yes --> M[Merge form values into ORIGINAL resource<br/>keep Synthea identifiers & extensions]
    M --> P["PUT Patient/:id · If-Match: ETag"]
    P --> R{Response}
    R -- 200 --> OK[Update cache · toast] --> CH([Patient chart])
    R -- 412 conflict --> CF["'Someone else changed this patient'<br/>Reload latest version"] --> L
    R -- error --> ER[Show error · keep form] --> F
```

### 5.4 🅰 Archivar, restaurar y eliminar definitivamente (D21)

```mermaid
flowchart TD
    CH([Patient chart]) --> AR[Archive patient]
    AR --> AD{{"Archive dialog<br/>optional reason"}}
    AD -- confirm --> AP["PATCH/PUT Patient active=false<br/>+ POST AuditEvent"] --> PL([Patients · hidden by default])

    PL -->|Show archived → open| CHA([Archived patient chart<br/>read-only banner])
    CHA --> RS[Restore] --> RP["Patient active=true + AuditEvent"] --> CH
    CHA --> DL[Delete permanently]
    DL --> DD{{"Delete dialog<br/>1. type full name<br/>2. reason (required)"}}
    DD -- name ≠ exact or no reason --> X[Confirm button disabled]
    DD -- ok --> EX["GET Patient/:id/$everything<br/>→ transaction with DELETE entries<br/>(or _cascade=delete, per Phase 0 spike)"]
    EX --> AU["POST AuditEvent<br/>id + reason + date, no clinical data"]
    AU --> XP{"$expunge available?"}
    XP -- yes --> EP[Expunge history] --> DONE
    XP -- no --> NT["Notice: server may keep historical versions"] --> DONE([Patients · toast 'Patient deleted'])
```

### 5.5 🅰 Ver la ficha (carga en paralelo)

```mermaid
sequenceDiagram
    actor U as Clinician
    participant UI as Patient chart
    participant Q as TanStack Query cache
    participant PX as /api/fhir proxy
    participant FS as FHIR server

    U->>UI: Open /patients/:id
    UI->>Q: usePatient · useVitals · useConditions · useMedications
    par Patient (≈0.4 s)
        Q->>PX: GET Patient/:id
        PX->>FS: + Bearer token
        FS-->>UI: Patient → header renders
    and Vitals (10–40 s)
        Q->>PX: GET Observation?patient&category=vital-signs&code=…
        PX->>FS: + Bearer token
        FS-->>UI: Bundle → vitals card renders
    and Conditions
        Q->>PX: GET Condition?patient&clinical-status=active,recurrence,relapse
        FS-->>UI: Bundle → conditions card renders
    and Medications
        Q->>PX: GET MedicationRequest + MedicationStatement ?status=active
        FS-->>UI: Bundles merged → medications card renders
    end
    Note over UI: Each card shows its own loading / empty / error + Retry
    U->>UI: Re-open later
    Q-->>UI: Cached data shown instantly, refreshed in background
```

### 5.6 🅱 Inscribir en vigilancia y cambiar de faena

```mermaid
flowchart TD
    CH([Patient chart]) --> EN[Enroll in surveillance]
    EN --> AG{Age ≥ 18?}
    AG -- no --> NO[Button disabled<br/>tooltip 'Only adults can be enrolled']
    AG -- yes --> RT{Has RUT?}
    RT -- no --> ASK[Dialog asks for RUT<br/>validated check digit] --> FORM
    RT -- yes --> FORM{{"Enroll dialog<br/>employer · worksite · shift · exposure type · start date"}}
    FORM --> ALT{Worksite altitude ≥ 5,500 m?}
    ALT -- yes --> SER["Warning: 'Verify SEREMI authorization (MINSAL responsibility)'"] --> SAVE
    ALT -- no --> SAVE["Transaction: update Patient (RUT)<br/>+ create Observation ODH (Past or Present Job)"]
    SAVE --> SV([Surveillance tab])

    SV --> CW[Change worksite]
    CW --> CWD{{Dialog: new worksite · shift · date}}
    CWD --> CT["Transaction: close previous ODH effectivePeriod.end<br/>+ create new ODH Observation"] --> SV
```

> **Implementado en la spec 006:** no hay pestaña *Surveillance* todavía (Fase 6): la inscripción
> se ve en el encabezado (badge "Enrolled · <faena> · <altitud> m") y en la sección *Occupational
> exposure* de *Overview*, con *Enroll in surveillance*, *Change worksite* y **End exposure** (cierra
> la asignación vigente; el paciente vuelve a *Not enrolled*). La asignación es una Observation con la
> faena en `focus`; vigente = periodo sin fin. Empresas y faenas vienen del seed (`npm run
> seed`) y se consultan en `/worksites` (solo lectura).

### 5.7 🅱 Registrar una evaluación (asistente)

```mermaid
flowchart TD
    A([New evaluation]) --> S1["Step 1 · Type & date<br/>pre-employment · periodic · surveillance · sporadic · extreme · exit"]
    S1 --> S2["Step 2 · Vital signs<br/>BP · HR · Temp · RR · SpO₂ · weight · height · BMI (auto, editable)"]
    S2 --> S3["Step 3 · Laboratory<br/>Hb · Hct · glucose · creatinine · HbA1c · lipids"]
    S3 --> S4["Step 4 · Scores<br/>Lake Louise (per symptom) · PSQI · Framingham %"]
    S4 --> S5["Step 5 · Studies<br/>ECG · chest X-ray · stress test (date + conclusion)"]
    S5 --> RV["Review: summary by step (no fitness light until Phase 6)"]
    RV -->|back to any step| S1
    RV --> SV{Valid & plausible?}
    SV -- no --> FX[Highlight step with issue] --> S2
    SV -- yes --> TX["POST transaction Bundle<br/>Encounter + Observations + DiagnosticReports"]
    TX --> R{All-or-nothing}
    R -- success --> OK[Update caches with the response] --> DET([Evaluation detail])
    R -- error --> ER[Nothing saved · show error · keep wizard data] --> RV
```

> **Implementado en la spec 005:** cada paso es una ruta (`/patients/:id/evaluations/new/:step`) y se puede saltar a cualquiera; solo *Type & date* es obligatorio. Todos los pasos se muestran para cualquier tipo de evaluación. La revisión no muestra el semáforo (llega en la Fase 6) y, al guardar, se abre el detalle de la evaluación (`/patients/:id/evaluations/:encId`). Salir o recargar con datos sin guardar pide confirmación.

### 5.8 🅱 Revisar el semáforo y registrar la decisión de aptitud

```mermaid
flowchart TD
    SV([Surveillance tab]) --> FL[Rules engine computes fitness light<br/>from latest data · on screen, not stored]
    FL --> C{Color}
    C -- 🟢 green --> G[No contraindications found]
    C -- 🟡 yellow --> Y["Needs review: missing / expiring data,<br/>BP > 139/89 without HTA, unconfirmed condition…"]
    C -- 🔴 red --> R["Contraindication: transient or absolute<br/>Hb cutoffs, BMI > 35, untreated HTA…"]
    G & Y & R --> RS[Expand reasons → value · date · source resource]
    RS --> DEC[Record fitness decision]
    DEC --> DD{{"Dialog<br/>fit · fit with restrictions · temporarily unfit · permanently unfit<br/>+ notes"}}
    DD --> SAVE["POST DiagnosticReport conclusionCode<br/>linked to latest Encounter"] --> SV
    SV -.-> DIS["Always visible: 'Decision support. Fitness for work is signed by a physician.'"]
```

> **Implementado en la spec 008:** pestaña *Surveillance* con el semáforo (motor de la spec 007),
> la decisión de aptitud como `DiagnosticReport` con códigos locales (vigencia = vencimiento del
> examen ocupacional; restricciones de una lista cerrada; *Recorded by*), la exposición, la tabla de
> exámenes y el semáforo compacto en *Overview*. La decisión no se vincula obligatoriamente a una
> evaluación: se enlaza a la última si existe.

### 5.9 🅱 Anular un dato clínico

```mermaid
flowchart TD
    I([Item in chart or evaluation detail]) --> M[Mark as entered in error]
    M --> D{{Dialog: reason required}}
    D --> U["PUT item status / verificationStatus = entered-in-error<br/>+ POST AuditEvent"]
    U --> H[Item hidden from chart and fitness light<br/>visible only in evaluation detail with strike-through]
```

### 5.10 🅱 Control de aclimatación

```mermaid
flowchart TD
    A([Acclimatization tab]) --> N[New acclimatization control]
    N --> T{{Arrival · 24 h · 48 h}}
    T --> F[SpO₂ · BP · Lake Louise symptoms]
    F --> SAVE["Transaction: Encounter (aclimatacion-*) + Observations"]
    SAVE --> RULE{"Any symptom = 3<br/>or total > 6?"}
    RULE -- yes --> AL["🔴 Alert: 'Descend or treat'<br/>(separate from fitness light)"]
    RULE -- no --> OK[Control recorded]
    AL & OK --> TL([Timeline arrival → 24 h → 48 h])
```

> **Implementado en la spec 009:** la pestaña muestra una tabla compacta por subida (*Arrival · 24
> h · 48 h*), con la subida actual abierta y las anteriores colapsadas. Un control de 24 h o 48 h
> solo se suma a una subida dentro de los 7 días desde su primer control; sus valores salen solo de
> su evaluación. Cada subida muestra como máximo una alerta "Descend or treat" y la pestaña lleva un
> ícono rojo cuando el último control de la subida actual la tiene. *New acclimatization control*
> abre un formulario propio con el tipo sugerido (`?type=`; antes abría el asistente de evaluación):
> solo control, fecha, profesional, PA, SpO₂ y Lake Louise, con la alerta en vivo y al menos un valor
> obligatorio. Se guarda con la misma transacción que una evaluación, y el asistente ya no ofrece los
> tipos de aclimatación. Las tendencias viven al final de
> *Surveillance*: sección *Trends* cerrada con filas de resumen; cada serie (20 puntos) se pide al
> abrir su fila.

---

## 6. Ciclo de vida del paciente

```mermaid
stateDiagram-v2
    [*] --> Active: Create patient
    Active --> Enrolled: 🅱 Enroll (≥18, RUT)
    Enrolled --> Enrolled: Change worksite / new evaluation
    Enrolled --> Active: 🅱 End exposure (exit evaluation)
    Active --> Archived: Archive
    Enrolled --> Archived: Archive
    Archived --> Active: Restore
    Archived --> Deleted: Delete permanently<br/>(name + reason)
    Deleted --> [*]: AuditEvent remains
```

---

## 7. Jerarquía de contenido de la ficha (Overview)

Orden de prioridad de la información, de arriba hacia abajo. Sirve como insumo para Claude Design.

1. **Header:** nombre · sexo · edad (fecha de nacimiento) · RUT · estado (*Active / Archived*, 🅱 *Enrolled* + faena y altitud) · acciones.
2. 🅱 **Fitness light** compacto (solo inscritos), con enlace a la pestaña *Surveillance*.
3. **Vital signs:** 8 indicadores con último valor, unidad, fecha y acceso al historial. SpO₂ y PA destacados por relevancia en altura.
4. **Active conditions:** *disorders* primero, *findings* colapsados.
5. **Active medications:** nombre, dosis y fecha. Origen (*request/statement*) solo como dato secundario.

---

## 8. Trazabilidad pantalla → fase del plan

| Fase | Pantallas y flujos |
|---|---|
| 0 | (sin pantallas de usuario; página técnica de verificación) |
| 1 | Patients, New patient, Edit patient, §5.1–5.4 |
| 2 | Patient chart · Overview, §5.5 |
| 3 | About, revisión de todos los estados transversales |
| 4 | New evaluation, Evaluation detail, Add condition / medication, §5.7, §5.9 |
| 5 | Enroll / Change worksite, Worksites, columna *Surveillance*, §5.6 |
| 6 | (motor sin UI propia; alimenta Surveillance y la vista previa del asistente) |
| 7 | Surveillance, Acclimatization, Evaluations, Record fitness decision, §5.8, §5.10 |
| 8 | (seed; sin pantallas) |
