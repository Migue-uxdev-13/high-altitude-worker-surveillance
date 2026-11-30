# Brand book: High-Altitude Worker Surveillance

High-Altitude Worker Surveillance is a clinical tool for occupational physicians and nurses at Chilean mining-site clinics and occupational health insurers. They use it to find a worker, read their chart from a FHIR R4 server, record evaluations, and decide whether the worker is fit to work above 3,000 m. The interface supports that decision. It never makes it.

Build every screen to be calm, dense and easy to trust. A clinician should find the one number that matters in under two seconds and know exactly where it came from.

## Principles

1. **Support, never decide.** The computed fitness light (`FitnessLight`) and the physician's signed decision (`FitnessDecision`) are different things and look different. Every view that shows the light also shows: *"Decision support. Fitness for work is signed by a physician."*
2. **Show the source.** Every flagged value shows its value, unit, date and the record it came from. Never show a color without a reason next to it.
3. **When in doubt, yellow.** Missing, expired or ambiguous data means *Requires medical review*. Never show green for lack of data.
4. **Slow server, calm screen.** FHIR searches take 10–40 s. Every section loads on its own (`SectionCard`) with its own loading, empty and error-with-retry states. Never block the whole page, never hide data that has already loaded.
5. **Density with air.** Tables and cards are compact (`body-sm`, `spacing-sm`), but each group has a clear title and `spacing-md` around it.

## Content fundamentals

- **Language:** English UI. Clinical terms in their standard English form (*hemoglobin*, *SpO₂*, *Lake Louise score*). Keep Chilean identifiers and place names as they are (*RUT*, *faena*, *SEREMI*, *mutualidad*) when there is no exact English equivalent.
- **Voice:** neutral and factual, like a well-written clinical note. Third person about the patient, no "you" in data views; "you" is fine in help text and dialogs ("You can restore an archived patient at any time").
- **Casing:** sentence case everywhere: page titles, buttons, tabs, column headers ("Birth date", not "Birth Date"). Uppercase only for the `overline` style.
- **Buttons:** verb first, specific object: "New patient", "Record fitness decision", "Archive patient", "Retry". Never "OK" or "Submit".
- **No** exclamation marks, emoji, jokes, or praise ("Great!"). Success toasts state the fact: "Patient created."
- **Errors** say what happened, then what to do: "The FHIR server did not respond after 40 s. Retry, or check back in a few minutes." Show the server's `OperationOutcome` text in a secondary line when there is one.
- **Fitness light labels** are fixed. Green: **No contraindications found**. Yellow: **Requires medical review**. Red: **Contraindication found**. Never write "Fit" or "Unfit" for the light: those words belong to the physician's decision.
- **Physician decisions** use exactly four labels: *Fit*, *Fit with restrictions*, *Temporarily unfit*, *Permanently unfit*.
- **Dates:** `14 Oct 2026` and `14 Oct 2026, 09:40` (24-hour). Never `10/14/26` or `14/10/26`: the month must never be ambiguous. Show age next to birth date: `3 Mar 1988 (38 y)`.
- **Numbers and units:** a space between value and unit (`19.2 g/dL`, `128/82 mmHg`, `91 %`, `4,250 m`). Thousands separator is a comma, decimals a point. Use UCUM units as written in the record. Altitude always in metres.
- **RUT:** `12.345.678-5`, set in `mono`.
- **Empty states:** say what is missing, then offer the next step: "No vital signs recorded. Record them in a new evaluation."

## Visual foundations

### Color

- Neutrals carry the interface. Use `page` behind content, `surface` for cards and inputs, `surface-muted` for table headers and hovered rows, `border` for dividers.
- Set text in `text`; labels, units and dates in `text-muted`; placeholders in `text-dimmed` (on `surface` only).
- `primary` (petrol) is for the one main action per view, the active tab and selection. Links use `link`. Never use petrol to mean a clinical state.
- Clinical status has three families, and only these: `fit-*` (teal-green), `review-*` (amber), `unfit-*` (red). Use them for the fitness light, exam validity, abnormal values and alerts. Never use them for decoration or branding.
- Text on `review-solid` is `on-review` (dark), never white.
- The fit green leans toward teal so it stays distinct from red for red–green color-blind users. Status is never color alone: every status also has an icon and a word.
- Charts: `chart-series-1` for the main measure, `chart-series-2` for a paired one (diastolic), `chart-cutoff` as a dashed line labelled with its value ("18.5 g/dL"), `chart-grid` for gridlines.
- Every text token passes 4.5:1 on the grounds its usage note names in both themes; borders, icons and the focus ring pass 3:1.

### Themes

