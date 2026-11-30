# TextInput

Text inputs collect one value, with a visible label, optional help text and an inline error.

**Mantine:** `<TextInput label description error withAsterisk>` driven by react-hook-form + zod. For dates, use `DateInput` with `valueFormat="DD MMM YYYY"`; for gender, use `SegmentedControl` or `Radio.Group` (male / female only). Use `ff="monospace"` for RUT.

**The consumer provides:** `label`, the value and change handler, `error` from the zod schema, and `description` when the format is not obvious.

- Labels sit above the field in sentence case ("Given name(s)"). Never use the placeholder as the label.
- Validate on blur and on submit, not on every keystroke. Errors say what to fix: "Enter a valid RUT, for example 12.345.678-5", "Birth date cannot be in the future".
- The RUT field formats as the user types (`12.345.678-5`), checks the verifier digit, and is optional on *New patient* but required to enroll.
- Keep entered data when a save fails. Show the server's message in an `Alert` above the form.
- Read-only values (FHIR id) use the `readonly` style on `surface-muted`.
