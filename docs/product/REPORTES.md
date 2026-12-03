# Reportes para auditoría

Segundo punto del segundo MVP. Documentos que suele pedir un auditor (ISO/IEC 17025 y auditorías internas), listos para imprimir o
guardar como PDF desde el navegador.

## Dónde están

Menú lateral → **Reportes**. Se elige el reporte, los filtros y «Generar reporte». Se abre en una pestaña nueva con una barra para
elegir **papel (carta, oficio o A4)** y **orientación**, y el botón «Imprimir o guardar como PDF». Todos los roles pueden
generarlos (solo leen datos).

| Reporte | Qué muestra | Filtros |
|---|---|---|
| **Inventario de equipos** | Listado maestro: código, equipo, tipo, ubicación, fabricante/modelo/serie, disponibilidad, próximo mantenimiento, estado de calibración y próxima, última intervención validada. Resumen arriba. | Ubicación, tipo, incluir desactivados |
| **Programa de mantenimiento y calibración** | Cronograma mes a mes de los próximos 3, 6 o 12 meses, con lo vencido al inicio, los planes por horas/ciclos (con lo que falta) y los planes sin fecha base. | Meses, ubicación, tipo |
| **Cumplimiento del período** | Indicadores (los mismos de la vista Indicadores, más calibración al día), trabajos validados con «a tiempo» / «tarde», quién ejecutó y quién validó, órdenes vencidas hoy y **la fórmula de cada número**. | Período (30/90/365 días), ubicación, tipo |
| **Calibraciones y verificaciones** | Estado metrológico de cada equipo (los problemas primero, con la evaluación del impacto si fue no conforme) y los certificados del período con proveedor, puntos, resultado y validación. | Período, ubicación, tipo |
| **Fallas y confiabilidad** | Fallas del período con tiempo entre fallas, tiempo de reparación, disponibilidad, rankings por modo, causa y equipo, y la criticidad de cada equipo (ver `CRITICIDAD_Y_FALLAS.md`). | Período, ubicación, tipo |
| **Hoja de vida** | La de siempre, ahora con la misma barra de papel y pie de página. Se elige el equipo en la misma vista. | Equipo |

## Formato

- Encabezado con el símbolo, el nombre del reporte, la organización y el laboratorio, y una línea con el período y los filtros.
- **Pie en cada hoja:** «Mantis-IA · laboratorio · reporte · fecha de generación» a la izquierda y **«Página X de Y»** a la derecha.
- Las filas con problemas (vencido, no conforme, fuera de servicio, tarde) se marcan con una franja roja a la izquierda.
- El inventario, el cumplimiento y las calibraciones salen en horizontal por defecto; el programa y la hoja de vida, en vertical.
  La preferencia de papel se recuerda en ese navegador.

## Trazabilidad

Cada reporte generado queda en el historial del laboratorio (acción `report.generated`) con **quién, cuándo y con qué filtros**. La
vista Reportes muestra los 10 más recientes. Así se puede demostrar de dónde salió un papel impreso.

## Reglas del programa (cronograma)

- La primera fecha de cada plan es su **vencimiento registrado**; las siguientes son **proyecciones** suponiendo que cada trabajo se
  hace a tiempo (se marcan «Proyectada»).
- Plan vencido: aparece en «Vencidos al día de hoy» y se proyecta desde hoy (si reprograma desde la ejecución) o con su misma
  cadencia (calendario fijo).
- «Lo que ocurra primero»: se programa por fecha con la nota «o antes, si se alcanza la meta de uso».
- Planes por uso: no tienen fecha; van en una tabla aparte con la meta, la lectura actual y lo que falta.

## Pruebas

- `tests/reports.test.ts`: filtros, suma de meses, proyección del cronograma (real, proyectada, vencida, calendario fijo, por uso,
  sin fecha, tope) y texto del pie.
- `tests/reports.integration.mjs`: permisos (observador sí, sin sesión no), aislamiento entre laboratorios, filtros, inventario con
  desactivados, programa, cumplimiento con una orden tarde validada por otra persona, calibraciones y registro de reportes generados.
- Revisión impresa: se imprimieron los cinco documentos a PDF con Edge y se revisaron pie, numeración, papel carta y cortes de página.

## Fuera de alcance por ahora

- Envío automático por correo y firma digital (para ver con los técnicos en febrero).
- Exportar a Excel (los listados de órdenes ya se exportan en CSV desde Mi trabajo e Historial).
