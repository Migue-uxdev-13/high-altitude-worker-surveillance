# Contract: FHIR proxy `/api/fhir/*`

Interfaz HTTP que expone la app (Vercel en producción y preview; plugin de Vite en local).

## Petición

```
{METHOD} /api/fhir/{fhirPath}?{query}
```

- `METHOD` ∈ `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.
- `fhirPath`: ruta FHIR relativa al servidor (`Patient`, `Patient/{id}`, `Observation`,
  `Patient/{id}/$everything`, `$expunge`). Vacío (`/api/fhir`) = raíz, usado por los
  transaction/batch Bundles (`POST`).
- Cabeceras reenviadas: `Accept`, `Cache-Control`, `Content-Type`, `If-Match`, `If-None-Exist`,
  `If-None-Match`, `Prefer` (`Cache-Control` agregado en la spec 002, research R5b). El cliente NO DEBE enviar `Authorization` (se ignora).

## Respuesta exitosa

- Status y cuerpo del servidor FHIR.
- Toda ocurrencia de la URL base real en el cuerpo JSON y en `Location`/`Content-Location` se
  reemplaza por `/api/fhir`. Ejemplo: `link[relation=next].url` →
  `/api/fhir?_getpages=…&_getpagesoffset=20…`.
- Toda ocurrencia restante del origen del host del servidor (`http(s)://{host}`) se elimina,
  dejando la ruta relativa (p. ej. `implementation.url` del CapabilityStatement → `/fhir`).
- Cabeceras devueltas: `Content-Type`, `ETag`, `Last-Modified`, `Location`, `Content-Location`.

## Errores propios del proxy

Siempre con `Content-Type: application/fhir+json` y cuerpo `OperationOutcome`:

| Situación | Status | `issue[0].code` | `issue[0].diagnostics` |
|---|---|---|---|
| Método no permitido | 405 | `not-supported` | `Method X not allowed` |
| Ruta inválida (`://`, `..`, absoluta) | 400 | `invalid` | `Invalid FHIR path` |
| Falta `FHIR_BASE_URL` o `FHIR_TOKEN` | 502 | `security` | `FHIR proxy is not configured` |
| El servidor responde 401/403 | 502 | `security` | `FHIR server rejected the proxy credentials` |
| Se superó `FHIR_TIMEOUT_MS` | 504 | `timeout` | `FHIR server did not respond in time` |
| Error de red hacia el servidor | 503 | `transient` | `FHIR server unavailable` |

Ningún mensaje de error DEBE incluir el token ni la URL base.

## Garantías de seguridad

- El destino es siempre `FHIR_BASE_URL`; la ruta no puede cambiar el host.
- `Authorization` solo se agrega del lado del servidor.
- Sin CORS propio: la SPA y el proxy comparten origen.
