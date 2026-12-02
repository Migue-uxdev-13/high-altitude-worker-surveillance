# Contrato: interacciones FHIR (spec 009)

Solo lecturas, por el proxy `/api/fhir`. Sin escrituras ni códigos nuevos.

## Reutilizadas (caché de la ficha y del semáforo)

| Dato | Query key | Origen |
|---|---|---|
| Último Hb | `['chart', pid, 'latest', 'hemoglobin']` | spec 008 (`useFitness`) |
| Últimos PA, IMC, SpO₂ | `chartKeys.vitalsLatest(pid)` | spec 003 |
| Evaluaciones de la app | `evaluationKeys.list(pid)` | spec 005 (`evaluationListFilter`) |
| Historial de asignaciones | `occupationalKeys.history(pid)` | spec 006 |
| Asignación vigente | `occupationalKeys.current(pid)` | spec 006 |

## Nuevas

### Cuenta de un tema (fila de resumen)

```http
GET Observation?patient={pid}&code={codeParam(topic)}&status=final,amended,corrected&_summary=count
```

Key `['trends', pid, topic, 'count']`. Spike: 0,12–0,35 s, las cuatro en paralelo.

### Serie de un tema (al abrir la fila)

`searchByOffset(Observation, observationFilter(pid, topic), { sort: '-date', max: 20 })`:

```http
GET Observation?patient={pid}&code=…&status=…&_summary=count
GET Observation?patient={pid}&code=…&status=…&_sort=-date&_count=1&_offset={0..19}   (en paralelo)
```

Key `['trends', pid, topic, 'series']`, `enabled` solo con la fila abierta. Spike: 14 PA en 0,60 s.

### Valores de un control de aclimatación (al abrir su subida)

Tres búsquedas de un resultado en paralelo por control:

```http
GET Observation?encounter=Encounter/{encId}&code={codeParam('spo2')}&status=…&_count=1
GET Observation?encounter=Encounter/{encId}&code={codeParam('blood-pressure')}&status=…&_count=1
GET Observation?encounter=Encounter/{encId}&code={ALTITUDE_SCORES_SYSTEM}|lake-louise-total&status=…&_count=1
```

Key `['acclimatization', pid, 'control', encId]`. El indicador de la pestaña usa la misma key para
el último control de la subida más reciente. Spike: 9 lecturas (3 controles) en 0,39 s.

## Invalidación

Al guardar una evaluación (spec 005) ya se actualiza `evaluationKeys.list`; se agrega la
invalidación de `['trends', pid]` y `['acclimatization', pid]`. Al anular un registro
(`useMarkEnteredInError`), las mismas.
