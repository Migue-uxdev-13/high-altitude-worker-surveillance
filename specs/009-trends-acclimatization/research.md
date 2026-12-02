# Research: Tendencias y pestaña Acclimatization (spec 009)

> Spike `npm run spike:trends` (`scripts/spikes/trends-spike.mts`), 2026-12-02, contra el servidor
> del challenge, solo lectura. Pacientes: Rodrigo y Valentina (seed 008) y el paciente activo con
> más lecturas de PA entre los 30 primeros (Synthea, 14).

## R1. Librería de gráficos (FR-001 a FR-004, constitución VIII)

**Decisión:** **Recharts 3** (`recharts@^3.11`), usado directamente. Es la librería que nombra la
constitución en el stack ("Restricciones técnicas"), así que no es una dependencia fuera del stack;
se agrega ahora porque es la primera spec con gráficos. Declara React 19 en sus `peerDependencies`.

Cómo cubre el diseño (DS76):

| Necesidad | Recharts |
|---|---|
| Línea con puntos, sin leyenda ni animación | `LineChart` + `Line` con `isAnimationActive={false}`, sin `Legend` |
| Cortes punteados con etiqueta al final | `ReferenceLine` con `strokeDasharray` y `label={{ position: 'right' }}` |
| Punto fuera de rango con rombo | `dot` con forma propia (`Symbols type="diamond"` o SVG) según la marca del punto |
| Nombre de cada serie al final (PA) | `LabelList` en el último punto |
| Tooltip con teclado | `accessibilityLayer` (activo por defecto en la v3) + `Tooltip` con contenido propio |

El componente del gráfico se carga con `React.lazy` al abrir la primera fila: con *Trends* cerrada
no se descarga Recharts (constitución VII).

**Alternativas descartadas:** `@mantine/charts` (envuelve Recharts con su propia API y estilos;
otra dependencia y menos control de las etiquetas de los cortes); SVG propio (habría que construir
escalas, ejes, foco y tooltip accesibles: más código que mantener que usar la librería del stack).

## R2. Filas de resumen sin pedir series (FR-001, SC-004)

**Decisión:** cada fila se arma con:

| Dato | Fuente |
|---|---|
| Último valor y fecha | Cachés que la pestaña ya leyó: Hb de `['chart', pid, 'latest', 'hemoglobin']` (semáforo, spec 008); PA, IMC y SpO₂ de `chartKeys.vitalsLatest` |
| Cantidad de mediciones | Nueva, una por tema: `Observation?patient&code&status&_summary=count` |
| Marca de corte | Función pura sobre el último valor (R4) |

**Spike:** las cuatro cuentas en paralelo tardan 0,12–0,35 s. Ninguna trae recursos.

## R3. Serie de un tema (FR-005, SC-004)

**Decisión:** al abrir la fila, `searchByOffset` con `max: 20` y `sort: -date` (PLAN D23), el mismo
filtro de la cuenta (`observationFilter`: estados `final,amended,corrected`, así que las anuladas
quedan fuera). La cuenta que devuelve se usa para "Last 20 measurements" (`total > 20`).

**Spike:** 14 lecturas de PA en 0,60 s; Hb 3 en 0,25 s; con 20 posiciones en paralelo se espera
< 1 s. Holgado frente a los 10 s de SC-004.

**Prueba de "Last 20":** ninguno de los 30 pacientes de la muestra pasa de 20 PA; el corte se cubre
con tests de la función pura y, en el navegador, con cualquier paciente que tenga más de 20 si
existe (quickstart).

## R4. Cortes, marcas y conversión (FR-002, FR-003, FR-005)

**Decisión:** los cortes salen de las mismas constantes del motor (spec 007), que pasan a
exportarse desde `src/domain/fitness/thresholds.ts` para no duplicar números:

| Tema | Cortes | Marca de un punto |
|---|---|---|
| Hb hombre | 18,5 (policitemia) · 12 (anemia) | "Above 18.5" (> 18,5) · "Below 12" (< 12) |
| Hb mujer | 17,5 · 11 | "Above 17.5" · "Below 11" |
| Hb sexo no evaluable | ninguno, nota "Cut-offs depend on sex" | ninguna |
| PA | 139 sistólica · 89 diastólica | "Above 139/89" si alguna supera |
| IMC | 30 · 35 | "Above 35" (> 35) · "Above 30" (> 30 y ≤ 35) |
| SpO₂ | ninguno | ninguna |

Los valores se leen con `measuredFrom` (spec 007): Hb en g/L se convierte a g/dL; un valor sin
unidad reconocible se omite de la serie (y se cuenta, con la nota de la tabla). La fuente es
*Recorded in this app* si el recurso lleva la etiqueta del proyecto y *Sample data* si no (textos
de la spec 008, aclaración de la evaluación de diseño). El tooltip agrega el tipo de evaluación
cuando la observación apunta a una evaluación de la app (cache `evaluationKeys.list`).

## R5. Controles de aclimatación: lecturas (FR-007, FR-008)

