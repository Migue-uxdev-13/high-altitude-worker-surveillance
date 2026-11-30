# Sistema de diseño: High-Altitude Worker Surveillance

> **Estado:** v1, generado con Claude Design el 2026-11-30 e incorporado al repositorio para revisión.
> **Fuente visual (previews en vivo):** artifact de Claude Design
> <https://claude.ai/artifact/WUGEGCjGgCdeah6sZzdQ2T>. El repositorio es la fuente de verdad:
> si el artifact cambia, se actualizan estos archivos en el mismo commit.
> **Relación con otros documentos:** `docs/PLAN.md` define *qué* muestra cada pantalla; este
> documento define *cómo* se ve. Construido a partir de la constitución y de
> `docs/INFORMATION-ARCHITECTURE.md`.

## Archivos

| Archivo | Contenido | Idioma |
| --- | --- | --- |
| `docs/DESIGN-SYSTEM.md` | Este documento: principios y decisiones DS1–DS20 (DS21+ en `docs/design/screens/README.md`) | Español |
| `docs/design/brand-book.md` | Brand book completo (contenido, color, tipografía, layout, estados, íconos) | Inglés (original) |
| `docs/design/tokens.json` | Tokens: escalas de color, colores semánticos claro/oscuro, espaciado, radios, tipografía, sombras, breakpoints | — |
| `docs/design/theme.ts` | Tema de Mantine listo para copiar a `src/theme.ts` (`createTheme` + `cssVariablesResolver`) | — |
| `docs/design/mantine.md` | Cómo conectar el tema, `global.css` y la tabla token → Mantine | Inglés (original) |
| `docs/design/components/*.md` | Guía de cada uno de los 12 componentes, con las piezas de Mantine a usar | Inglés (original) |
| `docs/design/screens/` | Pantallas del Hito A (prototipos de Claude Design) y decisiones DS21–DS37 | Español (README) + fuentes |

Los archivos de `docs/design/` se conservan tal como los entregó Claude Design (salvo un título
agregado). Están en inglés porque contienen los textos exactos de la UI, que la constitución
exige en inglés. Las decisiones normativas están en este documento, en español.

## Principios

1. **Apoyar, nunca decidir.** El semáforo calculado (`FitnessLight`) y la decisión firmada por el
   médico (`FitnessDecision`) son cosas distintas y se ven distintas. Toda vista que muestra el
   semáforo muestra también: *"Decision support. Fitness for work is signed by a physician."*
2. **Mostrar la fuente.** Todo valor marcado muestra valor, unidad, fecha y el recurso de origen.
   Nunca un color sin su razón al lado.
3. **Ante la duda, amarillo.** Datos faltantes, vencidos o ambiguos = *Requires medical review*.
   Nunca verde por falta de datos.
4. **Servidor lento, pantalla tranquila.** Las búsquedas FHIR tardan 10–40 s (D12). Cada sección
   carga, queda vacía y falla por su cuenta (`SectionCard`). Nunca se bloquea la página completa
   ni se oculta lo que ya cargó.
5. **Densidad con aire.** Tablas y tarjetas compactas (`body-sm`, `spacing-sm`), con títulos claros
   y `spacing-md` entre grupos.

## Decisiones

