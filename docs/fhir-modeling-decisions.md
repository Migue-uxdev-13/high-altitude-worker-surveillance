# Decisiones de modelado FHIR R4: vigilancia de trabajadores en gran altitud

> **Nota (2026-11-30):** la base canónica vigente es la de [`docs/fhir-profiles.md`](./fhir-profiles.md) (`https://migue-uxdev-13.github.io/high-altitude-worker-surveillance/fhir`). El dominio `fhir.vigilancia-altitud.cl` de este informe era solo un ejemplo.

Base: FHIR 4.0.1 (https://hl7.org/fhir/R4), HAPI 8.8.1. Prioridad: implementar rápido con corrección FHIR razonable.

**Convención de CodeSystems locales.** Todos cuelgan de una base canónica del proyecto, por ejemplo `https://fhir.vigilancia-altitud.cl/CodeSystem/` (abreviada `{CS}`). Las extensiones van bajo `https://fhir.vigilancia-altitud.cl/StructureDefinition/` (abreviada `{SD}`). Hay que publicar cada CodeSystem en HAPI con `PUT CodeSystem/<id>` (`content=complete`). El dominio es un ejemplo: conviene usar uno que el equipo controle.

**Leyenda de verificación.**
- **[V]**: verificado en una fuente oficial durante esta investigación.
- **[V3]**: verificado solo en espejos de terceros (findacode, MedGen, CISMeF).
- **[M]**: de memoria, no verificado. Revisar en browser.ihtsdotools.org o loinc.org antes de usarlo.

---

## A. Reglas condicionadas a tratamiento u otros estudios

### Decisión

El semáforo se evalúa en el cliente con **4 lecturas por paciente**. Pueden ir juntas en un único `Bundle` de tipo `batch` con 4 entradas GET:

1. `Condition?patient={id}&clinical-status=active,recurrence,relapse,remission,resolved&_count=200`. Se traen todas, salvo los registros anulados. Los antecedentes (HAPE/HACE) y la epilepsia en remisión también importan.
2. `MedicationStatement?patient={id}&status=active,intended&_count=200`. Además `MedicationRequest?patient={id}&status=active` si la app también lee recetas.
3. `Observation?patient={id}&date=ge{hoy-36m}&_sort=-date&_count=500`. El cliente toma la más reciente por código. HAPI solo ofrece `$lastn` con Elasticsearch, así que no conviene depender de esa operación.
4. `DiagnosticReport?patient={id}&_sort=-date`. Cubre test de esfuerzo, estudio de HAPE/HACE, ECG, Rx de tórax y el informe de aptitud.

**Normalización en el cliente**

- Se descarta toda Condition con `verificationStatus` = `refuted` o `entered-in-error`.
- `unconfirmed`, `provisional` o `differential` → **amarillo** ("diagnóstico no confirmado").
- `confirmed` o ausente → se evalúa normalmente.
- Los "códigos de condición" se comparan contra **listas cerradas** de SNOMED CT. No hay servidor de terminología para expandir descendientes. La app solo permite crear condiciones desde su propio selector, que usa esos mismos códigos. Así se garantiza que las comparaciones coincidan.
- Las clases de fármaco se detectan por **prefijo ATC** en `MedicationStatement.medicationCodeableConcept.coding` (system `http://www.whocc.no/atc`). ATC es jerárquico por prefijo, así que basta un `startsWith` y no hace falta terminología. La app codifica los fármacos de su selector con ATC (y opcionalmente SNOMED como segundo coding).
- Un fármaco sin coding ATC (solo texto) → "tratamiento indeterminado" → **amarillo**.

### Reglas

| Regla | Lógica FHIR | Resultado |
|---|---|---|
| **HTA sin tratamiento o descompensada** | Condition HTA activa (SNOMED 38341003 "Hypertensive disorder" [M]; aceptar también 59621000 "Essential hypertension" [M]). Tratamiento = MedicationStatement activo con ATC `C02`, `C03`, `C07`, `C08` o `C09`. Descompensada = última PA (85354-9) con sistólica > 139 o diastólica > 89. | HTA sin tratamiento → **rojo transitorio**. HTA tratada pero con PA > 139/89 → **rojo transitorio** ("descompensada"). Sin diagnóstico de HTA y PA > 139/89 → **amarillo** ("requiere estudio"). Antihipertensivo activo sin diagnóstico de HTA → se trata como HTA tratada y se avisa con **amarillo** "registrar diagnóstico". |
| **Framingham ≥ 10 % sin test de esfuerzo ni tratamiento** | Última Observation Framingham ≥ 10. Test de esfuerzo = DiagnosticReport `code` LOINC **18752-6** "Exercise stress test study" [V3], `status=final`, de menos de 12 meses (la ventana es una convención del equipo y debe validarla un médico). Tratamiento = ATC `C10` (hipolipemiantes) o los antihipertensivos de la fila anterior. | Ninguno de los dos → **rojo transitorio**. Test con `conclusionCode` = SNOMED 17621005 "Normal" [M] → sin alerta. Test sin conclusión codificada o anormal → **amarillo**. |
| **IMC 30–35 con Framingham 6–9 %** | Se usan las mismas dos Observations, más el DiagnosticReport 18752-6. | Sin test → **amarillo** "test de esfuerzo". |
| **Triglicéridos > 500 sin tratamiento** | Última TG (2571-8) > 500 mg/dL y ningún ATC `C10` activo. Para precisar se pueden mirar `C10AB` (fibratos) y `C10AX06` (omega-3 [M]), pero se acepta cualquier `C10`. | Sin tratamiento → **rojo transitorio**. Con tratamiento → **amarillo**. |
| **Diabetes descompensada** | Condition DM activa (73211009 "Diabetes mellitus", 44054006 "DM tipo 2", 46635009 "DM tipo 1" [M]) **o** fármaco ATC `A10` activo. Se compara con la última HbA1c (4548-4). | HbA1c ≥ 7 → **rojo transitorio**. Diabético sin HbA1c en los últimos 12 meses → **amarillo**. HbA1c ≥ 6,5 sin diagnóstico de DM → **amarillo** "posible DM no diagnosticada". |
| **Apnea del sueño sin tratar** | Condition activa 78275009 "Obstructive sleep apnea syndrome" o 73430006 "Sleep apnea" [M]. Tratamiento = CPAP. HAPI JPA suele exponer todos los recursos: si `Procedure` aparece en el CapabilityStatement, registrar CPAP como `Procedure` con código SNOMED 47545007 "Continuous positive airway pressure ventilation treatment" [M] y `status=in-progress`. Si **no** está disponible (no figura en la lista dada), usar `Observation` con `category=therapy`, `code` = 47545007 y `valueBoolean=true`. | Sin evidencia de CPAP → **rojo transitorio**. |
| **Embarazo** | Condition activa 77386006 "Pregnant" [V3, usado en US Core] **o** última Observation LOINC **82810-3** "Pregnancy status" [V3] con valor 77386006. Si el valor es 60001007 "Not pregnant" [M], no hay alerta. | **Rojo transitorio**. Mujer de 15–50 años sin 82810-3 en la evaluación vigente → **amarillo** (opcional; conviene acordarlo con el clínico). |
| **Insuficiencia cardíaca** | Condition activa 84114007 "Heart failure" [M]. | **Rojo absoluto** (reubicación). |
| **Arritmias graves** | No existe un código SNOMED para "grave". Se usa una lista cerrada local: 49436004 fibrilación auricular, 25569003 taquicardia ventricular, 27885002 bloqueo AV completo, 5370000 flutter auricular [M]. Cualquier otro código bajo 698247007 "Cardiac arrhythmia" [M] elegido en el selector → amarillo. | Lista grave → **rojo**. Otras arritmias → **amarillo**. |
| **Epilepsia con crisis en el último año** | Condition 84757009 "Epilepsy" [M]. **Convención**: `clinicalStatus=active` significa crisis en los últimos 12 meses; `remission` significa más de 12 meses sin crisis. Opcional: Observation local `{CS}/vigilancia-altitud#fecha-ultima-crisis` con `valueDateTime`. | `active` → **rojo**. `remission` → sin alerta. |
| **Antecedente de HAPE/HACE sin estudio** | Condition con **cualquier** `clinicalStatus` (es un antecedente) y código 233707008 "High altitude pulmonary edema" [V3] o 230762003 "High altitude cerebral edema" [V3]. "Estudiado" = `Condition.evidence.detail` apunta a un DiagnosticReport `final`. Así se evita una consulta extra. | Sin evidencia → **rojo transitorio**. Con estudio → **amarillo** "revisar estudio". |

**Regla de dato indeterminado.** Se adopta la propuesta del equipo (amarillo, "requiere revisión médica"), con un límite: la **ausencia** de una Condition se interpreta como "no registrada", **no** como amarillo. Si no, todo saldría amarillo. Amarillo aplica cuando el dato existe pero no se puede interpretar:

- código fuera de las listas o sin coding;
- verificationStatus no confirmado;
- fármaco solo en texto;
- examen de la batería ausente o vencido;
- sexo clínico desconocido (ver C).

La UI debe decir "evaluado sobre condiciones registradas".

**Justificación.**
- Condition.clinicalStatus y verificationStatus: https://hl7.org/fhir/R4/condition.html (valores en https://hl7.org/fhir/R4/valueset-condition-clinical.html y https://hl7.org/fhir/R4/valueset-condition-ver-status.html).
- MedicationStatement.status: https://hl7.org/fhir/R4/medicationstatement.html
- ATC como system externo: https://hl7.org/fhir/R4/terminologies-systems.html (`http://www.whocc.no/atc`).
- Condition.evidence.detail: https://hl7.org/fhir/R4/condition-definitions.html#Condition.evidence.detail
- Categoría `therapy`: https://hl7.org/fhir/R4/codesystem-observation-category.html

**Ejemplo JSON mínimo** (antihipertensivo activo):

```json
{
  "resourceType": "MedicationStatement",
  "status": "active",
  "medicationCodeableConcept": {
    "coding": [{ "system": "http://www.whocc.no/atc", "code": "C09AA02", "display": "enalapril" }],
    "text": "Enalapril 10 mg"
  },
  "subject": { "reference": "Patient/123" },
  "effectivePeriod": { "start": "2026-03-01" }
}
```

**Riesgos.**
- Las listas cerradas de SNOMED no capturan diagnósticos ingresados por otros sistemas con códigos hijos. Mitigación: lo que no está en la lista → amarillo.
- Los códigos SNOMED marcados [M] deben verificarse.
- La ventana de 12 meses para test de esfuerzo y HbA1c no está en la norma. Debe validarla un clínico.
- La convención de epilepsia `active`/`remission` es local.

---

## B. Datos ocupacionales

### Comparación

| Opción | A favor | En contra |
|---|---|---|
| (1) Extensión compleja en Patient | Es la más rápida: un solo recurso, editable en el mismo formulario | No buscable sin SearchParameter propio. El historial queda solo vía `_history`. Mezcla la demografía con el empleo. |
| (2) EpisodeOfCare | Semántica buena para el "programa de vigilancia" (`period`, `managingOrganization`) | No está en la lista de recursos del servidor. Igual necesita extensiones (faena, turno, exposición). |
| (3) Observation estilo ODH | Patrón HL7 R4 existente. Buscable (`code`, `component-code-value-concept`). Historial natural con varias Observations y `effectivePeriod`. Encaja en un transaction Bundle con el Patient. | El perfil ODH depende de US Core y de códigos de ocupación del censo de EE.UU., así que no se puede declarar conformidad. Necesita una extensión local para la faena. |
| (4) Encounter.location | Correcto para decir "dónde se hizo la evaluación" | Es por visita, no describe la asignación laboral. Sirve como complemento, no como fuente. |

**ODH (verificado [V]).** "Occupational Data for Health" STU 1.3.0, FHIR 4.0.1. Perfil *Past Or Present Job* (https://hl7.org/fhir/us/odh/StructureDefinition-odh-PastOrPresentJob.html):

- `Observation.code` = LOINC **11341-5** "History of Occupation", con `category=social-history` y `effectivePeriod` 1..1.
- `valueCodeableConcept` = ocupación.
- Extensiones `http://hl7.org/fhir/us/odh/StructureDefinition/odh-Employer-extension` (Reference(Organization)) y `.../odh-isCurrentJob-extension` (boolean).
- Componentes:
  - 86188-0 industria
  - 85104-8 clasificación
  - 87707-6 nivel de supervisión
  - 63761-1 funciones
  - 87729-0 riesgos ocupacionales (string)
  - **74159-5 Work schedule NIOSH** (CodeableConcept)
  - 74160-3 días por semana (`d`)
  - 87512-0 horas por día (`h`)

ODH también define *Usual Work* (LOINC 21843-8 [M]). No aporta aquí.

### Decisión

Opción **(3)**: una Observation "inspirada en ODH" (sin `meta.profile` de ODH) por asignación laboral, más **Organization** y **Location**.

> **Actualizado en la spec 006 (2026-12-01):** EpisodeOfCare **sí** está en el servidor, pero se
> descartó (no tiene campos para faena, turno ni altitud). La faena va además en **`focus`**, que el
> servidor indexa, para buscar por faena. Los nombres de CodeSystems e identificadores definitivos
> están en `docs/fhir-profiles.md` (en inglés; reemplazan los de esta sección).

- **Faena** = `Location`. `position.altitude` va en metros: R4 define position con datum WGS84 y la misma semántica de KML, cuya altitud está en metros (https://hl7.org/fhir/R4/location-definitions.html#Location.position). `managingOrganization` apunta a la **empresa mandante**, de modo que la mandante se deriva de la faena y no hace falta duplicarla.
- **Empleador directo / contratista** = `Organization` referenciada con la extensión ODH `odh-Employer-extension`. Si el trabajador es de la mandante, el empleador es la misma Organization de la mandante.
- **Faena** referenciada con la extensión local `{SD}/faena` (Reference(Location)). En R4, `component.value[x]` no admite Reference.
- **Altitud copiada** en un componente, para que el semáforo no requiera un join. HAPI no puede hacer `_include` sobre una extensión sin un SearchParameter propio.
- **Tipo de exposición**: solo `cronica` | `esporadica`. "Extrema" se **deriva** de altitud ≥ 5.500 m, porque según la guía aplica "cualquier régimen". Opcionalmente se agrega el código `extrema` en el CodeSystem para que el clínico lo marque explícitamente.
- **Turno**: componente 74159-5 con un CodeSystem local `{CS}/turno` (códigos `7x7`, `4x3`, `14x14`, `10x10`, `5x2`, `otro`). Los días por semana no se usan para el semáforo, sí el % de tiempo en turno si se quiere evaluar "≥ 30 %".

**CodeSystem local `{CS}/vigilancia-altitud`** (códigos de concepto):
- `exposicion-hipobaria` (código de la Observation, como alternativa a 11341-5)
- `tipo-exposicion`
- `altitud-faena`
- `fecha-ultima-crisis`
- `aptitud-altitud`

**CodeSystem local `{CS}/tipo-exposicion`**: `cronica`, `esporadica`, `extrema`.

### Ejemplo

```json
{
  "resourceType": "Bundle", "type": "transaction",
  "entry": [
    { "fullUrl": "urn:uuid:org-mandante",
      "resource": { "resourceType": "Organization", "name": "Minera Ejemplo SpA",
        "identifier": [{ "system": "http://www.sii.cl/rut", "value": "76.123.456-7" }],
        "type": [{ "text": "Empresa mandante" }] },
      "request": { "method": "POST", "url": "Organization", "ifNoneExist": "identifier=http://www.sii.cl/rut|76.123.456-7" } },
    { "fullUrl": "urn:uuid:org-contratista",
      "resource": { "resourceType": "Organization", "name": "Servicios Andinos Ltda.",
        "identifier": [{ "system": "http://www.sii.cl/rut", "value": "77.987.654-3" }],
        "type": [{ "text": "Empresa contratista" }] },
      "request": { "method": "POST", "url": "Organization", "ifNoneExist": "identifier=http://www.sii.cl/rut|77.987.654-3" } },
    { "fullUrl": "urn:uuid:faena",
      "resource": { "resourceType": "Location", "status": "active", "name": "Faena Cerro Alto",
        "mode": "instance",
        "physicalType": { "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/location-physical-type", "code": "si", "display": "Site" }] },
        "position": { "longitude": -68.9, "latitude": -22.3, "altitude": 4200 },
        "managingOrganization": { "reference": "urn:uuid:org-mandante" } },
      "request": { "method": "POST", "url": "Location" } },
    { "resource": {
        "resourceType": "Observation", "status": "final",
        "category": [{ "coding": [{ "system": "http://terminology.hl7.org/CodeSystem/observation-category", "code": "social-history" }] }],
        "code": { "coding": [{ "system": "http://loinc.org", "code": "11341-5", "display": "History of Occupation" }] },
        "subject": { "reference": "Patient/123" },
        "effectivePeriod": { "start": "2025-06-01" },
        "valueCodeableConcept": { "text": "Operador de camión de extracción" },
        "extension": [
          { "url": "http://hl7.org/fhir/us/odh/StructureDefinition/odh-Employer-extension",
            "valueReference": { "reference": "urn:uuid:org-contratista" } },
          { "url": "http://hl7.org/fhir/us/odh/StructureDefinition/odh-isCurrentJob-extension", "valueBoolean": true },
          { "url": "https://fhir.vigilancia-altitud.cl/StructureDefinition/faena",
            "valueReference": { "reference": "urn:uuid:faena", "display": "Faena Cerro Alto" } }
        ],
        "component": [
          { "code": { "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/vigilancia-altitud", "code": "tipo-exposicion" }] },
            "valueCodeableConcept": { "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/tipo-exposicion", "code": "cronica", "display": "Crónica intermitente" }] } },
          { "code": { "coding": [{ "system": "http://loinc.org", "code": "74159-5", "display": "Work schedule NIOSH" }] },
            "valueCodeableConcept": { "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/turno", "code": "7x7" }] } },
          { "code": { "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/vigilancia-altitud", "code": "altitud-faena" }] },
            "valueQuantity": { "value": 4200, "unit": "m", "system": "http://unitsofmeasure.org", "code": "m" } }
        ] },
      "request": { "method": "POST", "url": "Observation" } }
  ]
}
```

Consulta de la asignación vigente: `Observation?subject=Patient/123&code=http://loinc.org|11341-5&_sort=-date&_count=1`.

**Riesgos.**
- El system del RUT de empresas (`http://www.sii.cl/rut`) es **inventado** [no verificado]. CL Core no define uno para Organization según lo revisado.
- Que la Observation 11341-5 no tenga un código de ocupación en `value` es aceptable en R4 (`text`), pero no conforme a ODH.
- La altitud está duplicada (Location y componente), así que hay que mantenerlas sincronizadas al editar la faena.
- `altitude` WGS84 es estrictamente elipsoidal, pero se usa como msnm (diferencia < 50 m en Chile, irrelevante para el corte).

---

## C. Sexo obligatorio y cortes de hemoglobina

### Decisión

- **`Patient.gender` obligatorio** con los 4 valores (es género administrativo, binding required: https://hl7.org/fhir/R4/valueset-administrative-gender.html).
- Además, un campo obligatorio **"Sexo para uso clínico"** (masculino / femenino / otro-desconocido) que se guarda en la extensión **`http://hl7.org/fhir/StructureDefinition/patient-sexParameterForClinicalUse`** [V].
- Por defecto, el formulario copia `gender` cuando es male o female. El clínico puede cambiarlo.
- La lógica de cortes usa el SPCU. Si no existe, usa `gender` si es male o female. Si no, **amarillo** "sexo clínico no definido; cortes de Hb no aplicables".
- **No** restringir `gender` a male/female: falsea un dato administrativo y no es necesario.

**Verificación de la extensión [V]** (https://hl7.org/fhir/extensions/StructureDefinition-patient-sexParameterForClinicalUse.json):

- Pack de extensiones 5.x (base R5), `status=active`, trial-use, **FMM 1**.
- Contexto: Resource.
- Subextensiones:
  - `value` 1..1 CodeableConcept, binding **required** a `http://terminology.hl7.org/ValueSet/sex-parameter-for-clinical-use`
  - `period` 0..1
  - `comment` 0..1
  - `supportingInfo` 0..*
  - `intendedClinicalUse` 0..*
- Códigos del CodeSystem `http://terminology.hl7.org/CodeSystem/sex-parameter-for-clinical-use`: `female`, `male`, `specified`, `unknown`. **[M]**: la página del CodeSystem no se pudo leer (redirect). Confirmar.

**Uso en R4.** El pack de extensiones se publica para varias versiones y la URL canónica está en el namespace core, así que es usable como extensión en un recurso R4. HAPI sin validación de perfiles la almacena como extensión desconocida. **No verificado**: si el validador de HAPI R4 la resuelve. Con validación activada, podría emitir un warning por extensión no resoluble.

**Alternativa nacional.** CL Core define la extensión R4 `https://hl7chile.cl/fhir/ig/clcore/StructureDefinition/SexoBiologico` (CodeableConcept, AdministrativeGender, preferred) [V, CL Core 1.9.3]. Es más "local" pero semánticamente menos precisa: sexo biológico no es lo mismo que parámetro clínico. Se recomienda SPCU; SexoBiologico queda como opción si se quiere alinear con CL Core.

```json
"gender": "female",
"extension": [{
  "url": "http://hl7.org/fhir/StructureDefinition/patient-sexParameterForClinicalUse",
  "extension": [{ "url": "value", "valueCodeableConcept": { "coding": [{
    "system": "http://terminology.hl7.org/CodeSystem/sex-parameter-for-clinical-use", "code": "female", "display": "Apply female-typical setting or reference range" }] } }]
}]
```

**Riesgos.**
- FMM 1: puede cambiar.
- No se puede buscar por esta extensión, lo que no importa para el semáforo.
- La forma "anidada" de la extensión exige parseo en el cliente.

---

## D. Identificador RUT (CL Core)

### Decisión

Patient.identifier sigue el ejemplo oficial de CL Core 1.9.3 [V] (https://hl7chile.cl/fhir/ig/clcore/Patient-PacienteCL.json.html):

```json
"identifier": [{
  "use": "official",
  "type": {
    "extension": [{ "url": "https://hl7chile.cl/fhir/ig/clcore/StructureDefinition/CodigoPaises",
      "valueCodeableConcept": { "coding": [{ "system": "urn:iso:std:iso:3166", "code": "152", "display": "Chile" }] } }],
    "coding": [{ "system": "https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI", "code": "NNCHL", "display": "Chile" }]
  },
  "system": "http://regcivil.cl/Validacion/RUN",
  "value": "15236327-K"
}]
```

**Justificación.**
- Ejemplo y perfil CorePacienteCl: https://hl7chile.cl/fhir/ig/clcore/StructureDefinition-CorePacienteCl.html. Si existe un RUN vigente, el perfil dice que "DEBE ser ingresado". `identifier.type` está ligado a `VSTiposDocumentos` (extensible) con la extensión `paisEmisionDocumento` → `CodigoPaises`.
- El perfil **no fija** un `system` ni crea un slice para el RUN. `http://regcivil.cl/Validacion/RUN` proviene del ejemplo oficial.

**Normalización del valor.** El ejemplo usa `15.236.327-k`. Se recomienda guardar **sin puntos, con guion y DV en mayúscula** (`15236327-K`), para que la búsqueda `identifier=http://regcivil.cl/Validacion/RUN|15236327-K` y el conditional create (`ifNoneExist`) sean deterministas. El formateo con puntos queda solo para la vista.

**Riesgos.**
- En el build CL Core 2.0 (en evolución) aparece un perfil `cl-identifier-rut` y el CodeSystem `CSTipoIdentificador` con código `1` = RUN. La página dio 404, así que **no se verificó** su `system`.
- La guía MINSAL NID usa `01` y otro canonical. Si CL Core 2.0 se publica, el `type` podría cambiar. El `system` de regcivil se mantiene en el ejemplo publicado.

---

## E. Códigos LOINC

Los códigos de signos vitales están verificados contra el perfil Vital Signs R4 [V] (https://hl7.org/fhir/R4/observation-vitalsigns.html). Usar `category=vital-signs` y las unidades UCUM indicadas. Los de laboratorio y los puntajes se verificaron como se indica en la tabla.

| Dato | LOINC | Estado | Unidad UCUM |
|---|---|---|---|
| Panel de PA | 85354-9 (componentes 8480-6 sistólica / 8462-4 diastólica) | [V] correcto | mm[Hg] |
| Frecuencia cardíaca | 8867-4 | [V] | /min |
| SpO2 | **2708-6** como coding principal (exigido por el perfil R4) **+ 59408-5** como coding adicional | [V]: el perfil dice que 2708-6 reemplaza a 59408-5, que "puede incluirse" | % |
| Peso / talla / IMC | 29463-7 / 8302-2 / 39156-5 | [V] | kg / cm / kg/m2 |
| **Temperatura corporal** | **8310-5** | [V] | Cel |
| **Frecuencia respiratoria** | **9279-1** | [V] | /min |
| Panel de signos vitales (opcional) | 85353-1 | [V] | n/a |
| Hemoglobina | 718-7 | [M] correcto (Hb masa/vol en sangre) | g/dL |
| Glicemia | 2345-7 | [M] correcto (suero/plasma) | mg/dL |
| Creatinina | 2160-0 | [M] correcto (suero/plasma) | mg/dL |
| HbA1c | 4548-4 | [M] correcto | % |
| Colesterol total / HDL / TG | 2093-3 / 2085-9 / 2571-8 | [M] correcto | mg/dL |
| LDL | 13457-7 = LDL **calculado**. Si el laboratorio lo mide directo: 18262-6 [M] | [M] | mg/dL |
| **Cockcroft-Gault** | **35591-7** "Creatinine renal clearance predicted by Cockcroft-Gault formula" | [V3] existe | mL/min |
| **Framingham 10 años** | **65853-4** "General cardiovascular disease 10Y risk [#] Framingham.D'Agostino" (alternativas: 65851-8 CHD Wilson 1998, 65850-0 hard CHD ATP III) | [V3] existe. Hay que elegir el que corresponde a la tabla usada por MINSAL (la chilena adaptada); si es otra, documentarlo en `method` o `note` | % |
| **Lake Louise** | No se encontró en LOINC | No verificado: usar local | {score} |
| **PSQI global** | No se encontró en LOINC | No verificado: usar local | {score} |
| Test de esfuerzo (informe) | 18752-6 "Exercise stress test study" | [V3] | n/a |
| Estado de embarazo | 82810-3 | [V3] | n/a |

**CodeSystem local `{CS}/puntajes-altitud`** (Observation con `category=survey`):

- `lake-louise-total` (0–12, LLS 2018). Componentes `lls-cefalea`, `lls-gastrointestinal`, `lls-fatiga`, `lls-mareo`, cada uno 0–3, para evaluar la regla "3 puntos en un síntoma". Opcional `lls-funcional` (escala funcional, no suma). La versión 2018 eliminó el ítem de sueño: indicar la versión en `Observation.method.text`.
- `psqi-global` (0–21; > 5 = mala calidad). Opcional: 7 componentes `psqi-c1` a `psqi-c7`.
- `framingham-cl` solo si se usa la tabla chilena adaptada y no 65853-4.

Siempre `valueQuantity` con `system=http://unitsofmeasure.org`, `code={score}` (o `%` para Framingham).

Cockcroft-Gault: guardarlo como Observation `category=laboratory`, `code` 35591-7, con `derivedFrom` → la creatinina y el peso usados. Coherente con "los puntajes los ingresa el clínico". Si la app lo calcula, debe guardarlo de la misma forma.

**Riesgo.** La ausencia de LOINC para Lake Louise y PSQI se basa en búsquedas web, no en una consulta a la base LOINC. Revisar en https://loinc.org/search antes de cerrar. LOINC sí tiene paneles de algunos cuestionarios de sueño, y el PSQI podría tener código.

---

## F. Evaluaciones y vigencia

### Decisión

**Encounter = evaluación.**
- `status=finished`
- `class` = `AMB` (`http://terminology.hl7.org/CodeSystem/v3-ActCode`)
- `type` = CodeSystem local `{CS}/tipo-evaluacion` con los códigos:
  - `preocupacional`
  - `ocupacional-periodica`
  - `vigilancia`
  - `esporadica`
  - `extrema-altitud`
  - `pre-egreso`
  - `aclimatacion-llegada`
  - `aclimatacion-24h`
  - `aclimatacion-48h`
- `serviceProvider` = OA o centro; `location` = policlínico o faena; `period` = fecha.
- Todas las Observations y DiagnosticReports de la visita llevan `encounter`.

> **Actualización (spec 008, 2026-12-02):** implementado con la base canónica del proyecto y
> códigos en inglés: `code` = `{BASE}/CodeSystem/altitude-surveillance#fitness-decision`,
> `conclusionCode` = `{BASE}/CodeSystem/fitness-decision` (`fit`, `fit-with-restrictions`,
> `temporarily-unfit`, `permanently-unfit`) más restricciones codificadas en
> `{BASE}/CodeSystem/fitness-restriction`; `effectivePeriod.end` solo en las decisiones de aptitud
> (vencimiento del examen ocupacional vigente); extensión con el color del semáforo al decidir. Es
> una decisión por registro (no necesariamente por evaluación). Ver `docs/fhir-profiles.md`.

**Resultado de aptitud = `DiagnosticReport`** (una por evaluación):
- `status=final`
- `code` = `{CS}/vigilancia-altitud#aptitud-altitud`
- `category` local `aptitud`
- `encounter`, `issued`, `performer` (médico)
- `conclusionCode` = `{CS}/resultado-aptitud`: `apto` | `apto-con-restriccion` | `no-apto-transitorio` | `no-apto-absoluto`
- `conclusion` = restricciones en texto
- **`effectivePeriod.start` = fecha de evaluación; `effectivePeriod.end` = fecha de vencimiento**
- `result[]` opcional

**El semáforo NO se persiste.** Se calcula al vuelo. Si se quiere auditar, va en `DiagnosticReport.extension` local o como Observation aparte, pero no es necesario.

**Justificación.**
- DiagnosticReport (https://hl7.org/fhir/R4/diagnosticreport.html) tiene `conclusionCode` codificado, `performer` y agrupa resultados. Es el "informe" que más adelante firmará un médico (en el roadmap: `DiagnosticReport` + `presentedForm`/Provenance).
- Responde bien a la separación de privacidad: RR.HH. puede recibir solo el DiagnosticReport **sin `result`** (Consent en el roadmap).
- Observation serviría pero no tiene "conclusión" ni performer firmante.
- Flag (https://hl7.org/fhir/R4/flag.html) es para advertencias operativas, no para resultados clínicos.
- Se puede añadir un Flag "No apto vigente" con `period` como **complemento** de UI, no como fuente de verdad.

```json
{
  "resourceType": "DiagnosticReport", "status": "final",
  "category": [{ "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/vigilancia-altitud", "code": "aptitud" }] }],
  "code": { "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/vigilancia-altitud", "code": "aptitud-altitud", "display": "Aptitud para trabajo en gran altitud" }] },
  "subject": { "reference": "Patient/123" },
  "encounter": { "reference": "Encounter/456" },
  "effectivePeriod": { "start": "2026-11-30", "end": "2027-11-30" },
  "issued": "2026-11-30T12:00:00-03:00",
  "performer": [{ "display": "Dra. Ejemplo" }],
  "conclusionCode": [{ "coding": [{ "system": "https://fhir.vigilancia-altitud.cl/CodeSystem/resultado-aptitud", "code": "apto-con-restriccion", "display": "Apto con restricción" }] }],
  "conclusion": "Control de PA en 3 meses."
}
```

**Riesgos.**
- **`effective[x]` en R4 significa "momento clínicamente relevante del informe", no "vigencia"**. Usar `effectivePeriod.end` como vencimiento es una **convención del proyecto** (ya propuesta en el brief) y debe documentarse. La alternativa estricta es `effectiveDateTime` = fecha + extensión local `{SD}/vigencia` (Period). Es más correcta pero menos práctica.
- Sea cual sea la opción, el vencimiento se puede recalcular con edad + tipo (sección 3.1). La app debería sugerirlo y dejar que el médico lo ajuste.

---

## G. Altitud ≥ 5.500 msnm: autorización SEREMI

A futuro, registrar la resolución SEREMI como **`DocumentReference`** con:
- `type` local `autorizacion-seremi`
- `subject` = Patient
- `custodian`/`author` = Organization SEREMI
- `context.period` = vigencia
- `content.attachment` = PDF

No está en la lista actual del servidor. La alternativa es un DiagnosticReport con `presentedForm` y la Organization SEREMI como `performer`. No se debe usar Consent, que es para el permiso del paciente y no para la autorización de una autoridad.

---

## Tabla resumen

| Dato | Recurso / elemento | Código / sistema |
|---|---|---|
| RUT trabajador | Patient.identifier | system `http://regcivil.cl/Validacion/RUN`; type `https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSCodigoDNI#NNCHL` |
| Género administrativo | Patient.gender | AdministrativeGender (4 valores) |
| Sexo para cortes clínicos | Patient.extension | `http://hl7.org/fhir/StructureDefinition/patient-sexParameterForClinicalUse` → `http://terminology.hl7.org/CodeSystem/sex-parameter-for-clinical-use` male/female |
| Empresa mandante | Organization (vía Location.managingOrganization) | RUT empresa (system local, no verificado) |
| Contratista / empleador | Organization vía `odh-Employer-extension` | `http://hl7.org/fhir/us/odh/StructureDefinition/odh-Employer-extension` |
| Faena + altitud | Location.position.altitude (m) | n/a |
| Asignación laboral | Observation social-history | LOINC 11341-5 + extensión `{SD}/faena` |
| Tipo de exposición | Observation.component | `{CS}/tipo-exposicion` (cronica, esporadica, extrema) |
| Turno | Observation.component | LOINC 74159-5 + `{CS}/turno` (7x7, 4x3, …) |
| PA | Observation vital-signs | 85354-9 (8480-6 / 8462-4) |
| FC / FR / T° | Observation vital-signs | 8867-4 / 9279-1 / 8310-5 |
| SpO2 | Observation vital-signs | 2708-6 (+ 59408-5) |
| Peso / talla / IMC | Observation vital-signs | 29463-7 / 8302-2 / 39156-5 |
| Hb / glicemia / creatinina / HbA1c | Observation laboratory | 718-7 / 2345-7 / 2160-0 / 4548-4 |
| CT / HDL / LDL / TG | Observation laboratory | 2093-3 / 2085-9 / 13457-7 (18262-6 directo) / 2571-8 |
| Cockcroft-Gault | Observation laboratory | 35591-7 |
| Framingham | Observation survey | 65853-4 (o local `framingham-cl`) |
| Lake Louise | Observation survey + componentes | `{CS}/puntajes-altitud#lake-louise-total` |
| PSQI | Observation survey | `{CS}/puntajes-altitud#psqi-global` |
| Embarazo | Condition 77386006 u Observation 82810-3 | SNOMED / LOINC |
| HTA, DM, apnea, IC, arritmia, epilepsia, HAPE, HACE | Condition (clinicalStatus, verificationStatus) | SNOMED 38341003, 73211009/44054006/46635009, 78275009/73430006, 84114007, lista de arritmias, 84757009, 233707008, 230762003 |
| Clase de fármaco | MedicationStatement.medicationCodeableConcept | ATC `http://www.whocc.no/atc`: C02–C09 antiHTA, C10 hipolipemiantes (C10AB fibratos), A10 antidiabéticos, S01EC01 acetazolamida |
| CPAP | Procedure (si existe) u Observation category=therapy | SNOMED 47545007 |
| Test de esfuerzo | DiagnosticReport | LOINC 18752-6 |
| Estudio HAPE/HACE | Condition.evidence.detail → DiagnosticReport | n/a |
| Tipo de evaluación | Encounter.type | `{CS}/tipo-evaluacion` |
| Aptitud + vigencia | DiagnosticReport.conclusionCode + effectivePeriod | `{CS}/resultado-aptitud` |
| Autorización SEREMI (futuro) | DocumentReference | `autorizacion-seremi` (local) |

## No verificado en fuentes oficiales

- Códigos SNOMED marcados [M]: 38341003, 59621000, 73211009, 44054006, 46635009, 78275009, 73430006, 84114007, 49436004, 25569003, 27885002, 5370000, 698247007, 84757009, 47545007, 17621005, 60001007. HAPE 233707008 y HACE 230762003 solo en MedGen/findacode.
- Códigos LOINC de laboratorio (718-7, 2345-7, 2160-0, 4548-4, 2093-3, 2085-9, 13457-7, 2571-8, 18262-6): de memoria, son códigos de uso muy extendido. 35591-7, 65853-4, 18752-6 y 82810-3: solo en espejos de terceros.
- Inexistencia de LOINC para Lake Louise y PSQI: solo búsquedas web.
- Códigos del CodeSystem sex-parameter-for-clinical-use (la página dio redirect) y si el validador de HAPI R4 resuelve la extensión SPCU.
- Perfil `cl-identifier-rut` de CL Core 2.0 (404). System para el RUT de Organization (`http://www.sii.cl/rut` es inventado).
- Códigos ATC concretos (C09AA02, C10AX06, S01EC01): de memoria.
- Si el HAPI de Medblocks expone Procedure/DocumentReference (revisar `GET /metadata`).
