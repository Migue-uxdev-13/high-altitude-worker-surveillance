# Tabs

Tabs switch between the views of one patient chart: Overview, Surveillance, Acclimatization, Evaluations.

**Mantine:** `<Tabs variant="default">` with `Tabs.List` and `Tabs.Tab`, and the route as the value (`/patients/:id/surveillance`), so each tab can be linked to. Put a status dot in `rightSection`.

**The consumer provides:** items with `value` and `label`, and optionally a `status` with a `statusLabel` for screen readers.

- Order is fixed: Overview, Surveillance, Acclimatization, Evaluations. Hide (don't disable) the surveillance tabs for patients who are not enrolled.
- The Surveillance tab may show a status dot in the current light's `*-solid` color. The dot always has a text equivalent (`statusLabel`).
- At 375px, the list scrolls sideways. Never wrap it onto two lines.
