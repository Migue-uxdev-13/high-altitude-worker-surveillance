# Brief para desarrollo: App FHIR de vigilancia de salud para trabajadores mineros expuestos a gran altitud

> **Para quién es este documento:** para la persona que construirá la aplicación sobre HL7 FHIR en el marco del **Medblocks FHIR App Challenge**.
> **De dónde sale:** consolida, filtrando solo lo relativo a gran altitud, los dos documentos de investigación del proyecto: *"Problemas de salud para una app FHIR: Chile y el mundo"* y *"Vigilancia de salud en gran altitud: regulación, guías y empresas"* (noviembre 2026).
> **Advertencia de diseño:** la app es **apoyo a la decisión**. La aptitud laboral la firma un médico, y la interfaz debe decirlo explícitamente.

---

## 1. El problema en una frase

En Chile, miles de trabajadores mineros suben a faenas sobre 3.000 msnm en turnos rotativos. La ley obliga a vigilar su salud con exámenes, plazos y valores de corte muy precisos, pero hoy esos datos quedan **dispersos entre mutualidad, contratista, policlínico de faena y empresa** (PDF, correos, planillas Excel), y nadie los sigue en el tiempo. La app propuesta es una **ficha FHIR del trabajador expuesto a altura**, con un **semáforo de aptitud** basado directamente en las reglas de la Guía Técnica del MINSAL.

---

## 2. Por qué importa

### 2.1 Riesgo de salud
- La exposición a **hipobaria intermitente crónica** (subir y bajar de la altura en turnos, p. ej. 7x7 o 4x3) produce mal agudo de montaña, policitemia (hemoglobina alta), alteraciones del sueño (apnea central) y descompensación de enfermedades crónicas, en especial cardiovasculares.
- El trasfondo poblacional agrava el riesgo: en Chile **74% de los adultos tiene sobrepeso u obesidad, 28% hipertensión y 12% diabetes** (ENS 2016-17). A nivel mundial, la presión arterial alta es el principal factor de riesgo metabólico (25% de las muertes por enfermedades crónicas, OMS).
- Turnos, aislamiento y altura también agravan el riesgo de salud mental en minería (Cochilco, 2026).

### 2.2 Es obligatorio y está normado con números
La vigilancia en altura **no es opcional** en Chile. Se apoya en cuatro capas normativas:

| Norma | Quién la dicta | Qué exige (relevante para la app) |
|---|---|---|
| **Ley 16.744** (accidentes y enfermedades profesionales) | Congreso | Los organismos administradores (mutualidades e ISL) hacen la vigilancia de salud y notifican enfermedades. |
| **DS 594/1999, modificado por DS 28/2012** | MINSAL | Define **expuesto**: trabajo **sobre 3.000 msnm**, por **más de 6 meses**, con **al menos 30% del tiempo en turnos rotativos**. Capacitación mínima de **3 horas/año**. Programa preventivo escrito a cargo de médico o enfermera. **Sobre 5.500 msnm** se requiere autorización sanitaria (SEREMI). |
| **Guía Técnica de hipobaria intermitente crónica (2013)** | MINSAL, Depto. Salud Ocupacional | Batería de exámenes, periodicidad, **contraindicaciones con valores de corte**, aclimatación y pre-egreso. Es la referencia clínica obligatoria. |
| **Compendio SUSESO, Libro IV** (Circular 3542/2020, vigente desde sept. 2021) | SUSESO | **Plazos y registros**: registro de centros de trabajo en SISESAT (módulo EVAST/Hipobaria); nómina de expuestos en **60 días hábiles**; informe mensual a la empresa en los primeros **10 días hábiles**; resultados al trabajador en **20 días hábiles**; **reposo en 48 horas** si hay alteración. |

**Implicancia directa para el desarrollo:** como las reglas son numéricas y explícitas, se pueden programar tal cual como un motor de reglas (semáforo).

