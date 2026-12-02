# Contrato: rutas y pantallas (spec 008)

| Ruta / lugar | Contenido | Diseño |
|---|---|---|
| Pestañas de la ficha | *Overview · Surveillance · Evaluations*; *Surveillance* con punto del color del semáforo (solo inscritos, etiqueta oculta para lectores) | DS66 |
| `/patients/:id/surveillance` · inscrito | Arriba: semáforo (izquierda, alerta SEREMI debajo si extrema) y decisión (derecha). Debajo: *Current exposure* compacta con *Change worksite* (`subtle`, solo activos) y tabla *Exams*. Acción principal del encabezado: *Record fitness decision*; *New evaluation* pasa a `default` | DS66, DS67 |
| Semáforo · calculando / error | Superficie neutra; "Computing fitness light…" + "The rest of the tab is already available." / "Could not compute the fitness light" + "No color is shown." + *Retry* | DS69 |
| Semáforo · resultado | Ícono + etiqueta ("No contraindications found" / "Requires medical review" / "Contraindication found") + "Computed <fecha, hora> from the latest data · not stored · <n> reasons" + "Evaluated on recorded conditions"; razones en `details` (primera abierta) con *Value / Date / Source / Classification* y *Open evaluation*; en verde, "All rules were checked against the latest data. Lake Louise scores are not part of the fitness light."; pie con el disclaimer | DS68 |
| Tarjeta de decisión | "Physician decision" + menú *Mark as entered in error*; resultado, vigencia, "Decided on", restricciones (badges), notas, notas del sistema, "Recorded by", *Previous decisions (n)*; sin decisión: texto + *Record fitness decision*; archivado: sin menú ni botón | DS71 |
| Diálogo *Record fitness decision* | Subtítulo paciente · faena · altitud; semáforo compacto de referencia; radios *Fit / Fit with restrictions / Temporarily unfit / Permanently unfit*; casillas de restricción; *Date*; *Recorded by* (prellenado); *Notes* (500); alertas `review` "No valid occupational exam" y "This decision differs from the fitness light"; "Valid until <fecha> (occupational exam)"; toast "Fitness decision recorded" | DS73, DS56 |
| Tabla *Exams* | *Exam · Date · Result / value · Valid until · Status*; 6 filas; nota "Status applies to the occupational exam and the chest X-ray" | DS72 |
| `/patients/:id/surveillance` · no inscrito | Tarjeta vacía con ícono `mountain`, "Surveillance applies to enrolled patients.", texto y *Enroll in surveillance* (o el motivo si no es elegible) | DS74 |
| *Overview* · inscrito | Semáforo compacto bajo el encabezado, antes de *Occupational exposure*: ícono + etiqueta + "· <n> reasons" + *View surveillance* + disclaimer | DS70 |
