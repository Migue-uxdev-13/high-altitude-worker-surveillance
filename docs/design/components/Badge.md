# Badge

Badges label a status in one to four words: patient state, enrollment, exam validity.

**Mantine:** `<Badge variant="light" radius="sm">` with `tt="none"`, and a 14px Tabler icon in `leftSection`. For status tones, style with the `--haws-{fit|review|unfit}-surface/-text/-border` variables instead of Mantine's `color` prop, so dark mode matches the fitness light.

**The consumer provides:** `tone` and a short label.

- `neutral`: *Archived*, *Not enrolled*, worksite and altitude. `primary`: *Active*.
- `fit` / `review` / `unfit`: only for clinical meaning. Exam validity uses *Valid until 12 Mar 2027* (fit), *Expires in 21 days* (review), *Expired 2 Sep 2026* (unfit). A missing exam is *Missing* (review), never neutral.
- Status badges always keep their icon, so color is never the only signal.
- Never use badges as buttons or filters.