### 2.3 Hay una brecha tecnológica clara
- El servicio lo prestan por ley las **mutualidades** (ACHS, Mutual de Seguridad CChC, IST) y el **ISL**, más prestadores privados y startups con plataformas propias: **CMT** (CMT Connect, dashboards, API a ERP), **Pulso Salud** (riesgo cardiometabólico cruzado con años de exposición), **Workmed** (modelos de riesgo y telemedicina), **FIVOSH** (centraliza exámenes, integra con ERP de RR.HH. y control de acceso).
- **Ninguna declara usar HL7 FHIR.** Todas usan modelos de datos e integraciones propietarias.
- Fuera de Chile no hay un protocolo tan detallado: Perú exige exámenes de aptitud para altura en minería (DS 024-2016-EM), y el software global (Cority, International SOS) no tiene un módulo específico de hipobaria.

### 2.4 La política pública chilena apunta a FHIR
- **Ley 21.668 (2024)** obliga a prestadores públicos y privados a tener fichas clínicas interoperables.
- El MINSAL adoptó **FHIR como estándar base** y existe la guía nacional **CL Core** de HL7 Chile (RUT como identificador).

**Argumento de diferenciación:** una app sobre FHIR, con reglas tomadas directamente de la guía MINSAL, es **abierta, auditable y portable** entre mutualidad, contratista y mandante. Eso no lo ofrece hoy ninguna de las soluciones del mercado.

---

## 3. Dominio: lo que el desarrollador debe entender

### 3.1 Tipos de trabajador / evaluación
Todos parten de la misma **batería base**; cambia la frecuencia y los exámenes extra.

**Batería base (evaluación preocupacional):**
- Encuesta de salud y evaluación médica
- Peso, talla, IMC, presión arterial y pulso
- Electrocardiograma de reposo y radiografía de tórax
- Hemoglobina, glicemia, creatinina y perfil lipídico
- Riesgo cardiovascular de Framingham
- Cuestionario de Lake Louise (mal agudo de montaña)

| Tipo | Quién | Exámenes | Vigencia / frecuencia |
|---|---|---|---|
| **Preocupacional** | Ingresa a exposición crónica | Batería base completa | 1 año; paga la empresa |
| **Ocupacional periódica** | Expuesto crónico ya contratado (la realiza el organismo administrador, OA) | Batería base; Rx de tórax solo cada 5 años | < 40 años: cada 3 años · 40–55: cada 2 · > 55: anual |
| **Vigilancia de salud** ⭐ | Expuesto > 6 meses y ≥ 30% en turnos (inscribe y realiza el OA) | **Hemoglobina** (basal, al año, luego según ocupacional) y **sueño – Pittsburgh** (misma frecuencia; si alterado → saturación nocturna) | Seguimiento longitudinal |
| **Exposición esporádica** | Sube ocasionalmente | Batería base (sin Rx si hay una de < 5 años); sin Lake Louise en controles de 24/48 h | 1 año; paga la empresa |
| **Extrema altitud** | ≥ 5.500 msnm, cualquier régimen | Batería base + prueba de esfuerzo (cualquier edad) + test de tolerancia a la hipoxia | 1 año; autoriza la SEREMI |
| **Pre-egreso** | Termina contrato o baja de 3.000 m (realiza el OA) | Hemoglobina y evaluación médica | Al egreso; Hb alterada → tratamiento hasta remisión |

⭐ **La vigilancia de salud es el núcleo de la app:** es el único tipo con exámenes repetidos en el tiempo, donde ver la evolución (hemoglobina, sueño, PA) aporta valor real.

Además: **aclimatación al llegar a faena**: control al llegar, a las 24 h y a las 48 h (PA, saturación y Lake Louise).

### 3.2 Contraindicaciones con valor de corte (Guía Técnica, sección 8.6)
Son la base del semáforo.

