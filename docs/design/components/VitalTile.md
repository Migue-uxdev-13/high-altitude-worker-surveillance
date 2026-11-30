# VitalTile

A vital tile shows the latest value of one vital sign, with its unit, date and any flag.

**Mantine:** a bordered `Paper` (radius `sm`, padding `sm`/`md`) inside `SimpleGrid cols={{ base: 2, sm: 4 }}`. The value is `Text fz={26} fw={600}` with `tabular-nums`, the unit is `Text span size="sm" c="dimmed"`, the date is `Text size="xs" c="dimmed"`. The whole tile is a button that opens that measure's history.

**The consumer provides:** `label`, `value`, `unit` (UCUM as recorded), `date`, an optional LOINC `code`, and a `flag` with a `flagLabel` computed by `src/domain/`.

- Eight tiles in this order: SpO₂, blood pressure, heart rate, respiratory rate, temperature, weight, height, BMI. SpO₂ and blood pressure come first because they matter most at altitude.
- Blood pressure is one tile: `128/82 mmHg`.
- A flagged tile takes the status border, plus an icon and words ("Above 139/89"). The value itself stays in `text` color.
- No value: "Not recorded", in `text-dimmed`. Never show a dash or 0.
- Always show the measurement date. If it is older than 12 months, add a `review` flag "Over 12 months old".
