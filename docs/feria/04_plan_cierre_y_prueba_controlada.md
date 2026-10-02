# Cierre y evaluación controlada de Mantis

Fecha: 23 de septiembre de 2026. Propuesta de trabajo para la feria.

## Alcance y evidencia

El estudio compara consulta y registro de mantenimiento con Office y Mantis. Emplea datos sintéticos declarados y participantes reales. No evalúa la condición física de máquinas, diagnósticos ni reducción de averías. No depende del acceso al historial institucional.

La IA aún no está integrada ni evaluada. No se incluye como condición del experimento principal. Una eventual demostración adicional debe identificarse y evaluarse por separado.

## Preparación

1. Preparar dos escenarios equivalentes A y B con doce activos cada uno: uno vencido y once vigentes con distintos márgenes. Etiquetar todos los archivos como sintéticos.
2. Usar en ambos medios los mismos campos, información, fuentes y respuestas correctas. Office debe permitir buscar y guardar de forma razonable, sin dificultades artificiales.
3. Escenario A: compresor a 2.547 h; último servicio 2.000 h; intervalo 500 h. Servicio ejecutado a 2.500 h. Respuesta: 47 h de retraso inicial; próximo servicio 3.000 h; 453 h restantes después del registro.
4. Escenario B: equipo a 1.840 h; último servicio 1.500 h; intervalo 300 h. Servicio ejecutado a 1.800 h. Respuesta: 40 h de retraso inicial; próximo servicio 2.100 h; 260 h restantes después del registro.
5. Completar antes del piloto los otros activos, responsables ficticios, órdenes y textos de intervención. No inventar manuales de fabricante como si fueran fuentes reales.
6. Solicitar a un docente o técnico la revisión del caso si está disponible; registrar únicamente la revisión que efectivamente ocurra.

## Participación y procedimiento

Meta logística: piloto con 3 personas y prueba exploratoria con 8–12 participantes distintos del piloto, según disponibilidad. Este tamaño no garantiza potencia estadística ni representatividad. Registrar la muestra realmente obtenida y justificarla como muestra por conveniencia.

Pueden participar estudiantes con manejo básico de computador; registrar experiencia previa con mantenimiento y Office. La conclusión se limita a ese perfil. Participación voluntaria, explicación del propósito, posibilidad de retirarse y códigos anónimos. Confirmar requisitos institucionales aplicables antes de reclutar. Fotografías solo con autorización.

Dar a todos la misma introducción breve al horómetro, intervalo, último servicio y fuente; ofrecer práctica equivalente en ambos medios con un tercer ejemplo. Durante tareas evaluadas no dar pistas. Registrar ayuda o interrupciones.

Distribuir equilibradamente las secuencias: Office A → Mantis B; Mantis B → Office A; Office B → Mantis A; Mantis A → Office B. Asignar el orden antes de medir y conservarlo. Esto reduce el aprendizaje de respuestas idénticas y equilibra escenario y orden.

Tareas por método: identificar el activo vencido y justificarlo; registrar la intervención entregada; consultar horas, responsable y fuente del registro. Medir desde que se presenta cada instrucción hasta la respuesta final. Límite propuesto de 5 minutos por tarea, confirmado en piloto y fijado antes de la prueba definitiva. Registrar tareas incompletas y tiempos agotados, sin tratarlas como tareas exitosas.

Restaurar únicamente el entorno de prueba entre participantes. Conservar los respaldos de cada sesión. Congelar versión, instrucciones y criterios después del piloto; si hay un error que obliga a cambiar el software, documentar y revisar la comparabilidad de las sesiones.

## Diez comprobaciones observables por método

1. Activo prioritario correcto.
2. Justificación y horas de retraso correctas.
3. Registro asociado al activo correcto.
4. Horas reales de ejecución correctas.
5. Técnico transcrito correctamente.
6. Tarea y trabajo registrado coherentes con la instrucción.
7. Fuente transcrita correctamente.
8. Próximo servicio correcto.
9. Horómetro actual conservado.
10. Recupera correctamente horas, técnico y fuente desde el historial.

Cada criterio vale 0 o 1. Campos correctos / 10 × 100 se denomina porcentaje de aciertos, no mera completitud. Registrar separadamente los campos omitidos y los incorrectos. No contar dos veces el mismo error dentro de un criterio. La comprobación 10 requiere recuperar los tres datos.

Datos por sesión: código, perfil, secuencia, escenario, método, tiempo por tarea, tarea completada, diez criterios, omisiones, errores, facilidad de 1 a 5 e incidencias. No rellenar resultados antes de observarlos.

## Análisis y entregables

Comparar cada participante consigo mismo. Mostrar diferencias de tiempo, aciertos y finalización; informar mediana, dispersión y número de participantes. Conservar resultados desfavorables. No mezclar piloto con prueba definitiva. No inferir mejora de seguridad o confiabilidad física.

Objetivo de calendario: 24–25 cierre técnico y materiales; 26 piloto; 27–29 prueba; 30 de septiembre–2 de octubre análisis; 3–5 informe y póster; 6–7 video; 8 revisión; 9 envío final, sujeto a aclaración administrativa.

Según la respuesta de la organización compartida por el usuario: entrega máxima 10 de octubre a las 18:00, informe único según guía, póster digital con QR y video; no se pueden reemplazar los archivos una vez enviados. Sigue pendiente aclarar el formulario que solicita video frente al cierre ordinario del 26 de septiembre. No enviar enlaces provisionales.

## Pendientes técnicos concretos

- Comprobar en interfaz continuación de borradores RCM, persistencia tras recarga y ausencia de duplicados.
- Comprobar respaldo/restauración y correcciones auditadas en un entorno de datos desechables.
- Ensayar la resolución y el computador de exposición y el arranque local.
- Guardar versión identificable en Git y sincronizar con el repositorio autorizado.
- Decidir e integrar, si procede, la función IA documental con acceso real al proveedor y evaluación propia antes de anunciarla como disponible.

Las pruebas de código no sustituyen estas comprobaciones ni la evaluación con participantes.