| Parámetro | Contraindica trabajar sobre 3.000 msnm |
|---|---|
| Presión arterial | HTA sin tratamiento o descompensada. **> 139/89 requiere estudio** |
| IMC | **> 35**. Entre 30 y 35 con Framingham 6–9% → test de esfuerzo |
| Framingham | **≥ 10%** sin test de esfuerzo ni tratamiento |
| Hemoglobina | **> 18,5 g/dl (hombres) / > 17,5 (mujeres)**. Anemia: **< 12 (hombres) / < 11 (mujeres)** |
| Diabetes | Descompensada; se exige **HbA1c < 7%** |
| Función renal | Clearance de Cockcroft-Gault **< 60 ml/min** |
| Triglicéridos | **> 500 mg/dl** sin tratamiento |
| Otras | Embarazo, apnea del sueño sin tratar, insuficiencia cardíaca, arritmias graves, epilepsia con crisis en el último año, antecedente de edema pulmonar o cerebral de altura sin estudio, entre otras |

- Las condiciones tratables son **contraindicaciones transitorias** (estudio o tratamiento y reevaluación); las otras son **absolutas** (reubicación bajo 3.000 msnm).
- **Lake Louise:** descender o tratar si hay **3 puntos en un síntoma o suma > 6**.

### 3.3 Etapas hasta quedar habilitado

```mermaid
flowchart TD
    S1["1. Asignación a faena sobre 3.000 m<br/>RR.HH. clasifica: crónica, esporádica o extrema"] --> S2["2. Nómina de expuestos al OA<br/>60 días hábiles; registro en SISESAT"]
    S2 --> S3["3. Evaluación preocupacional<br/>Batería base + EMPA"]
    S3 --> D1{¿Contraindicación?}
    D1 -- transitoria --> R1["Estudio o tratamiento"] --> S3
    D1 -- absoluta --> R2["No puede exponerse<br/>Reubicación bajo 3.000 msnm"]
    D1 -- no --> S4["4. Capacitación en hipobaria<br/>mín. 3 h/año"]
    S4 --> D2{¿Sobre 5.500 m?}
    D2 -- sí --> R3["Autorización SEREMI<br/>Prueba de esfuerzo + test de hipoxia"] --> S5
    D2 -- no --> S5["5. Acreditación de acceso*<br/>Control de acceso valida examen vigente"]
    S5 --> S6["6. Subida y aclimatación<br/>Policlínico: llegada, 24 h, 48 h"]
    S6 --> D3{¿Lake Louise alto?}
    D3 -- sí --> R4["Descenso o tratamiento"]
    D3 -- no --> S7["7. Habilitado para trabajar<br/>Entra a vigilancia; examen vence según edad"]
    S7 -. al vencer el examen .-> S3
```

\* El paso 5 no lo exige la norma; es práctica habitual de la industria. El orden de la capacitación respecto de la evaluación no está fijado en la norma.

### 3.4 Actores y sistemas

```mermaid
flowchart LR
    subgraph Empresas
        ERP["RR.HH. / ERP<br/>contratos, cargos"]
        ACC["Control de acceso"]
        POL["Policlínico de faena"]
        CON["Empresa contratista"]
    end
    subgraph Prestadores["Prestadores de salud"]
        CPO["Centro preocupacional"]
        LAB["Laboratorio e imágenes"]
        OA["Mutualidad o ISL"]
        APS["Salud común (APS)"]
    end
    subgraph Estado
        SUS["SUSESO · SISESAT"]
        SER["SEREMI de Salud"]
        MIN["MINSAL Salud Ocupacional"]
    end
    T["Trabajador<br/>RUT, faena, turno, altitud"] -- consiente --> FHIR
    Empresas <--> FHIR["Ficha FHIR (la app)"]
    Prestadores <--> FHIR
    OA --> SUS
    ERP --> SER
```

Hacia el Estado la ficha no reporta directamente: lo hace la mutualidad (a SISESAT) y la empresa (a la SEREMI).

### 3.5 Privacidad: regla de oro
- El **trabajador** recibe copia completa de su evaluación.
- La **empresa (RR.HH., control de acceso)** recibe **solo apto / no apto y vigencia**, salvo **consentimiento expreso** del trabajador (Guía Técnica + Ley 20.584).
- El detalle clínico circula solo entre prestadores de salud.
- La app del challenge usa pacientes de ejemplo, pero el diseño debe dejar preparada esta separación.

---

## 4. Requisitos del challenge (Medblocks FHIR App Challenge)

