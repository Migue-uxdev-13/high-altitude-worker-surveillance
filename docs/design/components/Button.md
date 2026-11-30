# Button

Buttons start actions: save, open a dialog, retry a load.

**Mantine:** `<Button>` with the theme defaults (`size="sm"`, `radius="sm"`). Variants map as follows: `filled` → `variant="filled"`; `default` → `variant="default"`; `light` → `variant="light"`; `subtle` → `variant="subtle"`; `danger` → `color="red" variant="filled"`; `danger-outline` → `color="red" variant="outline"`. Icons go in `leftSection` (Tabler, 16px, stroke 1.75).

**The consumer provides:** a verb-first label in sentence case, an `onClick`, and `loading` while a write is in flight.

- Use at most one `filled` button per view. It is the thing the page is for: "Save patient", "Record fitness decision", "New patient".
- Use `default` for secondary actions next to it ("Cancel", "Edit"), and `subtle` for actions inside cards ("View history").
- Use `danger` only as the confirm button inside a destructive dialog. The button that opens the dialog is `danger-outline` ("Delete permanently") or a menu item.
- While saving, show `loading` and keep the label. Never disable a button without a tooltip that says why ("Only adults can be enrolled").
- Below `bp-md`, use `size="md"` (44px targets on tablets).
