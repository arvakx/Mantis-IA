# Respaldo y recuperación de Mantis

## Guardar una copia

En el menú lateral, abre **Respaldo** y pulsa **Descargar respaldo completo**. Comprueba que apareció un archivo `mantis-respaldo-....json` en Descargas. Conserva otra copia fuera del navegador y, antes del experimento, fuera del computador.

Incluye máquinas, lecturas, mantenimientos, casos RCM y referencias documentales con sus revisiones. No incluye PDFs, fotos o archivos originales: el módulo documental conserva referencias, no adjuntos. El JSON no está cifrado y puede contener nombres y notas; no publicarlo en GitHub.

## Restaurar

1. Descarga primero una copia de los datos actuales.
2. Selecciona un respaldo JSON de Mantis, versión 1, de hasta 10 MB.
3. Revisa los conteos. Un archivo incompatible, incompleto o con referencias inválidas se rechaza antes de modificar datos.
4. Escribe **RESTAURAR** y pulsa **Reemplazar con este respaldo**.

La operación reemplaza el conjunto actual: no combina registros. Antes de hacerlo, guarda una copia local del estado anterior. Si no puede guardar esa copia o la restauración, no cambia la interfaz al nuevo conjunto. La opción **Revisar copia anterior a la última restauración** permite revisarla y restaurarla con la misma confirmación. Se conserva una sola copia previa, no una cadena ilimitada de versiones.

## Si ocurre un error

- Error al guardar: aparece un aviso persistente, se oculta la notificación de éxito y se intenta advertir antes de abandonar la página. Descarga los cambios en memoria antes de recargar; no confíes únicamente en la advertencia de cierre del navegador.
- Error al cargar: no se elimina ni sobrescribe la información original. Se muestra una vista demostrativa y se bloquea guardar nuevas operaciones. Usa **Descargar copia original del navegador** para recuperación técnica o restaura un respaldo válido.
- La copia original es un paquete de diagnóstico, no un respaldo importable. Las claves antiguas se conservan intactas. Si la instantánea principal está dañada y se restaura otra, su texto original queda en la copia de recuperación.
- Limpiar los datos del navegador elimina también la copia local de recuperación. Por eso la descarga externa es necesaria.

## Almacenamiento y límites

Se migran las cinco colecciones antiguas a una instantánea única, validando su estructura y recalculando la prioridad preventiva sin elevar estados de validación técnica. No se borran las claves antiguas. La escritura de la instantánea usa una sola clave para evitar estados parcialmente guardados entre colecciones.

No es una base de datos compartida ni un sistema multiusuario. Usar una sola pestaña para editar; trabajar en dos pestañas simultáneamente puede sobrescribir cambios. El almacenamiento sigue perteneciendo al navegador, dispositivo y dirección local utilizados.

## Verificación

Pruebas en `tests/backup.test.ts`: exportación/importación, formato y versión inválidos, identificadores duplicados, vínculos inexistentes, contadores y fechas, recálculo preventivo, copia de cambios en memoria, fallos de cuota en las dos escrituras, conservación de contenido dañado y de claves ajenas.

Se comprobó la ventana y una descarga real, y se volvió a leer el JSON descargado con el validador. No se reemplazaron los datos habituales mediante la interfaz durante la verificación. Las restauraciones y fallos se probaron con almacenamiento simulado.