Light is the default. Dark is for night shifts and dim clinic rooms. Dark mode uses the `dark` scale for surfaces (`page` = `dark-8`, `surface` = `dark-7`). Status surfaces get darker (`fit-surface` = `green-9`), and their text gets lighter (`fit-text` = `green-1`). Never hard-code a hex value: always use a token, so both themes work.

### Typography

- **IBM Plex Sans** for everything, **IBM Plex Mono** for RUTs, FHIR ids and codes. Load both from `@fontsource` (400, 500, 600; mono 400). The system fallback is Segoe UI / system-ui.
- App default text is `body` (14px/20px). Tables and secondary lines use `body-sm` (13px). Labels and column headers use `label` (13px, 500).
- One `h1` per page (the page title). In the chart, the patient's name is `h2`. Card titles are `h3`.
- Clinical values use `metric` (26px, 600) in tiles and `metric-sm` in compact places, always with `tabular-nums` so digits line up. The unit follows in `body-sm`, `text-muted`.
- Weights: 400 and 600, plus 500 for labels. No light weights, no italics for emphasis.

### Spacing and layout

- 4px base grid: `spacing-xs` 4, `spacing-sm` 8, `spacing-md` 16, `spacing-lg` 24, `spacing-xl` 32.
- **App shell:** a 56px header on `surface` with the product name in `h4` weight and navigation (Patients · Worksites · About). No sidebar.
- **Content:** max width 1320px, centered, side gutters `spacing-xl` on desktop, `spacing-md` below `bp-sm`.
- **Patient chart:** the `PatientHeader` spans the full width, `Tabs` sit under it, cards go in a 12-column grid. Two columns at `bp-sm`+, one column below.
- **At 375px:** everything goes to one column. The patient table hides gender and birth date (they stay in the row's secondary line), header actions collapse into a menu, and tables scroll horizontally inside their card. Nothing may cause page-level horizontal scroll.
- Touch targets are at least 36px tall on desktop and 44px on tablet (`size="md"` buttons below `bp-md`).

### Radii, borders, shadows

- Corners are small and precise: `radius-sm` (4px) for controls, badges and alerts; `radius-md` for cards; `radius-lg` for modals. No pill buttons.
- Cards are separated by a 1px `border`, not by shadow. Use shadows only for things that float: `shadow-md` for menus, `shadow-lg` for modals, `shadow-xl` for toasts.
- Status panels (`FitnessLight`, `Alert`) have a 1px border in their `*-border` token all the way round. Never use a thick colored left edge.

### States and motion

- **Focus:** a 2px solid `focus-ring` outline with a 2px offset, on every interactive element. Never remove it.
- **Hover:** rows go to `surface-muted`; primary buttons go to `primary-hover`.
- **Disabled:** 50% opacity, plus a tooltip that explains why ("Only adults can be enrolled").
- **Loading:** a skeleton in the shape of the content. After 5 s, add a `caption` line: "Still loading — FHIR searches can take up to 40 s." Keep data that has already loaded on screen during a refetch, with a small spinner in the card header.
- **Motion:** 150 ms ease-out, only for opening menus, modals and accordions. Honor `prefers-reduced-motion`. No animated fitness lights, pulsing or blinking.

### Imagery

There are no photos, illustrations or hero sections. The product name is set in plain type. There is no logo yet: when one is supplied, add it under `assets/Logos/`. Empty states are text plus one icon.

## Iconography

- Use **Tabler Icons** (`@tabler/icons-react`), outline style, `stroke={1.75}`, at 16px inline with text and 20px in alerts and the fitness light. Icons take the color of their text or `*-border` token.
- Fixed meanings: `IconCircleCheck` = no contraindications / valid; `IconAlertTriangle` = requires review / expiring; `IconOctagon` + `IconX` (`IconCircleX` is fine) = contraindication / expired; `IconInfoCircle` = information; `IconRefresh` = retry; `IconMountain` = altitude / worksite; `IconArrowDown` with `IconMountain` = descend alert (acclimatization).
- The component previews in this system draw simplified stand-ins in the same outline style. In the app, use the real Tabler components.
- No emoji, anywhere.

## Components

`components/bundle.js` is a reference implementation in plain React (global `HAWS`) so the previews run live. In the app, build each one from Mantine primitives with the theme in the **Mantine theme** section. Each component's guidelines name the Mantine parts to use.

- **Actions:** `Button`
- **Forms:** `TextInput` (label, description, error; RUT variant)
- **Status:** `Badge`, `Alert`
- **Clinical:** `FitnessLight`, `FitnessDecision`, `VitalTile`
- **Layout:** `SectionCard`, `PatientHeader`, `Tabs`
- **Data:** `DataTable`
- **Overlays:** `Modal` (including the two-step permanent delete)

Not yet specified (they will be built from these parts later): the evaluation wizard (Mantine `Stepper`), trend charts (Recharts with the `chart-*` tokens), the acclimatization timeline and the worksite list.
