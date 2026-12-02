# High-Altitude Worker Surveillance

A web app built on HL7 **FHIR R4** for occupational health clinicians who follow mine workers
exposed to high altitude. It was built for the **Medblocks FHIR App Challenge**: patients are listed,
created, edited and searched on a FHIR server, and each patient has a chart with demographics, vital
signs, active conditions and active medications.

> **Decision support only, synthetic data only.** The app organizes clinical data; a physician
> decides. Every patient on the challenge server is fictitious (Synthea or test data). Never enter
> real patient data.

## Live app

<https://high-altitude-worker-surveillance.vercel.app>

## What it does

**Week 1: patients**
- List patients with pagination and an active-patient count; archived patients are hidden by default.
- Search by name (prefix of any name part).
- Create a patient with validation: required names, gender (male/female), birth date not in the
  future, optional Chilean RUT with check-digit validation, phone and email format. A duplicate RUT
  offers the existing record.
- Edit a patient on top of the original resource, keeping identifiers and extensions the app does
  not manage, with optimistic concurrency (`If-Match`).

**Week 2: patient chart**
- Demographic header.
- **Vital signs**: SpO₂, blood pressure, heart rate, respiratory rate, temperature, weight, height
  and BMI, each with its latest value, unit and date. BP comes from the panel components; BMI is
  calculated from same-day weight and height when none is recorded; values older than 12 months are
  flagged. Select a tile to see the full history.
- **Active conditions**: diseases first; social and administrative findings collapsed apart.
- **Active medications**: prescriptions (MedicationRequest) and reported use (MedicationStatement)
  in one list, with dose, date and origin.

**Beyond the challenge**
- Archive and restore patients, and permanently delete archived ones (typed full name and a reason
  required). Each action writes an `AuditEvent` without clinical data or the patient's name.

## Screenshots

| Patients (search by name) | Patient chart | New patient (validation) |
|---|---|---|
| ![Patient list filtered by name](docs/screenshots/patients-list.jpg) | ![Patient chart](docs/screenshots/patient-chart.jpg) | ![New patient form with validation errors](docs/screenshots/new-patient-validation.jpg) |

## Run it locally

**Requirements:** Node 24 and npm, plus access to a FHIR R4 server (the challenge gives each
participant a base URL and a bearer token).

```bash
git clone https://github.com/Migue-uxdev-13/high-altitude-worker-surveillance.git
cd high-altitude-worker-surveillance
npm ci
cp .env.example .env.local      # PowerShell: Copy-Item .env.example .env.local
# edit .env.local (see below)
npm run dev
```

Open <http://localhost:5173>. The first page lists the patients on your server.

| Variable (`.env.local`) | Description |
|---|---|
| `FHIR_BASE_URL` | Base URL of your FHIR R4 server, without a trailing slash, e.g. `https://<your-fhir-server>/fhir/<tenant>` |
| `FHIR_TOKEN` | Bearer token for that server |
| `FHIR_TIMEOUT_MS` | Proxy timeout in ms (default `55000`) |

