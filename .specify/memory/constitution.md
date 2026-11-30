# High-Altitude Worker Surveillance Constitution

Las palabras **DEBE**, **NO DEBE**, **DEBERÍA** y **PUEDE** tienen el sentido de RFC 2119
(MUST, MUST NOT, SHOULD, MAY). Documentos de referencia: `docs/PLAN.md` (decisiones D1–D22),
`docs/INFORMATION-ARCHITECTURE.md` y `docs/vigilancia-gran-altitud-brief-fhir.md`.

## Core Principles

### I. Challenge First

- El **Hito A** (listar, crear con validación, editar y buscar pacientes, más la ficha con
  demográficos, signos vitales, condiciones activas y medicamentos activos) DEBE estar completo,
  desplegado y verificado antes de comenzar cualquier spec del Hito B.
- Una funcionalidad del Hito B NO DEBE degradar ni bloquear el funcionamiento del Hito A.
- Toda spec DEBE declarar a qué hito pertenece y qué fase de `docs/PLAN.md` implementa.

**Razón:** el challenge de Medblocks define el mínimo evaluable; el valor agregado solo cuenta
si el núcleo funciona.

### II. FHIR R4 Conformance

- Los datos clínicos DEBEN representarse con recursos estándar de FHIR R4 (4.0.1) y sus
  elementos nativos antes que con extensiones. Toda extensión o CodeSystem local DEBE tener una
  URL canónica del proyecto y estar documentado en `docs/`.
- Las codificaciones DEBEN usar LOINC (observaciones), SNOMED CT (condiciones), RxNorm + ATC
  (medicamentos) y UCUM (unidades). Los signos vitales DEBEN seguir el perfil Vital Signs de R4
  (p. ej. SpO₂ = 2708-6).
- Las lecturas DEBEN buscar cada concepto clínico por un **conjunto de códigos equivalentes**
  (p. ej. creatinina = {2160-0, 38483-4}), nunca por un único código fijo.
- Todo código nuevo DEBE validarse contra `tx.fhir.org` (script `validate-codes`) antes de
  usarse en formularios, reglas o seed.
- Editar un recurso DEBE preservar los elementos que la app no maneja (identificadores,
  extensiones, datos de Synthea): se modifica el recurso original y se guarda con `If-Match`.
- Las convenciones no estrictas (p. ej. ODH sin declarar conformidad, `conclusionCode` para
  aptitud) DEBEN quedar registradas como decisión en `docs/`.

**Razón:** la diferenciación del proyecto es ser abierto, portable e interoperable; un dato mal
codificado rompe tanto la interoperabilidad como las reglas clínicas.

### III. Secrets Never Reach the Client

- El token del servidor FHIR DEBE vivir solo en variables de entorno del servidor
  (`FHIR_TOKEN`, `FHIR_BASE_URL`) y usarse únicamente desde el proxy serverless
  `api/fhir/[...path]`.
- NO DEBE existir ninguna variable con prefijo `VITE_` que contenga credenciales. El build de
  producción DEBE verificarse para confirmar que el token no aparece en el bundle.
- `.env*` (salvo `.env.example`) y `.claude/settings.local.json` NO DEBEN versionarse.
- El proxy DEBE reescribir las URLs absolutas del servidor en las respuestas, para que la URL
  base no quede expuesta.

**Razón:** el repositorio y el despliegue son públicos.

### IV. Clinical Rules as Pure, Tested Functions

- El semáforo de aptitud, la vigencia de exámenes, el IMC, Cockcroft-Gault y cualquier regla
  clínica DEBEN implementarse en `src/domain/` como funciones puras, sin I/O ni dependencias de
  UI o FHIR crudo.
- Cada regla DEBE tener tests table-driven (Vitest) que cubran los valores de corte y sus bordes
  (p. ej. Hb 18,5 vs 18,6 g/dl en hombres) y los casos de la sección 8 del brief.
- Cada resultado DEBE incluir razones trazables: regla aplicada, valor, fecha y recurso de
  origen.
- Los valores de corte DEBEN provenir de la Guía Técnica MINSAL citada en el brief; cualquier
  cambio DEBE referenciar su fuente.
- Los mappers y builders FHIR (`src/fhir/`) DEBEN tener tests unitarios.

**Razón:** las reglas clínicas son el núcleo de valor y el mayor riesgo; deben ser auditables
y verificables sin servidor.

### V. Decision Support, Not Diagnosis

- Toda vista que muestre el semáforo DEBE mostrar el aviso: *"Decision support. Fitness for
  work is signed by a physician."*
- El semáforo DEBE calcularse al mostrarse y NO DEBE almacenarse como si fuera una decisión.
  La decisión de aptitud la registra explícitamente el clínico (`DiagnosticReport`).
- La vigencia de exámenes DEBE calcularse a partir de las reglas, no guardarse.
- Ante datos faltantes, ambiguos o no evaluables, la regla DEBE devolver amarillo
  ("requires medical review"), nunca verde.
- La aclimatación (Lake Louise, SpO₂) DEBE mostrarse separada del semáforo de aptitud.