App para **un profesional** que necesita ver en un solo lugar la información de sus pacientes, conectada a un servidor FHIR de Medblocks (URL + bearer token) con pacientes de ejemplo. Plazo: **2 semanas**.

| Semana | Funcionalidad obligatoria | Recursos FHIR |
|---|---|---|
| 1 | Listar, crear (con validación), editar y buscar pacientes por nombre | Patient |
| 2 | Ficha del paciente: datos demográficos, signos vitales (PA, FC, T°, FR, SatO2, talla, peso, IMC), condiciones activas y medicamentos activos | Patient, Observation, Condition, MedicationRequest / MedicationStatement |

El diseño de la ficha es libre y puede aplicarse a un contexto propio.

**Usuario de la app:** médico o enfermera del policlínico de faena o de la mutualidad (no RR.HH.).

---

## 5. Necesidades y alcance propuesto

### 5.1 Dentro del alcance (15 días)

**Semana 1: gestión de trabajadores**
- Lista, alta (con validación), edición y búsqueda de trabajadores.
- Identificador **RUT** según CL Core (con validación de dígito verificador).
- Datos ocupacionales: empresa (mandante/contratista), faena, altitud de la faena, tipo de exposición (crónica, esporádica, extrema), turno.

**Semana 2: ficha de vigilancia**
- Signos vitales y laboratorio **en el tiempo** (gráficos de tendencia, sobre todo hemoglobina, PA, IMC, SatO2).
- Condiciones activas y fármacos activos (antihipertensivos, acetazolamida, etc.).
- Puntajes: Lake Louise, Pittsburgh, Framingham.
- **Semáforo de aptitud** que aplique las reglas de la sección 3.2 (Hb, IMC, PA, HbA1c, Framingham, clearance, triglicéridos).
- **Alerta de exámenes vencidos** según edad y tipo de evaluación (sección 3.1).
- Mensaje visible: *"El semáforo es apoyo a la decisión. La aptitud la firma un médico."*

### 5.2 Fuera del alcance (roadmap)
- Integración con SISESAT o sistemas de las mutualidades.
- Firma médica del informe de aptitud.
- IA predictiva de riesgo.
- Vista de RR.HH. con gestión de consentimiento.
- Control de acceso a faena, autorización SEREMI.

---

## 6. Mapeo orientativo a recursos FHIR (R4)

| Dato de la norma | Recurso FHIR | Notas de implementación |
|---|---|---|
| Trabajador (RUT, sexo, fecha de nacimiento) | **Patient** (perfil CL Core si es posible) | `identifier` con RUT. Sexo y edad son necesarios para los cortes de Hb y la periodicidad. |
| Empresa mandante / contratista | **Organization** | `Patient.managingOrganization` o extensión. |
| Faena y altitud (msnm) | **Location** (`position.altitude`) | La altitud define si aplica la norma (> 3.000) y si es extrema (≥ 5.500). |
| Tipo de exposición y turno | Extensión en Patient, o **EpisodeOfCare** / **Observation** de exposición | Decisión de diseño; una extensión simple basta para el challenge. |
| PA, FC, SatO2, peso, talla, IMC, T°, FR | **Observation** – perfil Vital Signs | Ya exigido en semana 2. |
| Hemoglobina, glicemia, creatinina, perfil lipídico, HbA1c | **Observation** de laboratorio (`category = laboratory`) | Usar códigos LOINC. |
| Clearance de Cockcroft-Gault | **Observation** derivada (calculada) | Requiere edad, peso, sexo y creatinina. |
| ECG, radiografía de tórax | **DiagnosticReport** (+ Observation si aplica) | Para el challenge basta el informe y la fecha (para calcular vencimiento). |
| Lake Louise, Pittsburgh (PSQI), Framingham | **Observation** con puntaje, o **Questionnaire** + **QuestionnaireResponse** | Los puntajes alimentan el semáforo. Lake Louise y Pittsburgh se prestan para Questionnaire. |
| HTA, diabetes, apnea del sueño, embarazo, etc. | **Condition** | Condiciones activas, ya exigidas en semana 2. |
| Fármacos | **MedicationStatement** / **MedicationRequest** | Ya exigidos en semana 2. |
| Evaluación (preocupacional, ocupacional, aclimatación…) | **Encounter** | `type` = tipo de evaluación; permite agrupar exámenes de una visita. |
| Resultado apto / no apto y vigencia | **DiagnosticReport** con `conclusion` / `conclusionCode` (u Observation) | `effectivePeriod` para la vigencia. Es el **único dato que vería RR.HH.** |
| Consentimiento del trabajador | **Consent** | Roadmap (vista RR.HH.). |
| Nómina de expuestos | **Group** | Roadmap (reporte a la mutualidad). |
| Derivación a APS (EMPA, apnea obstructiva) | **ServiceRequest** | Roadmap. |

