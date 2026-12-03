# Criticidad de equipos y registro de fallas

Tercer punto del segundo MVP. Es la base del RCM: saber **qué equipos importan más** y **cómo fallan**, con datos registrados en el
día a día. El RCM completo (análisis de modos de falla y efectos, tareas por consecuencia) queda para cuando haya meses de fallas
registradas.

## Criticidad (A, B, C)

En la ficha del equipo → «Calificar criticidad» (solo el responsable o el propietario). Tres criterios de 1 a 3, cada uno con la
descripción de cada nivel a la vista:

| Criterio | 1 | 2 | 3 |
|---|---|---|---|
| Impacto en los resultados de ensayo | Ninguno o mínimo | Retrasa ensayos o exige repetirlos | Puede invalidar resultados emitidos |
| Seguridad y ambiente | Sin riesgo apreciable | Riesgo menor y controlado | Lesión, incendio, exposición o derrame peligroso |
| Impacto en la operación | Hay respaldo o se repara en menos de un día | Sin respaldo; días o costo medio | Sin respaldo; semanas o costo alto |

**Regla:** A (crítico) si «Seguridad y ambiente» vale 3 o la suma es 7 o más; B si la suma es 5 o 6; C si es 4 o menos.
La justificación es obligatoria. Cada calificación (y cada cambio) queda en el historial del equipo.

**Efectos:**
- La letra aparece junto al equipo en Equipos, Mi trabajo, la ficha, la hoja de vida, el inventario y el reporte de confiabilidad.
- Una orden nueva (preventiva o hallazgo) de un equipo **A** nunca arranca en prioridad «normal»: sube a «alta». Como Mi trabajo
  ordena por prioridad, lo crítico aparece primero.

## Registro de fallas

- Al cerrar un **hallazgo** es obligatorio registrar la falla. En un **preventivo** es opcional: casilla «Se encontró una falla».
- Datos: **modo de falla** (lista de 10), **causa** (lista de 8), descripción (obligatoria si se elige «Otro»), **cuándo se detuvo**
  y **cuándo volvió a servicio** (hora de Bogotá; vacío si no se detuvo o sigue parado) y si **afectó ensayos** (cuáles).
- Las horas paradas se calculan solas. No se aceptan fechas futuras ni un regreso antes de la parada.
- Si la orden se devuelve para corregir, la falla deja de contar hasta que se reenvíe; al reenviar se reemplaza (no se duplica).

## Indicadores de confiabilidad

En Indicadores (según el período elegido), en la ficha del equipo (12 meses) y en el reporte «Fallas y confiabilidad»:

| Indicador | Fórmula |
|---|---|
| **Fallas** | Fallas con la ejecución enviada o validada cuya fecha de ejecución cae en el período. Las devueltas no cuentan. |
| **Tiempo medio entre fallas** | (equipos activos × días del período) ÷ fallas. Por equipo: días ÷ sus fallas. Aproximación por calendario. Sin fallas: «—». |
| **Tiempo medio de reparación** | horas paradas ÷ fallas con parada registrada. |
| **Disponibilidad** | 1 − horas paradas ÷ (equipos activos × días × 24). Solo paradas por falla registradas. |

Además: los **modos de falla más frecuentes** y los **equipos con más fallas**.

## Reporte «Fallas y confiabilidad»

En Reportes. Resumen, equipos con fallas (con su criticidad), fallas por modo y por causa, detalle de cada falla, equipos sin
calificar y las fórmulas. Mismos filtros que los demás (período, ubicación, tipo).

## Datos

Migración `0008_criticidad_y_fallas.sql`: columnas de criticidad en `assets` (vacías: los equipos quedan «sin calificar») y tabla
`failure_records` (una fila por orden). No modifica datos existentes.

## Pruebas

- `tests/reliability.test.ts`: regla A/B/C, calificaciones, prioridad, validación de la falla (listas, «otro», fechas, ensayos
  afectados), horas en hora de Bogotá, MTBF/MTTR/disponibilidad y rankings.
- `tests/reliability.integration.mjs`: permisos, historial de calificaciones, prioridad alta automática, falla obligatoria en
  hallazgos, devolver y corregir, falla opcional en preventivos, indicadores, ficha, hoja de vida, inventario y reporte.

## Fuera de alcance por ahora (para ver con los técnicos en febrero)

- RCM completo y AMEF (análisis de modos de falla, efectos y criticidad por modo).
- Tiempo entre fallas por horas de uso real (hoy es por calendario).
- Listas de modos y causas propias de cada laboratorio o tipo de equipo.
