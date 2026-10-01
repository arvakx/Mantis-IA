# Base científica para el informe y el póster de Mantis

Este archivo reúne el contenido que ya puede redactarse sin inventar resultados. Los fragmentos marcados como pendientes deben completarse después del experimento.

## Título de trabajo

**Mantis: plataforma digital para mejorar la trazabilidad del mantenimiento preventivo en laboratorios universitarios**

El título debe confirmarse con el equipo antes de trasladarlo a los documentos oficiales.

## Problema

Los registros de inventario, horómetros, intervenciones y evidencias de mantenimiento pueden quedar distribuidos en hojas de cálculo, documentos y carpetas independientes. Esta fragmentación aumenta el tiempo necesario para consultar el estado de una máquina, dificulta reconstruir quién registró una intervención y favorece omisiones o inconsistencias. Mantis propone centralizar esa información y presentar prioridades calculadas a partir del horómetro, el último servicio y el intervalo preventivo registrado.

## Pregunta de investigación

¿En qué medida el uso de Mantis mejora el tiempo, la completitud y la precisión de tareas de consulta y registro de mantenimiento frente a un método convencional basado en archivos de Office?

## Objetivo general

Evaluar si un prototipo digital de gestión de mantenimiento mejora el tiempo, la completitud y la precisión de tareas de consulta y registro frente a un método convencional basado en archivos de Office.

## Objetivos específicos

- Diseñar un prototipo que centralice inventario, lecturas de horómetro, mantenimientos, documentos y trazabilidad por activo.
- Implementar un flujo reproducible para identificar prioridades, registrar una intervención y consultar su evidencia.
- Comparar Office y Mantis mediante las mismas tareas y con alternancia del método inicial.
- Analizar tiempos, errores, completitud y facilidad percibida sin atribuir al prototipo capacidades predictivas no validadas.

## Hipótesis

- Mantis reducirá el tiempo promedio de las tareas.
- Mantis reducirá errores y omisiones.
- Mantis aumentará el porcentaje de campos correctamente completados.
- Los participantes calificarán Mantis como más fácil de utilizar.

## Alcance

El estudio evalúa la utilidad del prototipo para organizar y consultar información de mantenimiento. No evalúa todavía la confiabilidad física de las máquinas, la predicción de fallas ni una implementación institucional en todos los laboratorios. El índice preventivo se calcula como el porcentaje del intervalo de mantenimiento todavía disponible; no representa un diagnóstico físico.

## Implementación desarrollada

Mantis incluye inventario de máquinas, búsqueda y filtros, horómetros, intervalos preventivos, cálculo del próximo servicio, alertas de mantenimiento, registro de intervenciones, historial, casos RCM guiados, expediente documental y estados de validación. Los registros se conservan localmente en el navegador del prototipo. La decisión técnica permanece bajo responsabilidad humana.

## Metodología lista para adaptar

Se diseñó una comparación pareada. Cada participante resolverá tres tareas equivalentes con archivos de Office y con Mantis: identificar la máquina prioritaria, registrar un mantenimiento y recuperar su trazabilidad. El orden se alternará para reducir el efecto de aprendizaje. Se medirán el tiempo por tarea, los errores, la cantidad de campos correctos, la finalización y la facilidad percibida. La prueba piloto utilizará entre tres y cinco participantes. La muestra definitiva sugerida es de doce a veinte personas, según disponibilidad.

El escenario usa el compresor COMP-01. Su horómetro registra 2.547 horas; el último servicio está declarado a las 2.000 horas y el intervalo preventivo es de 500 horas. Como no existe una intervención registrada a las 2.500 horas, el prototipo muestra 47 horas de retraso. Al documentar correctamente el servicio a las 2.500 horas, el próximo servicio queda programado a las 3.000 horas y restan 453 horas.

## Procesamiento de datos

Para cada método se calcularán el tiempo promedio, el promedio de errores, la completitud promedio y la facilidad promedio. También se calcularán el ahorro de tiempo, la reducción porcentual, los errores evitados y la diferencia de completitud. Los resultados desfavorables se conservarán y el piloto no se mezclará con la prueba definitiva.

## Resultados pendientes

Completar después de la prueba definitiva:

- Número y perfil de participantes: **[PENDIENTE]**.
- Tiempo promedio con Office: **[PENDIENTE]** segundos.
- Tiempo promedio con Mantis: **[PENDIENTE]** segundos.
- Reducción porcentual: **[PENDIENTE]**.
- Errores promedio por método: **[PENDIENTE]**.
- Completitud promedio por método: **[PENDIENTE]**.
- Facilidad promedio por método: **[PENDIENTE]**.
- Incidencias y limitaciones: **[PENDIENTE]**.

## Conclusiones pendientes

No redactar una conclusión causal antes de obtener resultados. La conclusión deberá indicar qué variables mejoraron, cuáles no, el tamaño de la muestra y las limitaciones. Una muestra pequeña permitirá describir el comportamiento del prototipo, pero no generalizar resultados a todos los laboratorios.

## Palabras clave candidatas

Gestión de activos; mantenimiento preventivo; sistemas de información; trazabilidad.

Antes de usarlas, verificar el orden alfabético requerido por la guía Word y evitar repetir expresiones exactas del título en el póster.

## Fuentes pendientes

Se necesitan al menos dos libros o artículos científicos para la introducción del póster. También conviene incluir documentación técnica sobre mantenimiento preventivo, CMMS, trazabilidad y metodología de evaluación de usabilidad. Todas las referencias deben comprobarse y escribirse en APA 7.

## ODS por justificar

El ODS 9 puede considerarse como vínculo principal por la digitalización de procesos e innovación aplicada a infraestructura académica. El ODS 12 solo debe incluirse si los resultados o fuentes permiten justificar una mejor gestión de recursos o vida útil de activos. No afirmar un impacto ambiental medido si el estudio no lo evaluó.