### 6.1 Códigos LOINC sugeridos (verificar antes de usar)

| Dato | LOINC |
|---|---|
| Presión arterial (panel) | 85354-9 (sistólica 8480-6, diastólica 8462-4) |
| Frecuencia cardíaca | 8867-4 |
| Saturación de oxígeno (oximetría de pulso) | 59408-5 |
| Peso / talla / IMC | 29463-7 / 8302-2 / 39156-5 |
| Hemoglobina | 718-7 |
| Glicemia (suero/plasma) | 2345-7 |
| Creatinina (suero/plasma) | 2160-0 |
| HbA1c | 4548-4 |
| Colesterol total / HDL / LDL / triglicéridos | 2093-3 / 2085-9 / 13457-7 / 2571-8 |

Para **Lake Louise**, **Framingham** y **tipo de exposición** puede no haber un código estándar adecuado: definir un **CodeSystem local** del proyecto y documentarlo.

### 6.2 Lógica del semáforo (pseudocódigo orientativo)

```text
ROJO (contraindicación, requiere evaluación médica):
  Hb > 18.5 (H) | Hb > 17.5 (M)
  Hb < 12 (H)   | Hb < 11 (M)           -> anemia
  IMC > 35
  Framingham >= 10% sin test de esfuerzo/tratamiento
  HbA1c >= 7% en diabético
  Clearance Cockcroft-Gault < 60 ml/min
  Triglicéridos > 500 sin tratamiento
  Condition activa: embarazo, apnea sin tratar, insuf. cardíaca, ...
  Lake Louise: 3 pts en un síntoma o suma > 6   -> descenso

AMARILLO (requiere estudio / dato faltante / por vencer):
  PA > 139/89
  IMC 30–35 con Framingham 6–9%          -> test de esfuerzo
  Examen vencido o próximo a vencer según edad y tipo
  Falta algún examen de la batería

VERDE: ninguna de las anteriores.
```

Periodicidad de la ocupacional según edad: `< 40 → 3 años`, `40–55 → 2 años`, `> 55 → 1 año`. Rx de tórax cada 5 años. Preocupacional, esporádica y extrema: vigencia 1 año.

---

## 7. Intercambios de datos (para contexto de interoperabilidad)

| # | Desde | Hacia | Qué dato viaja | Recurso FHIR | En el challenge |
|---|---|---|---|---|---|
| 1 | RR.HH. / ERP | Ficha FHIR | Identidad, RUT, cargo, faena, altitud, tipo de exposición | Patient (+ Organization, Location) | **Sí: semana 1** |
| 2 | Centro preocupacional, laboratorio, imágenes | Ficha FHIR | Vitales, Hb, glicemia, creatinina, lípidos, ECG, Rx, Framingham, Lake Louise | Observation, DiagnosticReport | **Sí: semana 2** |
| 3 | Médico evaluador | Ficha FHIR | Diagnósticos, fármacos, contraindicaciones, conclusión y vigencia | Condition, MedicationStatement, DiagnosticReport | **Sí: semana 2 + semáforo** |
| 4 | Policlínico de faena | Ficha FHIR | Controles de aclimatación (llegada, 24 h, 48 h) | Observation, Encounter | Opcional |
| 5 | Ficha FHIR | Control de acceso y RR.HH. | Solo apto/no apto y vencimiento | DiagnosticReport resumido, Consent | Opcional |
| 6 | Mutualidad / ISL | Ficha FHIR → SISESAT | Vigilancia (Hb, Pittsburgh), pre-egreso, nómina | Observation, QuestionnaireResponse, Group | No |
| 7 | Ficha FHIR | APS | EMPA, derivación de apnea, resumen clínico (Ley 21.668) | ServiceRequest, Bundle | No |

