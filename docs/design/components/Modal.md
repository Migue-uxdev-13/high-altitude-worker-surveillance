# Modal

Modals are for short, focused tasks over the chart or list: confirm, enroll, change worksite, record a decision, delete.

**Mantine:** `<Modal centered radius="lg" padding="lg" title>`, with content in a `Stack gap="md"` and the footer in a `Group justify="flex-end"`. Use `size="md"` (440px) for confirms and `size="lg"` for forms. Below `bp-sm`, use `fullScreen`.

**The consumer provides:** `title` (a verb phrase), body content, and footer buttons (Cancel, then the confirm button).

- The title names the action and the object: "Archive patient", "Delete patient permanently".
- **Archive** is reversible: one optional reason field, and a `filled` confirm button.
- **Delete permanently** is two-step: the patient must be archived first, the user types the full name exactly, and a reason is required. The `danger` confirm button stays disabled until both are valid. Say plainly what is removed and that an audit record remains.
- Cancel is always a `default` button on the left of the confirm button. Escape and the close icon also cancel.
- Never put a modal on top of another modal.
