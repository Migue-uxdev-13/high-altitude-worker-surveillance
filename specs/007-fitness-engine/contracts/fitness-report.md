# Contrato: `npm run fitness:report` (spec 007)

```bash
npm run fitness:report            # todos los pacientes activos
npm run fitness:report -- --patient <id>   # uno solo
```

- Lee `FHIR_BASE_URL` y `FHIR_TOKEN` de `.env.local` (`tsx --env-file`, con `tsconfig.node.json`
  para resolver `@/`); nunca los imprime.
- Solo `GET`. Hasta 4 pacientes a la vez (research R10).
- Código de salida 0 aunque haya pacientes "not evaluated"; 1 si no se pudo leer la lista de
  pacientes.

## Salida (Markdown)

```text
# Fitness report · 2026-12-01 · 13 active patients

## 🔴 Renata Alvarado · 33 y · Enrolled · Pampa Norte · 3,100 m
- RED (transitory) Hemoglobin 18.9 g/dL above 18.5 (male) · 2026-10-02 · app · Observation/123
- YELLOW Missing creatinine
- Exam: periodic 2025-06-10 · valid until 2028-06-10 · Chest X-ray: none
- Note: …

## 🟡 Jody Monahan · 83 y · Not enrolled
…

## ⚪ Paul Tremblay · not evaluated: Condition HTTP 500

---
Red 3 · Yellow 9 · Green 0 · Not evaluated 1 · 58 s
```

Nombres y edades solo en la terminal local (datos ficticios). La salida termina con el aviso de
apoyo a la decisión.
