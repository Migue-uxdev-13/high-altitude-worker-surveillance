# Quickstart: validar 002-patient-management

Contratos: [ui-routes.md](./contracts/ui-routes.md), [fhir-interactions.md](./contracts/fhir-interactions.md).
Modelo: [data-model.md](./data-model.md).

## Prerrequisitos

- La spec 001 funcionando (`npm run dev` con `.env.local`).
- Los 10 pacientes de ejemplo en el servidor.
- Para las pruebas de archivar y eliminar, crear un paciente de prueba desde la app (lleva el tag
  `app`). No eliminar pacientes de ejemplo salvo que se quiera recargarlos desde Medblocks.

## 1. Controles automáticos

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Incluye los tests de RUT, del esquema del formulario, de los mappers de Patient, de
`applyPatientForm` (*round-trip* con un Patient de Synthea) y de los builders de transacciones y
`AuditEvent`.

## 2. Lista y búsqueda (US1 · SC-001, SC-007)

1. Abrir `/` → redirige a `/patients`: se ven los 10 pacientes, el resumen y "Not enrolled".
2. Escribir "Tremblay" → 2 resultados; durante la espera se ve la barra fina y los resultados
   anteriores.
3. Escribir "zzzz" → "No patients match "zzzz"" + **New patient**.
4. Con DevTools en *Offline*, presionar *Retry* → alerta de error; volver a *Online* → *Retry*
   funciona.

## 3. Alta (US2 · SC-002, SC-003, SC-008)

1. **New patient** → guardar vacío → errores en given, family, gender y birth date.
2. Fecha de mañana → "Birth date cannot be in the future". Fecha de hace 121 años → error de edad.
3. RUT `15.236.327-K` → error de dígito verificador. RUT `15.236.327-3` → válido (se guarda `15236327-3`).
4. Email `ana@` → error. Phone `abc` → error.
5. Datos válidos → se abre la página del paciente; volver a la lista: aparece sin recargar.
6. Crear otro paciente con el mismo RUT → "A patient with this RUT already exists" + *Open
   existing record*.

## 4. Edición (US3 · SC-004, SC-005)

1. Abrir un paciente de ejemplo → **Edit** → cambiar el teléfono → **Save changes**.
2. Verificar en `GET /api/fhir/Patient/{id}` que siguen todos los identificadores de Synthea (SSN,
   MRN, etc.) y las extensiones (raza, etnia, etc.).
3. Conflicto: abrir *Edit* en dos pestañas, guardar en la primera y después en la segunda →
   "Someone else changed this patient" + **Reload latest version**.

## 5. Archivar y restaurar (US4)

1. En el paciente de prueba → *More actions* → *Archive patient* (motivo "test") → desaparece de
   la lista.
2. *Show archived* → aparece con el badge *Archived*; su página muestra "This patient is archived",
   la fecha y el motivo, sin *Edit*.
3. **Restore patient** → vuelve a la lista.
4. Verificar `GET /api/fhir/AuditEvent?entity=Patient/{id}` → 2 eventos (`archive`, `restore`) sin
   nombre.

## 6. Eliminar (US5 · SC-006)

1. Con el paciente de prueba activo: *Delete permanently* está deshabilitado ("Archive the patient
   first.").
2. Archivarlo → *Delete permanently* → con un nombre distinto o sin motivo, el botón está
   deshabilitado.
3. Nombre exacto + *Created in error* → éxito → vuelve a la lista.
4. `GET /api/fhir/Patient/{id}` → `410`; sus registros asociados → `410`; `AuditEvent` de
   `delete` → existe, sin nombre.
