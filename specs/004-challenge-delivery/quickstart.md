# Quickstart: validar la entrega (004)

Detalle de los entregables en [contracts/deliverables.md](./contracts/deliverables.md) y de los
registros en [data-model.md](./data-model.md).

## 1. Controles automáticos

```bash
npm run typecheck && npm run lint && npm test && npm run build
node scripts/check-secrets.mjs                         # bundle
node scripts/check-secrets.mjs README.md docs/screenshots
```

En local, con los valores reales cargados (sin imprimirlos):
`node --env-file=.env.local scripts/check-secrets.mjs README.md docs/screenshots` → `OK`.

## 2. About (US3 · FR-017 a FR-020)

`npm run dev` → <http://localhost:5173/about>: seis bloques con los textos del diseño, *What this
version does* con el historial, pie `Version 0.1.0 · FHIR R4 (4.0.1) · HAPI FHIR server via the app
proxy`, sin URL del servidor.

## 3. README (US2 · SC-003)

En una carpeta nueva: `git clone`, seguir solo el README con credenciales propias → la lista de
pacientes aparece en <http://localhost:5173>. Cronometrar (< 15 min).

## 4. Verificación en producción (US1 · SC-001, SC-002, SC-006)

Completar `checklists/verification.md` en <https://high-altitude-worker-surveillance.vercel.app>:
requisitos W1/W2, los 10 pacientes y los 5 estados transversales (research R6).

## 5. Entrega (US4 · SC-005)

Tras el merge: etiqueta `v0.1.0-challenge` publicada; About en producción muestra `Version 0.1.0`.
