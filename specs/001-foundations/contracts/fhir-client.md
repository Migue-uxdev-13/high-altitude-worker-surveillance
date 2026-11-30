# Contract: FHIR client (`src/fhir/client.ts`)

API pública que usarán las specs 002 y siguientes. Tipos FHIR de `@types/fhir` (namespace
`fhir4`).

```ts
createFhirClient(options?: { baseUrl?: string; fetch?: typeof fetch }): FhirClient
// baseUrl por defecto: '/api/fhir'

interface FhirClient {
  read<T extends fhir4.Resource>(type: T['resourceType'], id: string,
    opts?: { signal?: AbortSignal }): Promise<{ resource: T; etag?: string }>

  search<T extends fhir4.Resource>(type: T['resourceType'],
    params?: Record<string, string | string[]>,
    opts?: { signal?: AbortSignal }): Promise<SearchPage<T>>

  nextPage<T extends fhir4.Resource>(page: SearchPage<T>,
    opts?: { signal?: AbortSignal }): Promise<SearchPage<T> | null>

  create<T extends fhir4.Resource>(resource: T,
    opts?: { ifNoneExist?: string; signal?: AbortSignal }):
    Promise<{ resource: T; etag?: string; created: boolean }>
    // created=false cuando If-None-Exist encontró uno existente (200)

  update<T extends fhir4.Resource>(resource: T & { id: string },
    opts?: { ifMatch?: string; signal?: AbortSignal }): Promise<{ resource: T; etag?: string }>

  transaction(bundle: fhir4.Bundle, opts?: { signal?: AbortSignal }): Promise<fhir4.Bundle>

  remove(type: string, id: string, opts?: { params?: Record<string, string>; signal?: AbortSignal }):
    Promise<void>
}

interface SearchPage<T> {
  resources: T[]            // entries con search.mode !== 'include'
  included: fhir4.Resource[]
  total?: number
  nextUrl?: string          // ya reescrita al proxy
}

class FhirError extends Error {
  kind: 'not-found' | 'conflict' | 'invalid' | 'timeout' | 'configuration' | 'unavailable' | 'unknown'
  status?: number
  outcome?: fhir4.OperationOutcome
}
```

## Reglas

- Todas las peticiones envían `Accept: application/fhir+json`; las que tienen cuerpo envían
  `Content-Type: application/fhir+json`.
- `update` con `ifMatch` envía `If-Match: {etag}` (formato `W/"n"`, tal como lo entregó `read`).
- `create` con `ifNoneExist` envía `If-None-Exist: {query}` (p. ej.
  `identifier=http://regcivil.cl/Validacion/RUN|15236327-K`).
- Una respuesta no 2xx lanza `FhirError` (mapeo en [research.md](../research.md) R5).
- Si `signal` aborta, se propaga el `AbortError` nativo (no se convierte en `FhirError`), para
  que TanStack Query cancele sin mostrar error.
