# Calibraciones y verificaciones

Primer punto del segundo MVP. Cubre lo que pide la ISO/IEC 17025 sobre equipos (6.4) y trazabilidad metrológica (6.5):
saber qué equipos requieren calibración, cuándo vence cada una, con qué certificado se hizo, si el resultado fue conforme y qué
pasó cuando no lo fue.

## Cómo se usa

1. **Marcar el equipo.** Al registrar o editar un equipo: casilla «Requiere calibración o verificación metrológica». Crear un plan
   de calibración o verificación marca el equipo automáticamente.
2. **Crear el plan.** Desde el equipo, «Plan o calibración» y elegir el tipo:
   - **Calibración**: la hace un laboratorio externo y entrega un certificado. Avisa con 30 días de anticipación por defecto.
   - **Verificación intermedia**: comprobación interna entre calibraciones (patrón o material de referencia).
   - **Mantenimiento**: lo de siempre.
   El tipo no cambia después de creado. Todo lo demás de los planes sigue igual: versiones, listas de verificación, copiar a otros
   equipos, avisos por correo, órdenes.
3. **Cerrar la orden.** Además de lo normal, la orden pide:
   - laboratorio que calibró y su acreditación (opcional), número y fecha del certificado (obligatorios en una calibración);
   - **el certificado en PDF** adjunto (obligatorio en una calibración; en una verificación basta cualquier evidencia);
   - los **puntos medidos**: nominal, error (con signo), incertidumbre expandida U y tolerancia, con su unidad;
   - si el equipo fue ajustado.
4. **Mantis decide el resultado** con la regla de abajo y lo muestra en vivo mientras se escribe. Con puntos registrados el
   resultado no se puede cambiar a mano. Sin puntos (verificación cualitativa) quien registra elige «Conforme» o «No conforme».
5. **Si es no conforme:** hay que escribir la **evaluación del impacto** (qué ensayos pudieron verse afectados y qué se hará) y, al
   enviar, el equipo pasa **automáticamente a «Fuera de servicio»** con una nota que cita la orden. Volver a ponerlo en servicio es
   una decisión del responsable («Actualizar estado»). El cambio queda en el historial como automático.
6. **El responsable valida** como cualquier orden (quien ejecutó no valida). Al validar, el plan se reprograma desde la fecha de
   ejecución. Si la devuelve, el resultado deja de contar hasta que se corrija; al reenviar se reemplaza el registro (no se duplica)
   y la versión anterior queda en el historial de la orden.

## Regla de decisión

> Conforme si en cada punto **|error| + U ≤ tolerancia** (error máximo permitido). Un solo punto fuera hace no conforme todo el
> resultado.

Es la regla de aceptación con banda de guarda igual a la incertidumbre (ILAC-G8): un equipo solo se declara conforme cuando, aun
sumando la incertidumbre, el error queda dentro de la tolerancia. Es la opción conservadora. La regla se guarda con cada registro, así
que si en el futuro cambia, los registros viejos siguen mostrando con cuál se decidieron.

Ejemplo (balanza, tolerancia ±0,0005 g): error 0,0004 g con U = 0,0002 g → 0,0006 > 0,0005 → **no conforme**, aunque el error solo
cabría.

Los números aceptan coma o punto decimal.

## Estado metrológico del equipo

Se muestra en la lista de equipos, en la ficha del equipo y en la hoja de vida:

| Estado | Cuándo |
|---|---|
| Calibración no conforme | El último resultado registrado (pendiente de validar o validado) fue no conforme. Manda sobre todo lo demás. |
| Calibración vencida | Algún plan activo de calibración o verificación está vencido. |
| Calibración sin fecha base | Algún plan no tiene fecha del último servicio. |
| Calibración próxima a vencer | Dentro de los días de aviso del plan. |
| Calibración vigente | Todos sus planes al día y último resultado conforme (o ninguno aún). |
| Sin plan de calibración | Marcado «requiere calibración» pero sin planes activos. |

## Dónde se ve

- **Equipos:** etiqueta bajo la disponibilidad.
- **Ficha del equipo:** etiqueta con la próxima fecha.
- **Planificación:** etiqueta «Calibración» o «Verificación intermedia» delante del nombre.
- **Orden:** formulario del certificado; al cerrarla, tabla de puntos con el resultado de cada uno.
- **Hoja de vida:** «Control metrológico» en la identificación y una sección con cada certificado, sus puntos, quién registró,
  quién validó y la evaluación del impacto.
- **Indicadores:** «Calibración al día» (fórmula en `INDICADORES.md`).
- **Avisos por correo:** los planes vencidos de calibración aparecen con el prefijo «Calibración:».

## Datos

Migración `0007_calibraciones.sql`: columna `assets.requires_calibration`, columna `preventive_plans.kind` (los planes existentes
quedan como «Mantenimiento») y tabla `calibration_records` (una fila por orden). No modifica datos existentes; está cubierta por
`scripts/drill/migration-upgrade.mjs`.

## Pruebas

- `tests/calibration.test.ts`: regla de decisión (límite exacto, coma flotante, signo, un punto fuera), validación de puntos y
  estado del equipo.
- `tests/calibration.integration.mjs`: flujo completo contra el servidor local (permisos, PDF obligatorio, certificado, regla que
  no se puede forzar, fuera de servicio automático, devolver y corregir sin duplicar, validar y reprogramar, hoja de vida,
  indicador, verificación cualitativa).

## Fuera de alcance por ahora (para ver con los técnicos en febrero)

- Cálculo de incertidumbre y gráficas de deriva entre calibraciones.
- Lista de proveedores de calibración con su acreditación vigente.
- Elegir otra regla de decisión por equipo (por ejemplo, aceptación simple sin banda de guarda).
- Etiqueta física de calibración (con fecha y próxima calibración) para imprimir.
