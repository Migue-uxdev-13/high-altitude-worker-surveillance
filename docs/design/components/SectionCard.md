# SectionCard

A section card is one block of the chart (Vital signs, Active conditions, Medications, Exams) that loads, empties and fails on its own.

**Mantine:** `<Card withBorder radius="md" padding={0}>` with a header row (`Group justify="space-between"`, `Title order={3}`), a `Card.Section` divider, and a body. Use `Skeleton` for loading, `Loader size="xs"` in the header for background refetch, and `Alert` + `Button` for errors. Wire it to one TanStack Query hook.

**The consumer provides:** `title`, the query state (`loading` / `ready` / `empty` / `error`), `onRetry`, the empty-state text and action, and the content.

- Each card owns its query. A slow or failed card never blocks or hides another.
- Loading shows a skeleton in the shape of the content. After 5 s, set `slow` to add "Still loading — FHIR searches can take up to 40 s."
- On refetch, keep the old data on screen and set `refreshing` (small spinner beside the title).
- Errors appear in the card with **Retry**, and say that other sections are not affected.
- Empty text names what is missing and the next step.
- Header actions are `subtle` buttons, two at most.
