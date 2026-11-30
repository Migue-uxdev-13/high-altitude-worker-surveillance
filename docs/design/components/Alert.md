# Alert

Alerts carry a message that belongs to a whole section or page: warnings, errors, notices and the acclimatization descend alert.

**Mantine:** `<Alert radius="sm" variant="light" icon={<IconAlertTriangle size={20} stroke={1.75}/>} title>`. Override the background, border and text with `--haws-{tone}-surface/-border/-text`, and add a 1px border all the way round. No thick colored left edge.

**The consumer provides:** `tone`, a short `title`, a one-sentence body, and an optional `action` (a button or link).

- `info`: neutral facts ("Synthetic data only. No real patients are stored.").
- `review`: something a clinician should check ("Worksite at 5,600 m. Verify SEREMI authorization (MINSAL responsibility).").
- `unfit`: errors and clinical alarms. The acclimatization alert uses the `arrow-down` icon with the title **Descend or treat**. It sits on the Acclimatization tab, separate from the fitness light.
- `neutral`: system state (archived patient, server may keep historical versions).
- One alert per concern. Don't stack more than two in a section. Never use an alert for success: use a toast.