| # | Tema | Decisión | Razón |
| --- | --- | --- | --- |
| DS1 | Base técnica | Componentes construidos con **Mantine**; tokens expuestos como `theme` + variables CSS `--haws-*` vía `cssVariablesResolver`. Nunca un hex en el código | D4; ambos temas funcionan sin duplicar estilos |
| DS2 | Color primario | **Petrol** (`#046fa0` claro / `#025a83` oscuro), solo para la acción principal, la pestaña activa y la selección. Nunca significa un estado clínico | Separar marca de semántica clínica |
| DS3 | Estados clínicos | Solo tres familias: `fit-*` (verde teal), `review-*` (ámbar), `unfit-*` (rojo). Solo para semáforo, vigencia, valores anormales y alertas | Un color clínico siempre significa lo mismo |
| DS4 | Daltonismo | El verde tira a **teal** para distinguirse del rojo. Todo estado lleva **ícono + palabra**; el color nunca es la única señal | Accesibilidad (rojo–verde) |
| DS5 | Contraste | Todo texto ≥ 4,5:1; bordes, íconos y foco ≥ 3:1, en ambos temas (verificado automáticamente) | WCAG AA |
| DS6 | Temas | Claro por defecto; **oscuro** para turnos de noche y salas con poca luz | Contexto de uso en faena |
| DS7 | Tipografía | **IBM Plex Sans** para todo, **IBM Plex Mono** para RUT, ids FHIR y códigos, vía `@fontsource` (400/500/600; mono 400). Texto base 14 px | Legible, neutra y con cifras tabulares |
| DS8 | Cifras | Valores clínicos con `tabular-nums`; `metric` 26 px/600 en tiles. Unidad en `body-sm` `text-muted` | Alinear dígitos para comparar |
| DS9 | Semáforo vs decisión | `FitnessLight` = panel teñido con razones y disclaimer. `FitnessDecision` = tarjeta sobria con borde, sin fondo teñido, con quién firmó y cuándo. Si discrepan se muestran ambos, sin recolorear | Principio 1; la decisión es el registro autoritativo |
| DS10 | Etiquetas fijas | Semáforo: *No contraindications found* / *Requires medical review* / *Contraindication found* (nunca "Fit/Unfit"). Decisión: *Fit* / *Fit with restrictions* / *Temporarily unfit* / *Permanently unfit* | "Fit/Unfit" pertenece solo al médico |
| DS11 | Aclimatación | La alerta *Descend or treat* (Lake Louise, SpO₂) vive en la pestaña Acclimatization y **nunca** alimenta el semáforo | D13 |
| DS12 | Fechas y números | Fechas `14 Oct 2026` y `14 Oct 2026, 09:40` (24 h); edad junto a la fecha de nacimiento `3 Mar 1988 (38 y)`. Espacio entre valor y unidad (`19.2 g/dL`), miles con coma, decimales con punto, unidades UCUM, altitud en metros. RUT `12.345.678-5` en mono | El mes nunca es ambiguo |
| DS13 | Redacción | Sentence case en todo. Botones con verbo + objeto ("New patient", "Retry"), nunca "OK"/"Submit". Sin emoji ni signos de exclamación. Errores: qué pasó y qué hacer, con el texto del `OperationOutcome` en segunda línea | Tono de nota clínica |
| DS14 | Layout | Header de 56 px sin sidebar (Patients · Worksites · About). Contenido máx. 1320 px. Ficha: `PatientHeader` a todo el ancho, `Tabs` debajo, grilla de 12 columnas (2 columnas desde `bp-sm`, 1 abajo) | Densidad en escritorio |
| DS15 | Móvil (375 px) | Una columna; la tabla oculta sexo y fecha de nacimiento (pasan a la línea secundaria); acciones del header en un menú; tablas con scroll horizontal dentro de su tarjeta; nunca scroll horizontal de página. Targets ≥ 36 px escritorio, ≥ 44 px tablet | Uso en tablet y teléfono |
| DS16 | Bordes y sombras | Radio por defecto 4 px (`sm`); tarjetas separadas por borde de 1 px, no por sombra. Sombras solo para lo que flota (menús, modales, toasts). Sin borde izquierdo grueso de color | Aspecto preciso y sobrio |
| DS17 | Estados | Foco: contorno 2 px `focus-ring` con offset 2 px, nunca se quita. Deshabilitado: 50 % + tooltip que explica por qué. Carga: skeleton con la forma del contenido; a los 5 s, "Still loading — FHIR searches can take up to 40 s." | Principio 4 |
| DS18 | Movimiento | 150 ms ease-out solo en menús, modales y acordeones; respeta `prefers-reduced-motion`. El semáforo no se anima | El semáforo debe verse quieto y confiable |
| DS19 | Íconos | **Tabler Icons** (`@tabler/icons-react`), outline, `stroke={1.75}`, 16 px en línea y 20 px en alertas. Significados fijos: `IconCircleCheck` válido, `IconAlertTriangle` revisión, `IconOctagon`/`IconCircleX` contraindicación, `IconMountain` altitud | Un ícono = un significado |
| DS20 | Marca | Sin logo por ahora: el nombre en texto plano. Sin fotos, ilustraciones ni hero | No había logo de partida |

## Componentes especificados

Guía completa en `docs/design/components/<Nombre>.md`.

| Grupo | Componente | Uso |
| --- | --- | --- |
| Acciones | `Button` | Máx. un `filled` por vista; `danger` solo para confirmar dentro de un diálogo destructivo |
| Formularios | `TextInput` | Label arriba, validación en blur y submit; variante RUT en mono con dígito verificador |
| Estado | `Badge` | Estado en 1–4 palabras, siempre con ícono en los tonos clínicos |
| Estado | `Alert` | Mensaje de sección o página (`info`, `review`, `unfit`, `neutral`); nunca para éxito |
| Clínico | `FitnessLight` | Resultado del motor de reglas con razones y fuente; se calcula en pantalla, no se guarda |
| Clínico | `FitnessDecision` | Decisión firmada (`DiagnosticReport.conclusionCode`, D17) |
| Clínico | `VitalTile` | Último valor de un signo vital; 8 tiles con SpO₂ y PA primero |
| Layout | `SectionCard` | Bloque que carga, queda vacío y falla por su cuenta (una query de TanStack por tarjeta) |
| Layout | `PatientHeader` | Identidad del paciente, badges y acciones; aparece antes que las secciones lentas |
| Layout | `Tabs` | Overview · Surveillance · Acclimatization · Evaluations, con la ruta como valor |
| Datos | `DataTable` | Listas de registros; la lista de pacientes no calcula el semáforo (D12) |
| Overlays | `Modal` | Tareas cortas; eliminación definitiva en dos pasos (D21) |

## Pendiente de diseño

- Wizard de evaluación (Mantine `Stepper`).
- Gráficos de tendencia (Recharts; los tokens `chart-*` ya existen, falta el componente).
- Línea de tiempo de aclimatación.
- Lista de faenas (worksites).

## Cómo se usa en la implementación

1. En la fase 0 se copia `docs/design/theme.ts` a `src/theme.ts` y se conecta con
   `MantineProvider` según `docs/design/mantine.md` (incluye `global.css` para el foco y las cifras).
2. Cada spec con pantallas DEBE citar las decisiones DS que aplica y seguir la guía del componente
   correspondiente.
3. Un cambio de diseño se hace aquí primero (y en el artifact si se quiere ver el preview), y luego
   en el código.
