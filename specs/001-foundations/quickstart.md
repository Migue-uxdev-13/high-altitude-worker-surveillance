# Quickstart: validar 001-foundations

Guía para comprobar de punta a punta que la funcionalidad cumple la spec. Los detalles están en
[contracts/](./contracts/) y [data-model.md](./data-model.md).

## Prerrequisitos

- Node.js 24 y npm.
- `.env.local` en la raíz con `FHIR_BASE_URL` y `FHIR_TOKEN` (ver `.env.example`).
- Para despliegue: repositorio importado en Vercel, con las mismas variables en *Production* y
  *Preview* (lo hace el responsable del proyecto con su cuenta).

## 1. Local (User Story 1 · SC-001, SC-006)

```bash
npm ci
npm run dev            # abre http://localhost:5173
```

**Esperado:** la página de verificación muestra `Patients on server: N` (N ≥ 10) y el tiempo de
la consulta. Con `FHIR_TOKEN` vacío se muestra un error de tipo *configuration* con botón
*Retry*.

Comprobaciones manuales en DevTools → Network:
- Las peticiones van a `/api/fhir/...`; ninguna lleva `Authorization`.
- En `GET /api/fhir/Patient?_count=2`, `link.next` empieza con `/api/fhir`.

## 2. Controles de calidad (User Story 2 · SC-007)

```bash
npm run typecheck
npm run lint
npm test               # incluye proxy, cliente, errores y catálogo
npm run build
node scripts/check-secrets.mjs   # con .env.local cargado → debe terminar en 0
```

## 3. CI y despliegue (User Story 2 · SC-003)

1. Abrir un PR desde `001-foundations`.
2. **Esperado:** el check de GitHub Actions pasa y Vercel publica un enlace de preview en el PR
   en menos de 10 minutos; el preview muestra el total de pacientes.
3. Prueba negativa: subir un commit con un error de tipos → el check falla. Revertirlo.
4. Al integrar en `main`, la URL de producción muestra el total de pacientes.

## 4. Validación de códigos (User Story 3 · SC-004)

```bash
npm run validate-codes
```

**Esperado:** tabla con todos los códigos del catálogo y `invalid: 0` para los de signos vitales
y laboratorio. Prueba negativa: agregar temporalmente un LOINC `9999-9` → aparece `invalid` y
el comando termina en `1`.

## 5. Spikes (User Story 4 · SC-005)

```bash
npm run spike:delete
npm run spike:latency
```

**Esperado:** registros de las preguntas (a)–(e) y la tabla de tiempos; se copian con su
conclusión a `docs/spikes/001-delete-and-latency.md`. Verificar limpieza:
`GET /api/fhir/Patient?_tag=https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance|spike-001`
→ `total: 0`.

Con el máximo medido, confirmar o ajustar `maxDuration` en `vercel.json` y `FHIR_TIMEOUT_MS`.
