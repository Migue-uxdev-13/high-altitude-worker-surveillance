# Data Model: 001-foundations

Esta funcionalidad no persiste datos propios. Estas son las estructuras que intercambian el
proxy, el cliente, el catálogo y los scripts.

## ProxyRequest (entrada del núcleo del proxy)

| Campo | Tipo | Reglas |
|---|---|---|
| method | `GET \| POST \| PUT \| PATCH \| DELETE` | Otro método → `405` con `OperationOutcome` |
| path | string | Ruta FHIR relativa (`Patient`, `Patient/123`, `Patient/123/$everything`, vacío = raíz para transaction). NO DEBE contener `://`, empezar con `/` ni incluir `..`; si no cumple → `400` |
| search | string | Query string original, reenviada sin cambios **salvo el parámetro interno `path`**, que agrega el rewrite de Vercel (`/api/fhir/:path*` → `/api/fhir?path=…`) y se elimina **siempre** antes de reenviar. En Vercel la función recibe la ruta original más ese parámetro (`/api/fhir/Patient?path=Patient&…`); en local (plugin de Vite) el parámetro no existe |
| headers | permitidas | Entrada: `Accept`, `Cache-Control` (desde la spec 002), `Content-Type`, `If-Match`, `If-None-Exist`, `If-None-Match`, `Prefer`. El resto se descarta |
| body | bytes \| null | Solo en `POST`, `PUT` y `PATCH` |

**Destino:** siempre `${FHIR_BASE_URL}/${path}${search}` con `Authorization: Bearer ${FHIR_TOKEN}`.

## ProxyResponse

| Campo | Reglas |
|---|---|
| status | El del servidor, salvo los errores propios del proxy (ver contrato) |
| headers | Salida: `Content-Type`, `ETag`, `Last-Modified`, `Location`, `Content-Location` (estas dos reescritas) |
| body | JSON con `FHIR_BASE_URL` (variantes `https://` y `http://`, con y sin barra final) reemplazada por `/api/fhir`; después, toda ocurrencia restante del origen del host (`http(s)://{host}`, por ejemplo en `implementation.url` del CapabilityStatement) se elimina, dejando la ruta relativa. El id del tenant (último segmento de la ruta base, de 12 caracteres o más), que HAPI repite en los mensajes de `OperationOutcome`, se reemplaza por `[tenant]`. Sin cuerpo → se reenvía vacío |

## ProxyEnv

| Variable | Obligatoria | Uso |
|---|---|---|
| `FHIR_BASE_URL` | sí | URL base del servidor del challenge, sin barra final |
| `FHIR_TOKEN` | sí | Bearer token; si falta → `502` `code=security` |
| `FHIR_TIMEOUT_MS` | no (por defecto 55000) | Límite interno antes de `maxDuration` |

## FhirError (cliente)

| Campo | Tipo |
|---|---|
| kind | `not-found \| conflict \| invalid \| timeout \| configuration \| unavailable \| unknown` |
| status | number \| undefined (sin respuesta = error de red) |
| message | string legible (desde `OperationOutcome` o un texto por defecto según `kind`) |
| outcome | `OperationOutcome` \| undefined |

## CodeConcept (catálogo `src/fhir/codes.ts`)

| Campo | Tipo | Reglas |
|---|---|---|
| key | string | Único (p. ej. `spo2`, `creatinine`) |
| group | `vital-sign \| laboratory \| condition \| medication` | |
| system | URL | Una de: `http://loinc.org`, `http://snomed.info/sct`, `http://www.nlm.nih.gov/research/umls/rxnorm`, `http://www.whocc.no/atc` |
| code | string | Código principal (el que usan los formularios) |
| display | string | Nombre de referencia |
| equivalents | `{ system, code }[]` | Códigos aceptados al leer (incluye el principal) |
| unit | UCUM string \| undefined | Para signos vitales y laboratorio |

**Catálogo inicial (mínimo FR-020):** signos vitales (85354-9, 8480-6, 8462-4, 8867-4, 8310-5,
9279-1, 2708-6 + 59408-5, 8302-2, 29463-7, 39156-5); laboratorio (718-7, 4544-3, 2345-7 +
2339-0, 2160-0 + 38483-4, 4548-4, 2093-3, 2085-9, 13457-7 + 18262-6, 2571-8); condiciones
SNOMED conocidas del informe de decisiones (HTA 38341003 y otras), marcadas como "pendiente de
validación" hasta correr el script; medicamentos presentes en los datos Synthea, con RxNorm
(principal) + ATC (equivalente): lisinopril 314076 / C09AA03, amlodipino 308136 / C08CA01,
metoprolol succinato 866412 / C07AB02, simvastatina 312961 / C10AA01, hidroclorotiazida
310798 / C03AA03. Así la validación cubre los 4 sistemas desde esta spec.

## ValidationResult

| Campo | Tipo |
|---|---|
| concept | key + system + code |
| status | `valid \| invalid \| unverifiable` |
| officialDisplay | string \| undefined |
| detail | string (diferencia de display, error HTTP, etc.) |

## SpikeRecord (documento de experimentos)

| Campo | Contenido |
|---|---|
| question | (a)–(e) eliminación, o la consulta medida |
| request | Método + ruta (sin token ni URL base) |
| observed | Status + resumen de la respuesta, o tiempos (mediana/máximo) |
| conclusion | Decisión para la spec 002/003 |
