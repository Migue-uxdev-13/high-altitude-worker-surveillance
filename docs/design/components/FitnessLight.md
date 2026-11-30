# FitnessLight

The fitness light shows the rules engine's result for working above 3,000 m, with every reason and its source. It is decision support, not a decision.

**Mantine:** a bordered `Paper` (radius `md`) styled with `--haws-{level}-surface/-border/-text`. The header is a `Group` with a 24px Tabler icon and `Text fw={600} fz={17}`. Reasons are a `List` on `--haws-surface`, each with a 16px status icon. The disclaimer is a footer `Text size="xs"` on `--haws-surface-muted`. The compact form goes in `PatientHeader` and the Overview tab, and links to Surveillance.

**The consumer provides:** `level` and `reasons` (each with level, text and source) from the pure functions in `src/domain/`, and `computedAt`.

- Three fixed labels, each with its own icon: **No contraindications found** (circle-check), **Requires medical review** (triangle), **Contraindication found** (octagon). Never write "Fit" or "Unfit" here.
- Compute it on screen and never store it. Missing, expired or ambiguous data means `review`, never `fit`.
- Every reason states the rule, the value with unit, the date, and the source record: "Hemoglobin 19.2 g/dL above 18.5 g/dL (men) · 14 Oct 2026 · Observation/hb-77a1".
- List reasons by severity (unfit, then review, then fit). Show all reasons; never hide the ones that pass.
- The disclaimer footer is always present, including in the compact form: *Decision support. Fitness for work is signed by a physician.*
- Acclimatization (Lake Louise, SpO₂) never feeds this panel. It has its own alert.
- No animation or glow. The light is still.
