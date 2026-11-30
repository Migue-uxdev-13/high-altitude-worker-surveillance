# PatientHeader

The patient header is the identity strip at the top of every chart tab: who this is, their status, and the chart-level actions.

**Mantine:** a bordered `Paper` (padding `md`) with `Group justify="space-between" wrap="wrap"`. Name is `Title order={2}`, meta is `Text size="sm" c="dimmed"`, badges sit in a `Group gap="xs"`, actions are `Button`s. Below `bp-sm`, actions collapse into a `Menu` ("More actions"). It renders as soon as `Patient/:id` returns (≈0.4 s), before the slower sections.

**The consumer provides:** the patient (name, sex, birth date, age, RUT, archived, worksite, altitude), the computed light for enrolled patients, and actions.

- Write the full name as recorded: given name(s), then family names. The RUT is in `mono`; if there is none, write "No RUT".
- Show sex and birth date with age, e.g. `3 Mar 1988 (38 y)`.
- Badges in order: Active/Archived, then enrollment (worksite · altitude) or *Not enrolled*, then the compact light (enrolled patients only).
- Actions: **Edit** (default), **New evaluation** (filled, enrolled only); Archive and Delete go in the overflow menu.
- An archived patient shows the read-only banner, and every write action is hidden except **Restore**.
