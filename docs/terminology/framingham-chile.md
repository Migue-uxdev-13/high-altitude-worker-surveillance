# Framingham adaptado a Chile (D27)

Regla implementada en `src/domain/framingham.ts` (tests en `framingham.test.ts`). Es una
**sugerencia** para el clínico, que puede escribir otro valor; no se guarda como decisión
(constitución V).

## Fuente

Icaza G, Núñez L, Marrugat J, Mujica V, Escobar MC, Jiménez AL, Pérez P, Palomo I. *Estimación de
riesgo de enfermedad coronaria mediante la función de Framingham adaptada para la población
chilena*. Rev Méd Chile 2009;137:1273-1282. Es la tabla que usa MINSAL en el Programa de Salud
Cardiovascular (consenso *Enfoque de riesgo para la prevención de enfermedades cardiovasculares*,
2014).

- **Coeficientes:** Wilson PWF et al., Circulation 1998;97:1837-47 (modelo por categorías con
  colesterol total), reproducidos en la Tabla 1 de Icaza 2009.
- **Calibración chilena:** prevalencia de cada categoría (Tabla 1, Encuesta Nacional de Salud 2003)
  e incidencia coronaria a 10 años de 2,7 % en hombres y 1,0 % en mujeres (Figura 1).
- **Método** (D'Agostino 2001; Marrugat 2003, citados por Icaza): riesgo a 10 años
  = 1 − S^exp(Σβx − Σβx̄), con S = 1 − incidencia chilena y Σβx̄ calculado con las prevalencias
  chilenas. El artículo describe el método pero no imprime la fórmula; es la recalibración estándar
  que cita.

## Coeficientes y prevalencias chilenas (Tabla 1)

| Factor | Categoría | β hombres | Prev. Chile H (%) | β mujeres | Prev. Chile M (%) |
|---|---|---|---|---|---|
| Edad | años (media) | 0,0483 | 53,3 | 0,3377 | 54,2 |
| Edad² | — | — | — | −0,0027 | 3066,0 |
| Colesterol total (mg/dL) | <160 | −0,6595 | 17,5 | −0,2614 | 14,5 |
| | 160–199 | 0 | 39,1 | 0 | 36,4 |
| | 200–239 | 0,1769 | 26,8 | 0,2077 | 31,2 |
| | 240–279 | 0,5054 | 11,8 | 0,2439 | 13,2 |
| | ≥280 | 0,6571 | 4,9 | 0,5351 | 4,7 |
| HDL (mg/dL) | <35 | 0,4974 | 30,4 | 0,8431 | 16,8 |
| | 35–44 | 0,2431 | 35,9 | 0,3780 | 28,7 |
| | 45–49 | 0 | 11,3 | 0,197 | 11,8 |
| | 50–59 | −0,0511 | 17,7 | 0 | 19,1 |
| | ≥60 | −0,4866 | 4,8 | −0,4295 | 23,7 |
| PA (la categoría más alta de PAS/PAD) | Óptima <120/<80 | −0,0023 ¹ | 19,1 | −0,5336 | 31,3 |
| | Normal 120–129/80–84 | 0 | 15,9 | 0 | 17,2 |
| | Normal alta 130–139/85–89 | 0,2832 | 17,5 | −0,0677 | 17,7 |
| | Grado I 140–159/90–99 | 0,5217 | 30,6 | 0,2629 | 21,6 |
| | Grados II–III ≥160/≥100 | 0,6186 | 16,7 | 0,4657 | 12,1 |
| Diabetes | sí | 0,4284 | 9,5 | 0,5963 | 6,7 |
| Tabaco | fumador actual | 0,5234 | 39,2 | 0,2925 | 32,6 |

¹ En la copia del PDF el signo de este coeficiente no se distingue; se usa −0,0023 como en Wilson
1998 (el efecto de la diferencia es despreciable).

## Entradas en la app

Edad en la fecha de la evaluación (35–74; fuera del rango no hay sugerencia), sexo administrativo
male/female, colesterol total, HDL y PA del mismo asistente, tabaquismo (pregunta del paso
*Scores*; "fumador" = *Current smoker*) y diabetes (condición activa equivalente a *Diabetes
mellitus* en la ficha). El resultado se redondea a un decimal; las tablas impresas redondean al
entero superior.

## Verificación

Los valores esperados de los tests se calcularon con una implementación independiente (Python) de
la misma tabla. **Pendiente:** contrastar algunos casos con la calculadora oficial del PIFRECV
(Universidad de Talca) antes de usarla con pacientes reales.
