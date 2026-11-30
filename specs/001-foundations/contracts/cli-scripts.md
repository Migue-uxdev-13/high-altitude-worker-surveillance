# Contract: scripts de línea de comandos

Todos se ejecutan con `npm run <script>` desde la raíz y leen `.env.local` cuando necesitan el
servidor.

## `npm run validate-codes`

- **Entrada:** `src/fhir/codes.ts` (código principal y equivalentes de cada concepto).
- **Salida (stdout):** tabla Markdown `| key | system | code | status | official display | detail |`
  y un resumen final `valid: N · invalid: N · unverifiable: N`.
- **Código de salida:** `0` si no hay inválidos; `1` si hay al menos uno.
- **Opciones:** `--json` (salida en JSON), `--only <group>` (`vital-sign`, `laboratory`,
  `condition`, `medication`).
- **Red:** solo `https://tx.fhir.org/r4`; no usa el servidor del challenge ni el token.

## `node scripts/check-secrets.mjs [dir=dist]`

- Recorre los archivos del directorio y busca: el valor de `FHIR_TOKEN` (si está definido), el
  de `FHIR_BASE_URL` (si está definido) y el patrón `fhir.medblocks.com`.
- **Código de salida:** `1` con la lista de archivos que coinciden (sin imprimir el secreto);
  `0` si no hay coincidencias.

## `npm run spike:delete`

- Crea los recursos de prueba con el tag `spike-001`, ejecuta los experimentos (a)–(e), imprime
  un registro Markdown por pregunta y **siempre** limpia por tag al terminar, aunque falle.
- **Código de salida:** `0` si completó, aunque algún experimento resulte "no soportado" (es un
  resultado válido); `1` si no pudo limpiar (lista los ids restantes).

## `npm run spike:latency [-- --runs 3]`

- Ejecuta las 5 consultas definidas en [research.md](../research.md) R9, `runs` veces cada una,
  e imprime una tabla `| query | runs | median s | max s | status |`.
- Opción `--via-proxy <url>`: repite `Patient/{id}` contra el proxy (por ejemplo
  `http://localhost:5173/api/fhir`, con `npm run dev` activo) y agrega la fila
  `| proxy overhead | runs | median Δ s | max Δ s |`, para verificar el objetivo de plan.md
  (< 100 ms).
- Solo lectura; no crea datos.
