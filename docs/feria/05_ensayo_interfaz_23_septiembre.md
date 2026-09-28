# Ensayo de interfaz del 23 de septiembre

Entorno: localhost:3001, almacenamiento separado de localhost:3000. Se usaron exclusivamente datos de pruebas. No son resultados de participantes.

## Comprobaciones observadas

- Crear un borrador RCM con título y observación: guardado correctamente.
- Abrir Ficha → Casos RCM → Continuar caso: recupera título y observación; máquina no editable.
- Añadir falla funcional y guardar: mismo identificador, avance de 22 a 33 %, sin caso duplicado.
- Recargar y abrir la ficha: permanece la falla funcional, se conserva fecha de creación y se muestra última edición.
- Seleccionar Mantis_A.json desde Respaldo: vista previa indica 3 máquinas y cero lecturas, servicios, casos y documentos.
- Restaurar con confirmación: muestra las tres máquinas y conserva copia anterior para recuperación. Se solicitó además una descarga previa del entorno QA.
- Servicio a 2.500 h con horómetro 2.547 h: último servicio 2.500 h, próximo 3.000 h, margen 453 h; horómetro conservado.
- Registrar una intervención sin reiniciar el ciclo: mantiene el plan anterior.
- Fecha histórica 22/09/2026 09:00: comprobada en un segundo registro de prueba; aparece correctamente en actividad e historial.
- Ficha → Mantenimientos: permite consultar horas, técnico y fuente OT-A-001 de la primera intervención.

## Incidencias de automatización

Un primer intento automatizado de rellenar la fecha no actualizó el valor guardado: quedó la fecha predeterminada. Se repitió la entrada mediante el control accesible, se verificó el valor antes de guardar y el segundo registro conservó la fecha histórica. No se atribuye este incidente al producto sin reproducción manual.

Después de recargar hubo un clic antes de completar la carga que no cambió la vista. Se esperó a observar el estado cargado y la navegación funcionó. No se modificó el código por este incidente.

## Alcance pendiente

Actualización de la continuación: escenario B importado y ejecutado en localhost:3001. Servicio guardado el 22/09/2026 09:00 a 1.800 h; horómetro 1.840 h conservado; próximo servicio 2.100 h (260 h restantes). Historial muestra Alex Prueba, OT-B-001, trabajo e insumos correctos. Recuperación de la copia previa ejecutada desde la interfaz: volvieron las tres máquinas y los dos mantenimientos del escenario A. No se modificó localhost:3000.

Auditoría de correcciones comprobada en interfaz: el intento sin persona que corrige fue bloqueado. Se corrigió el servicio de 2.500 a 2.499 h con autor «Evaluador QA» y motivo explícito de ensayo. No apareció una tercera intervención: quedaron las dos existentes. «Ver correcciones (1)» muestra autor, motivo y las versiones anterior y posterior completas. El horómetro permaneció en 2.547 h y el próximo servicio pasó a 2.999 h. Persistencia del contador corregido comprobada tras recarga.

Se detectó y corrigió un defecto de ordenación: la ficha usaba el orden de inserción para identificar la última intervención, aunque se pueden registrar fechas históricas. Ahora ordena por fecha de ejecución sin modificar el historial original. Verificado en interfaz: «Última: 23/09/2026, 7:50 p. m.» en vez del registro histórico del 22. Añadida prueba de regresión; 28 pruebas pasan, lint y TypeScript sin errores.

Falta abrir los libros en Excel nativo. Las fórmulas de los libros fueron comprobadas previamente con el motor de generación, no en Excel.

Antes del piloto, restaurar de nuevo el escenario inicial. El entorno QA termina esta sesión con registros de comprobación, no listo para cronometrar participantes. localhost:3000 no se modificó.

El kit muestra la orden de tarea 2 en Instrucciones; el evaluador debe evitar mostrarla antes de terminar la tarea 1, pues revela la máquina prioritaria. Preparar instrucciones entregadas por etapas antes de una prueba definitiva.

Guía del moderador creada en output/pdf/Guia_experimento_Mantis.pdf: una página A4, renderizada y revisada visualmente. Incluye guion de participación, introducción, reparto de órdenes, tareas por etapas, cronometraje, preguntas y clave privada. Es un apoyo al protocolo, no sustituye el piloto ni la hoja de criterios C1-C10. No contiene resultados experimentales.

## Preparación integrada A/B (24 de septiembre)

- «Preparar prueba» ya no requiere importar manualmente los archivos Mantis_A.json o Mantis_B.json.
- El moderador elige Prueba A o Prueba B en la misma ventana y ve el activo prioritario antes de confirmar.
- Prueba A restaura tres máquinas, COMP-01 vencido por 47 h y colecciones de actividad vacías.
- Prueba B restaura tres máquinas, COMP-02 vencido por 40 h y colecciones de actividad vacías.
- La preparación conserva la copia recuperable anterior y exige la clave MANTIS para evitar reinicios accidentales.
- El selector A/B fue comprobado visualmente en el entorno aislado localhost:3002. La lógica de ambos escenarios tiene pruebas automáticas independientes; el conjunto completo suma 31 pruebas aprobadas, además de lint, TypeScript y compilación de producción sin errores.