**Razón:** responsabilidad clínica y legal; la app asiste, el médico decide.

### VI. Privacy & Auditability

- Solo se DEBEN usar datos ficticios (Synthea o seed del proyecto). NO DEBEN cargarse datos de
  personas reales.
- Eliminar DEBE seguir dos niveles: archivar (reversible; `active = false` o
  `entered-in-error`) y eliminar definitivamente (solo pacientes; exige archivado previo, nombre
  completo escrito y motivo obligatorio).
- Toda acción de archivar, restaurar, anular o eliminar DEBE generar un `AuditEvent` sin datos
  clínicos ni nombre del paciente.
- Los recursos creados por la app o el seed DEBEN llevar el `meta.tag` del proyecto.
- El diseño DEBERÍA mantener separable el dato clínico del resultado apto/no apto, para la
  futura vista de RR.HH. (Ley 20.584).

**Razón:** salud ocupacional maneja datos sensibles; el diseño debe estar preparado aunque el
challenge use datos de ejemplo.

### VII. Performance-Resilient UX

- La UI DEBE asumir que una búsqueda puede tardar 40 s: las consultas independientes DEBEN
  lanzarse en paralelo, y cada sección DEBE tener su propio estado de carga, vacío y error con
  reintento.
- Ninguna consulta lenta DEBE bloquear la pantalla completa ni ocultar datos ya cargados.
- Los datos DEBEN cachearse con TanStack Query; después de una escritura DEBE actualizarse la
  caché con la respuesta del servidor en lugar de volver a buscar.
- Las consultas DEBEN acotarse por paciente, categoría y código. La lista de pacientes NO DEBE
  calcular el semáforo.

**Razón:** el servidor del challenge responde búsquedas en 10–40 s (medido el 2026-11-30).

### VIII. Simplicity & Speed

- Cada funcionalidad DEBE implementar lo mínimo que cumple su spec. NO DEBEN agregarse
  abstracciones, capas o configuraciones para necesidades futuras no especificadas.
- Una dependencia nueva fuera del stack DEBE justificarse en el plan de la spec.
- Ante dos opciones correctas, DEBE elegirse la más simple de implementar y explicar.

**Razón:** el objetivo es entregar lo antes posible con calidad suficiente.

## Restricciones técnicas y de seguridad

- **Stack:** React + TypeScript (strict) + Vite · Mantine · React Router · TanStack Query ·
  react-hook-form + zod · Recharts · Vitest · `@types/fhir`.
- **Servidor:** HAPI FHIR del Medblocks Challenge (R4 4.0.1), accedido solo vía proxy.
  SMART on FHIR está fuera de alcance.
- **Despliegue:** Vercel (producción y previews). **Repositorio:** GitHub público.
- **Idiomas:** la UI DEBE estar en inglés. La documentación, specs y planes DEBEN estar en
  español. El código (identificadores y comentarios) DEBE estar en inglés.
- **Formularios:** toda entrada DEBE validarse con zod en el cliente; `Patient.gender` en
  formularios DEBE limitarse a male / female; el RUT DEBE validar dígito verificador.
- **Accesibilidad:** los componentes DEBERÍAN cumplir WCAG 2.1 AA (etiquetas, foco, contraste).

## Flujo de desarrollo y quality gates

- **Spec Kit:** cada funcionalidad sigue `/speckit-specify` → `/speckit-clarify` (cuando haya
  ambigüedad) → `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` (recomendado) →
  `/speckit-implement`.
- **Ramas y PR:** una rama por spec (`NNN-nombre`), integrada a `main` mediante pull request.
  `main` DEBE permanecer desplegable.
- **CI (GitHub Actions):** `typecheck`, `lint` y `test` DEBEN pasar antes de integrar un PR.
- **Definición de terminado:** criterios de aceptación de la spec verificados, tests en verde,
  preview de Vercel revisado y documentación actualizada cuando cambie una decisión.
- **Diseño:** las pantallas DEBEN implementarse según lo definido en Claude Design y en
  `docs/INFORMATION-ARCHITECTURE.md`.

## Governance

- Esta constitución prevalece sobre cualquier otra práctica del proyecto. Los planes de cada
  spec DEBEN incluir un "Constitution Check" que verifique el cumplimiento de los principios.
- Cualquier desviación DEBE justificarse explícitamente en la sección de complejidad del plan
  de la spec, o la constitución DEBE enmendarse primero.
- **Enmiendas:** se proponen como cambio a este archivo con su razón y el Sync Impact Report, y
  requieren aprobación del responsable del proyecto.
- **Versionado (SemVer):** MAJOR = eliminar o redefinir un principio de forma incompatible;
  MINOR = agregar un principio o sección, o ampliar materialmente una guía; PATCH =
  aclaraciones y redacción.
- **Revisión:** cada PR DEBE revisarse contra los principios; `/speckit-analyze` DEBERÍA usarse
  antes de implementar para detectar inconsistencias entre spec, plan y tareas.

**Version**: 1.0.0 | **Ratified**: 2026-11-30 | **Last Amended**: 2026-11-30