**Decisión:** los controles son las evaluaciones de la app de tipo `acclimatization-arrival`,
`-24h` y `-48h` (`evaluationsQuery`, ya en caché por el semáforo). Los valores de cada control se
leen **por encuentro**, tres búsquedas de un resultado en paralelo:
`Observation?encounter=Encounter/{id}&code={SpO₂ | PA | Lake Louise}&status=…&_count=1`.

Se leen solo los controles de las subidas **abiertas** (al cargar, la más reciente); una subida
anterior pide los suyos al abrirla. Las subidas cerradas muestran faena, altitud, fecha y cantidad
de controles, que salen de la lista de evaluaciones y del historial de asignaciones, sin lecturas
nuevas.

Los valores de un control salen **solo** de su encuentro: no se completan con mediciones de otras
fechas. Verificado en Valentina: cada control (22, 23 y 24 nov 2026) tiene 4 observaciones con la
misma fecha y hora que su evaluación.

**Spike:** Valentina, 3 controles → 9 lecturas por encuentro en 0,39 s, todas con datos. La lista
de evaluaciones: 0,12 s.

**Alternativas descartadas:** el detalle por grupo de la spec 005 (`evaluationGroupQuery`) trae
todos los signos del encuentro (~1 s por recurso); una búsqueda encadenada por tipo de encuentro
(sin medir y menos predecible en HAPI).

## R6. Agrupación por subida (FR-010)

**Decisión:** función pura `groupAscents(controls)`:

1. Ordena los controles por fecha ascendente.
2. Una llegada abre una subida nueva.
3. Un 24 h o 48 h se suma a la subida en curso si esta aún no tiene un control de ese tipo **y** han
   pasado como máximo 7 días desde el primer control de la subida (decisión del responsable,
   2026-12-02); si no, abre una subida nueva **sin llegada** ("No arrival control"). Así ningún
   control se pierde ni se sobrescribe, y un control nunca se junta con una llegada de otra
   atención (por ejemplo, de un año antes). Tests en el borde: 7 días → misma subida; 7 días y 1
   minuto → subida nueva.
4. Devuelve las subidas de la más reciente a la más antigua; dentro de cada una, columnas en orden
   llegada → 24 h → 48 h (también en mobile).

**Faena de la subida:** la asignación del historial (`useAssignmentHistory`, spec 006) cuyo periodo
contiene la fecha del primer control; la altitud es la copia guardada en la asignación. Sin
asignación que calce: "Worksite not recorded".

## R7. Regla de descenso e indicador (FR-009, FR-010, FR-014)

**Decisión:** funciones puras en `src/domain/acclimatization.ts`:

- `descendAlert(lls)`: alerta si algún síntoma registrado vale 3 o el total (solo si los cuatro
  síntomas están registrados) es mayor que 6. Motivos en orden: "3 points in <síntoma>" por cada
  síntoma en 3 y "Total <n> above 6". Bordes con tests: total 6 → no, 7 → sí; síntoma 2 → no, 3 → sí.
- `ascentAlert(ascent)`: la alerta va en el control **más reciente** de la subida que cumple la
  regla; los demás solo conservan las marcas de sus valores.
- `tabIndicator(ascents)`: verdadero si el último control de la subida más reciente cumple la
  regla.

**Lake Louise incompleto:** el asistente solo guarda el Lake Louise con los cuatro síntomas (D25),
así que en datos de la app no ocurre; el mapper igual tolera componentes faltantes (datos
externos): total "Incomplete" y alerta solo por síntomas en 3.

**Indicador en la pestaña:** `ChartTabs` usa la lista de evaluaciones (caché) y la lectura del
último control de la subida más reciente (las 3 búsquedas de R5, misma caché que la pestaña). Solo
para inscritos, como el punto del semáforo (spec 008 R2).

## R8. *New acclimatization control* (FR-011)

**Decisión:** el botón navega a `/patients/:id/evaluations/new/type?type=<tipo>`; el asistente usa
el parámetro como valor inicial del tipo si es un tipo válido (se ignora si no). Tipo sugerido,
función pura `suggestedControlType(ascents)`: si la subida más reciente tiene llegada sin 24 h →
`acclimatization-24h`; tiene 24 h sin 48 h → `acclimatization-48h`; si no hay subidas o la más
reciente ya está completa → `acclimatization-arrival`. El botón solo aparece en la subida más
reciente (y en el estado vacío), nunca en las anteriores ni para archivados.

## R9. Textos

**Decisión:** mandan los textos de la app sobre los de Claude Design (decisión del responsable,
2026-12-02):

| Caso | Texto |
|---|---|
| Fuente | *Recorded in this app* · *Sample data* |
| Cargando una serie | "Loading this series only." y, pasados 10 s, "Still loading. This can take up to 40 s." |
| Error de una serie | "Could not load this trend." + *Retry* + "The other topics are not affected." |
| Error de la aclimatación | "Could not load the acclimatization controls." + *Retry* |
| Nota de *Trends* | "Open a topic to load its chart. Trends do not change the fitness light." |
| Nota de aclimatación | "Acclimatization does not change the fitness light." |

El resto sigue DS75–DS80.
