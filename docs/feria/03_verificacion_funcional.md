# Verificación funcional previa al piloto

Fecha: 19 de septiembre de 2026. Pruebas de interfaz iniciadas el 18 y completadas el 19.

## Alcance y aislamiento

Se utilizó `http://localhost:3001`, con almacenamiento del navegador separado de `http://localhost:3000`. Los registros QA son ficticios y no constituyen evidencia técnica ni resultados del experimento. No se reinició ni alteró el almacenamiento habitual del puerto 3000.

Esta revisión comprueba recorridos seleccionados, no certifica ausencia total de errores ni preparación para uso institucional.

## Recorridos comprobados en la interfaz

| Prueba | Resultado observado |
|---|---|
| Servicio del compresor ejecutado a 2.500 h, horómetro 2.547 h | Guarda el servicio histórico; siguiente a 3.000 h; 453 h restantes; estado Operativa. |
| Recarga tras registrar servicio | Conserva el mantenimiento y los valores después de cargar el almacenamiento local. |
| Lectura a 2.400 h con horómetro previo 2.547 h | El formulario bloquea el retroceso. |
| Lectura a 2.560 h | Guarda +13 h, mantiene último servicio en 2.500 h y próximo en 3.000 h; aparece en actividad. |
| RCM con datos base demostrativos y los siete criterios restantes completos | 78%, borrador; bloquea guardar con confirmación técnica mientras faltan criterios. |
| RCM incompleto sin confirmación técnica | Permite guardarlo como borrador y aparece en actividad. |
| Intentar validar un activo sin fabricante, modelo y desempeño | Bloquea y explica los requisitos faltantes. |
| RCM con nueve criterios y sin aprobación técnica | 100%, Listo para revisión; no se autovalida. Se comprobó el estado, no se guardó ese segundo caso. |
| Registro de referencia documental ficticia | Aparece Pendiente de validación y vinculada al activo. |
| Revisión documental sin responsable ni confirmación | Botón Marcar como vigente deshabilitado. |
| Revisión documental con confirmación y responsable QA | Cambia a Vigente; conserva responsable, nota e historial al recargar. |
| Actualizar nota y reabrir validación | Vuelve a Pendiente y mantiene tres entradas de historial. |
| Búsqueda documental sin coincidencias | Muestra estado vacío explicativo. |
| Registro de activo QA-001 | Aparece en inventario y se encuentra por código; 0 h, próximo servicio a 500 h. |

## Pruebas automáticas

Ejecutar con Bun instalado: `bun run test`.

Archivo: `tests/domain.test.ts`. Doce pruebas de cálculo preventivo y migración documental: vencimiento, servicio histórico, servicio a horas actuales, límites de atención, intervalos distintos, progreso acotado, consistencia de semillas, documentos pendientes y preservación de revisiones existentes.

Resultado: 12 aprobadas, 0 fallidas. `bun run lint` sin errores y `bun run build` completado. Estas pruebas no automatizan los formularios ni sustituyen el piloto con usuarios.

## Ajuste realizado durante la revisión

Los botones de navegación ahora tienen nombre accesible y título aun cuando el diseño compacto oculta su texto. No cambia el diseño ni los registros.

## Pendientes para cerrar la preparación

1. Respaldo y recuperación de registros: actualmente dependen del navegador; no hay base compartida. Antes de usar datos irreemplazables debe existir un procedimiento de copia y restauración comprobado.
2. Ensayo final en el computador y resolución reales de la feria, incluyendo scroll, ejecución del reinicio experimental sobre datos desechables y arranque del servidor. En esta revisión no se ejecutó el borrado del reinicio ni una matriz completa de móviles/navegadores.
3. Piloto del protocolo Office frente a Mantis; corregir únicamente incidencias reales y congelar la versión usada para todos los participantes.
4. Experimento definitivo, revisión técnica de datos y análisis de resultados. No reemplazarlos por los registros QA.
5. Cerrar informe, póster y video con resultados reales, autoría y requisitos institucionales confirmados; comprobar enlace y QR antes de entregar.
6. Guardar una versión identificable del código en GitHub. Esta revisión no realizó publicación ni push.

## Límites que deben explicarse en la feria

- El índice preventivo se calcula con horas actuales, último servicio e intervalo; no diagnostica condición física.
- La prioridad utiliza horas e intervalo preventivo, no predicción de fallas.
- Completitud RCM no garantiza corrección técnica.
- Documentación conserva referencias y nombres de archivo; no es almacenamiento de los archivos originales.
- No se ha conectado ni evaluado un modelo real de IA en estas pruebas.
- No se ha certificado seguridad, operación multiusuario o despliegue institucional.
