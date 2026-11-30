# DataTable

A data table lists records you can scan and open: patients, evaluations, exams, enrolled workers.

**Mantine:** `<Table highlightOnHover verticalSpacing="xs" fz="sm">` inside `Table.ScrollContainer minWidth={640}`, inside a bordered `Card`. Use `Pagination` below it, and `TextInput` with a search icon above it, debounced 400 ms. Each row opens the record (React Router `Link` on the name, and the whole row clickable).

**The consumer provides:** `columns` (key, title, `numeric`, `hideSm`, `render`), `rows`, and `onRowClick`.

- Patients columns: Name (bold, link color, with RUT in `mono` underneath), Gender, Birth date (age), Surveillance (worksite badge or *Not enrolled*). Never compute the fitness light in the list.
- Right-align numbers and use tabular figures. Write dates as `3 Mar 1988`.
- Archived rows are hidden by default (*Show archived* switch). When shown, they appear in `text-muted` with an *Archived* badge.
- While a new search loads, keep the previous rows and show a thin progress bar above the table. "No patients match “…”" is followed by a **New patient** button.
- Columns marked `hideSm` drop out below `bp-sm`. Their values move into the name cell's second line.
