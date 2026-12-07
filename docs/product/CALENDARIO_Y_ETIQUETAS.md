# Calendario y etiquetas de equipo

Cuarto punto del segundo MVP. No necesita migración.

## Calendario

Menú lateral → **Calendario**. Muestra el mes de lunes a domingo:

- **Vencidos sin hacer** (arriba, en el mes actual): planes cuya fecha ya pasó, con su orden si existe.
- En cada día, lo que vence ese día y lo que se hizo:
  - **Vencido / Próximo / Al día**: la fecha real de cada plan, con su estado (los mismos de Planificación).
  - **Proyectado** (borde punteado): las fechas siguientes, suponiendo que cada trabajo se hace a tiempo.
  - **Hecho**: trabajos con la ejecución enviada o validada, en su fecha de ejecución (incluye hallazgos).
- Si el plan tiene una orden abierta, la fecha muestra la orden, su estado y a quién está asignada.
- Pulsar un día muestra su lista; cada elemento abre la orden o la ficha del equipo.
- Filtros: tipo de trabajo (mantenimiento, calibración, verificación, hallazgos), ubicación, tipo de equipo y «Solo mis órdenes»
  (activado por defecto para el técnico). Botones de mes anterior, siguiente y «Hoy».
- En el celular (menos de 760 px) se ve como lista por días.
- Un mes pasado muestra solo lo hecho. Los planes por horas o ciclos no tienen fecha y no aparecen (están en el reporte «Programa»).
- Usa la misma proyección que el reporte «Programa de mantenimiento y calibración», así que los dos coinciden.

## Etiquetas de equipo

La ISO/IEC 17025 (6.4.8) pide que el equipo que requiere calibración esté etiquetado para identificar su estado.

- **Una**: en la ficha del equipo → «Imprimir etiqueta».
- **Muchas**: Reportes → «Etiquetas para los equipos», con tamaño, ubicación, tipo y «Solo equipos que requieren calibración».
- **Tamaños:** mediana (7 × 4 cm) y pequeña (5 × 3 cm), en hoja carta, oficio o A4, con línea de corte punteada (sirve en papel
  adhesivo).
- **Contenido:** código QR (abre la ficha del equipo; requiere cuenta del laboratorio), código, nombre y criticidad. Si requiere
  calibración: fecha y número del último certificado, próxima fecha y estado (la pequeña muestra solo la próxima fecha).
- **«NO USAR»** en una franja roja si el equipo está fuera de servicio, desactivado, o con la calibración vencida o no conforme.
- El estado es el del día de impresión: hay que reimprimir la etiqueta después de cada calibración o si el equipo sale de servicio.

## Pruebas

- `tests/calendar.test.ts`: meses, cuadrícula de lunes a domingo, entradas del mes (real, proyectada, con orden, vencidas, hechas),
  meses pasados y futuros, y cuándo una etiqueta dice «NO USAR».
- `tests/calendar-labels.integration.mjs`: calendario con vencidos, proyecciones, filtros, orden abierta y trabajo hecho; etiquetas
  con estado de calibración, «NO USAR», filtros, una sola y aislamiento entre laboratorios.
- Revisión: etiquetas impresas a PDF en los dos tamaños; calendario en escritorio y en celular.

## Fuera de alcance por ahora

- Sincronizar con Google Calendar u Outlook.
- Arrastrar fechas en el calendario para reprogramar.
