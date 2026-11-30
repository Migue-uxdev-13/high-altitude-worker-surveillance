# FitnessDecision

The fitness decision card shows the physician's recorded decision: what was decided, by whom, and when. It is the authoritative record, and looks deliberately different from the computed light.

**Mantine:** a `Paper withBorder` using `--haws-border-control` on `--haws-surface`, with no tinted background. It has an overline "Physician decision", the label `Text fw={600} fz={17}` with a 10px square marker in the tone's `*-solid`, notes, and a signature row divided off by a top border. "Record fitness decision" opens a `Modal` with a `Radio.Group` of the four decisions, notes, and a filled save button that writes a `DiagnosticReport` with a `conclusionCode`.

**The consumer provides:** `decision`, `notes`, `signedBy`, `signedAt`, `validUntil`, and the `DiagnosticReport` id.

- Four labels only: *Fit*, *Fit with restrictions*, *Temporarily unfit*, *Permanently unfit*. Restrictions are written in the notes.
- Always show who signed and when. A decision without a signer is not shown as a decision.
- Put it beside or below the `FitnessLight` on the Surveillance tab. When the light and the latest decision disagree, show both. Never recolor one to match the other.
- Old decisions live on the Evaluations tab. Only the latest decision appears here.