El punto que más duele hoy es el **#2 combinado con el #5**: el examen lo hace un prestador, pero la empresa necesita saber si está vigente para dejar subir al trabajador. Ninguna norma exige FHIR para este flujo; es una propuesta de diseño.

---

## 8. Sugerencia de datos de ejemplo

Crear 6 a 10 trabajadores ficticios que cubran los casos del semáforo, por ejemplo:
- Verde: 32 años, todos los exámenes vigentes y normales.
- Rojo por policitemia: hombre con Hb que sube de 17,2 a 18,9 g/dl en tres controles.
- Amarillo por PA 145/92 sin diagnóstico de HTA.
- Rojo por IMC 36.
- Amarillo por examen ocupacional vencido (52 años, último examen hace 2 años y 2 meses).
- Faena a 5.600 msnm sin autorización registrada.
- Lake Louise con suma 7 en control de 24 h.

---

## 9. Fuentes

- [Guía Técnica MINSAL: hipobaria intermitente crónica por gran altitud (copia IST)](https://testing.ist.cl/wp-content/uploads/pdfs/guia_tecnica_publicada.pdf)
- [ACHS: protocolos MINSAL de hipobaria (DS 594 / DS 28)](https://achs.cl/docs/librariesprovider2/empresa/centro-de-fichas/documentos-esenciales/protocolos-ministerio-de-salud-hipobaria-intermitente-cronica-por-gran-altitud.pdf)
- [Compendio SUSESO: vigilancia de hipobaria (Libro IV)](https://www.suseso.gob.cl/613/w3-propertyvalue-485144.html)
- [Compendio SUSESO: evaluación de salud por hipobaria](https://www.suseso.gob.cl/613/w3-propertyvalue-485147.html)
- [Medblocks: What you will build](https://medblocks.com/training/courses/fhir-app-challenge/12-what-you-will-build)
- [MINSAL: Ley 21.668 de interoperabilidad de fichas clínicas](https://www.minsal.cl/ley-de-interoperabilidad-de-fichas-clinicas-fue-publicada-en-el-diario-oficial/)
- [Paquetes FHIR de Chile (CL Core)](https://packages.fhir.org/jurisdictions/CL)
- [ENS 2016-17, primeros resultados](https://ipsuss.cl/ipsuss/site/docs/20171122/20171122142253/ens_2016_17_primeros_resultados.pdf)
- [OMS: Enfermedades no transmisibles](https://www.who.int/News-Room/Fact-Sheets/Detail/Noncommunicable-Diseases)
- [Cochilco: salud mental en la industria minera (2026)](https://www.cochilco.cl/web/download/1009/2026/16749/salud-mental-en-la-industria-minera-nacional.pdf)
- Reporte Minero: [CMT](https://www.reporteminero.cl/noticia/noticias/2026/08/cmt-healthtech-salud-ocupacional-mineria-chile-peru-ai), [Pulso Salud](https://www.reporteminero.cl/noticia/entrevistas/2026/09/pulso-salud-impulsa-el-paso-de-los-examenes-en-papel-a-dashboards-clinicos-predictivos), [Workmed](https://www.reporteminero.cl/noticia/expomin-2025/2025/04/workmed-presenta-ecosistema-salud-digital-expomin-2025), [FIVOSH](https://www.reporteminero.cl/noticia/tecnologia/2026/03/fivosh-ia-salud-ocupacional-mineria-chile)
- [El Peruano: DS 024-2016-EM](https://busquedas.elperuano.pe/normaslegales/aprueban-reglamento-de-seguridad-y-salud-ocupacional-en-mine-decreto-supremo-n-024-2016-em-1409579-1/)
- [Küpper y otros (2011): Work in Hypoxic Conditions, consenso UIAA MedCom](https://academic.oup.com/annweh/article/55/4/369/235000)