These variables are read **only by the server-side proxy**. They have no `VITE_` prefix, so they
never reach the browser bundle. `.env.local` is git-ignored.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Dev server with the `/api/fhir` proxy (reads `.env.local`) |
| `npm run build` | Typecheck and production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript project check |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm test` / `npm run test:watch` | Unit tests (Vitest) |
| `npm run validate-codes` | Validate the clinical code catalog against tx.fhir.org |
| `npm run seed` | Load the demo data below (fictitious, tagged `seed`, idempotent) |
| `npm run e2e:patients` | End-to-end patient flow against the real server (needs `npm run dev`; cleans up after itself) |
| `npm run spike:latency` / `spike:chart` | Measure search latency |
| `npm run spike:chart-survey` | Survey the clinical data on the server; `-- --fixtures N` saves test fixtures |
| `npm run spike:delete` | Deletion experiments (cleans up by tag) |

## Demo data

`npm run seed` loads fictitious companies, worksites and seven enrolled workers, one per case of
high-altitude surveillance. Open each one in **Patients** and go to **Surveillance** (fitness light,
exams and trends) or **Acclimatization**.

| Worker | Worksite | Case | What you should see |
|---|---|---|---|
| Camila Fernanda Rojas Tapia | Pampa Norte · 3,100 m | 32 years, every exam valid and normal | Green: no contraindications found |
| Rodrigo Andrés Muñoz Pérez | Cerro Alto · 4,200 m | Hemoglobin 17.2 → 18.0 → 18.9 g/dL in three controls | Red (polycythemia); the hemoglobin trend crosses 18.5 |
| Valentina Isidora Díaz Fuentes | Cumbre Andina · 5,520 m | Lake Louise score 7 at the 24 h control | Green with the SEREMI note; "Descend or treat" in **Acclimatization** |
| Matías Ignacio Soto Herrera | Salar Blanco · 3,800 m | Blood pressure 134/84 → 138/88 → 145/92, no hypertension diagnosis | Yellow; the blood pressure trend crosses 139/89 |
| Fernanda Andrea Morales Vega | Pampa Norte · 3,100 m | BMI 33.5 → 34.8 → 36 | Red; the BMI trend crosses 35 |
| Jorge Luis Castillo Núñez | Cerro Alto · 4,200 m | 52 years, last occupational exam 2 years and 2 months ago | Yellow; the exam shows *Expired* |
| Ignacio Andrés Paredes Lagos | Cima Blanca · 5,600 m | Extreme altitude without a normal stress test in the last year | Red with the SEREMI note |

The seed also adds a sample Framingham score to active adults that have none, since the fitness
light needs it at any age for high-altitude work.

## Architecture

```
Browser (React SPA) ──► /api/fhir/* ──► Vercel function (api/fhir.ts)      ──┐
                                        Vite plugin in dev                   ├─► server/fhirProxy.ts ──► FHIR server
                                                                            ──┘   (+ Bearer token)
```

- **Stack:** React 19, TypeScript (strict), Vite, Mantine, TanStack Query, React Router,
  react-hook-form + zod, Vitest. Deployed on Vercel.
- **Secrets stay server-side.** The proxy adds the bearer token, applies a timeout, rewrites absolute
  server URLs in responses and masks the tenant id in error messages. The build fails if the token or
  the server URL appears in the public bundle (`scripts/check-secrets.mjs`).
- **Thin FHIR client** (`src/fhir/client.ts`): typed read, search, create, update and transaction
  calls, with `Cache-Control: no-cache` so reads reflect recent writes.
- **Clinical rules are pure functions** in `src/domain/` (vital-sign summaries, condition
  classification, medication merge, RUT), tested against real Synthea fixtures.
- **Built for a slow server.** The challenge server charges about 1 s per resource a search returns,
  while a search with 0–1 results answers in ~0.13 s, and about 7% of requests stall for 10–24 s.
  So the app:
  - reads lists **by position**: one `_summary=count`, then one `_count=1&_offset=k` search per row,
    in parallel (`src/fhir/offsetSearch.ts`). The patient list and each chart section answer in
    under 1 s instead of 10–25 s;
  - **hedges reads**: a GET that has not answered after 2 s is sent again and the first answer wins
    (`src/fhir/hedge.ts`); the proxy cancels the losing request;
  - loads each chart section on its own, with its own loading, empty and error states and a Retry;
  - keeps the default patient list in the browser for 24 h, so it shows at once on reload and
    refreshes in the background.

## FHIR model

| Resource | Use |
|---|---|
| `Patient` | Demographics; RUT as `identifier` (CL Core); `active` + a local extension for archiving |
| `Observation` | Vital signs (R4 Vital Signs profile); BP as the 85354-9 panel |
| `Condition` | Active conditions (`clinicalStatus` active, recurrence or relapse) |
| `MedicationRequest`, `MedicationStatement` | Active medications |
| `AuditEvent` | Archive, restore and delete actions |
| `Bundle` (transaction) | Atomic archive, restore and delete with their audit record |

Code systems: **LOINC** (observations, each concept read through a set of equivalent codes, e.g.
SpO₂ = 2708-6 or 59408-5), **SNOMED CT** (conditions), **RxNorm + ATC** (medications), **UCUM**
(units). Every code in `src/fhir/codes.ts` is validated against tx.fhir.org. Local extensions and
code systems are documented in [docs/fhir-profiles.md](docs/fhir-profiles.md).

## Known server limitations

Measured on the challenge server (HAPI FHIR 8.8.1, R4 4.0.1):

- Searches cost about 1 s per returned resource, and some requests stall at random (handled as
  described above).
- `$everything`, `$expunge` and `$lastn` are not available, `:contains` is disabled and `_cascade` is
  ignored. Deleting a patient therefore finds the linked records type by type and deletes them in one
  transaction.
- The server does not enforce referential integrity, and it keeps old versions of deleted resources
  in `_history` (there is no physical purge). The delete dialog says so.

Details: [docs/spikes/001-delete-and-latency.md](docs/spikes/001-delete-and-latency.md) and
[docs/HANDOFF.md](docs/HANDOFF.md) §3.

## Key decisions & docs

- [docs/PLAN.md](docs/PLAN.md): decisions D1–D24, phases and milestones.
- [.specify/memory/constitution.md](.specify/memory/constitution.md): principles and quality gates.
- [docs/INFORMATION-ARCHITECTURE.md](docs/INFORMATION-ARCHITECTURE.md): screens, routes and flows.
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) and [docs/design/screens/](docs/design/screens/README.md): tokens, components and screen designs.
- [docs/fhir-modeling-decisions.md](docs/fhir-modeling-decisions.md): FHIR modeling decisions.
- [specs/](specs/): one folder per feature (spec, plan, research, tasks, verification).

Project documentation other than this README is written in Spanish (decision D24).

## Project workflow

- Spec-driven with [Spec Kit](https://github.com/github/spec-kit): specify → clarify → plan →
  tasks → analyze → implement.
- One branch per spec (`NNN-name`), merged into `main` through a pull request.
- `main` is protected: CI (typecheck, lint, tests, build and secret checks) must pass. Vercel deploys
  previews for pull requests and production from `main`.

## Disclaimer

This is a decision-support prototype built for a training challenge. It uses synthetic data only and
must not be used with real patients. Fitness for work is always decided and signed by a physician.
