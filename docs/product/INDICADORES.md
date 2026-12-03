# Indicadores de cumplimiento

Fórmulas aprobadas el 27 de noviembre de 2026. Viven en un solo lugar del código (`lib/indicators.ts`), las usan las
tarjetas de «Mi trabajo» y la vista **Indicadores**, y cada número lleva su fórmula escrita en pantalla («¿Cómo se calcula?»).

## Reglas generales

- Cuentan las órdenes preventivas y los hallazgos. **Las canceladas no cuentan en nada.**
- Los días se miden en hora de Bogotá, por día completo: una orden que vence el día 10 está a tiempo todo el día 10 y vencida desde el 11.
- Período por defecto: **últimos 30 días** (también 90 días y 12 meses). Incluye hoy: «30 días» va de hoy−29 a hoy.

## Fórmulas

| Indicador | Fórmula |
|---|---|
| **Pendientes** | Órdenes en estado Pendiente, Asignada, En ejecución o Bloqueada. **No** incluye las Por validar. |
| **Por validar** | Órdenes con la ejecución enviada y sin validar. El trabajo ya se hizo. |
| **Vencidos** | Órdenes **pendientes** con fecha límite pasada **o** con la meta de horas/ciclos alcanzada (`lectura actual ≥ meta`). Una orden Por validar nunca está vencida. Los hallazgos no tienen fecha límite: no se vencen. |
| **Planes vencidos sin orden** | Planes activos, de equipos activos, ya vencidos y **sin orden abierta**. |
| **Terminados a tiempo** | `a tiempo ÷ validadas con fecha o meta × 100`, sobre las órdenes **validadas** cuya **fecha de ejecución** cae en el período. A tiempo = ejecutada en la fecha límite o antes y, si hay meta de uso, con la lectura del servicio `≤ meta`. Sin órdenes con fecha o meta: «—», no 0 %. |
| **Calibración al día** | `equipos al día ÷ equipos que requieren calibración × 100`, sobre equipos **activos** marcados «requiere calibración» o con un plan activo de calibración o verificación. Al día = todos sus planes de calibración/verificación vigentes o próximos a vencer **y** su último resultado registrado (no devuelto) no fue no conforme. Se mide **hoy**: no depende del período. Sin equipos sujetos a calibración: «—». Detalle en `CALIBRACIONES.md`. |
| **Trabajo acumulado** | `Pendientes + Por validar` hoy. Edad = días desde que se creó la orden (promedio, máxima y tramos 0–7 / 8–30 / más de 30). **Creadas** = creadas en el período; **Cerradas** = validadas en el período; **Neto** = Creadas − Cerradas (positivo: el trabajo crece). |

### Decisiones de diseño

- «A tiempo» usa la fecha de **ejecución**, no la de validación: si el responsable tarda en firmar, el técnico no queda como atrasado.
- Un solo período para toda la vista, sin cortes por persona (decisión: dejarlo para después de la prueba con técnicos).
- Las tarjetas se pueden pulsar y abren la lista **filtrada con el mismo criterio** (`status=pending`, `overdue=1`, `status=completed`); la prueba de integración comprueba que ambos números coinciden.

### Casos límite definidos (con prueba)

| Caso | Resultado |
|---|---|
| Vence hoy | No está vencida (lo estará mañana) |
| Meta de uso exactamente igual a la lectura | Vencida |
| Orden con meta de uso pero el equipo sin lectura | No se afirma que esté vencida |
| Ejecutada el mismo día límite | A tiempo |
| Ejecutada con lectura del servicio por encima de la meta | Tarde |
| Cumple la meta de uso pero llegó tarde por fecha | Tarde |
| Orden con meta de uso y ejecución sin lectura registrada | Se evalúa solo la fecha |
| Hallazgo (sin fecha ni meta) validado | No entra en el porcentaje |
| Sin órdenes validadas con fecha o meta | Porcentaje «—» (no 0 %) y sin promedios inventados |
| Orden creada con fecha futura | Edad 0 (nunca negativa) |

### Límites conocidos

- La fecha de ejecución la escribe quien ejecuta; el sistema no la audita contra otra fuente.
- «Creadas» y «Cerradas» usan el día en UTC como límite inferior del período: una orden creada en la noche del primer día puede
  caer un día antes o después.
- Las meta de uso se evalúan con la lectura **actual** del equipo, no con la histórica.

## Pruebas

- `tests/indicators.test.ts`: 11 pruebas de las reglas (casos límite de arriba y un ejemplo completo).
- `tests/indicators.integration.mjs`: arma un laboratorio con cifras previstas de antemano (5 pendientes, 1 por validar, 3 vencidos,
  1 plan sin orden, 50 % a tiempo, acumulado de 6, creadas 9 / cerradas 3) y comprueba servidor, filtros, permisos y aislamiento.
  Se ejecuta con el servidor local en marcha: `node tests/indicators.integration.mjs`.
