# Protocolo experimental de Mantis IA

**Versión:** 1.0  
**Fecha:** 17 de septiembre de 2026  
**Objetivo de entrega:** XIV Feria de Ciencia, Tecnología e Innovación USTA 2026

## 1. Pregunta de investigación

¿En qué medida el uso de Mantis mejora el tiempo, la completitud y la precisión de tareas de consulta y registro de mantenimiento, frente a un método convencional basado en archivos de Office?

## 2. Hipótesis

- **H1:** Mantis reduce el tiempo promedio necesario para completar las tareas.
- **H2:** Mantis reduce la cantidad promedio de errores u omisiones.
- **H3:** Mantis aumenta el porcentaje de campos correctamente completados.
- **H4:** Los participantes califican Mantis como más fácil de utilizar.

La prueba no busca demostrar todavía que Mantis predice fallas ni que mejora la confiabilidad física de los equipos.

## 3. Diseño experimental

Se utilizará un diseño pareado: cada participante resolverá las mismas tres tareas con ambos métodos.

- **Método A:** archivos convencionales de Office preparados para la prueba.
- **Método B:** prototipo Mantis.
- Los participantes impares usarán primero Office.
- Los participantes pares usarán primero Mantis.
- La información de cada escenario debe ser equivalente en ambos métodos.
- No se deben dar pistas diferentes entre participantes.

Este orden alternado reduce el efecto de aprendizaje causado por utilizar siempre el mismo método primero.

## 4. Participantes

- **Prueba piloto:** entre 3 y 5 participantes.
- **Prueba definitiva sugerida:** entre 12 y 20 participantes, según disponibilidad.
- Registrar únicamente un código como `P01`, `P02` o `P03`.
- No registrar nombres, documentos de identidad ni información sensible.
- Registrar el perfil general: estudiante, docente, técnico o administrativo.

## 5. Tareas

### Tarea 1. Identificar la prioridad

**Instrucción:** identifica qué máquina requiere atención inmediata y explica por qué.

**Respuesta esperada:** `COMP-01 · Compresor principal`, porque su mantenimiento está vencido por 47 horas.

### Tarea 2. Registrar el mantenimiento

**Instrucción:** registra que el mantenimiento preventivo programado fue realizado a las 2.500 horas, incluyendo responsable, trabajo, evidencia y efecto sobre el ciclo.

**Resultado esperado:** último servicio a 2.500 h, próximo servicio a 3.000 h, estado operativo y 453 h restantes con el horómetro actual en 2.547 h.

### Tarea 3. Consultar la trazabilidad

**Instrucción:** encuentra el registro anterior e informa las horas de ejecución, el técnico y la fuente utilizada.

**Resultado esperado:** los tres datos deben coincidir con el registro creado en la tarea 2.

## 6. Variables registradas

### Variables independientes

- Método utilizado: Office o Mantis.
- Orden de uso: Office primero o Mantis primero.

### Variables dependientes

- Tiempo de cada tarea, en segundos.
- Tiempo total, en segundos.
- Número de errores u omisiones.
- Campos correctos de diez campos evaluados.
- Porcentaje de completitud.
- Finalización correcta: sí o no.
- Facilidad percibida de 1 a 5.

### Definición de error

Cuenta como error cualquiera de los siguientes casos:

- seleccionar una máquina incorrecta;
- confundir horas actuales con horas del servicio;
- calcular incorrectamente el próximo mantenimiento;
- omitir técnico o fuente;
- afirmar que el indicador demostrativo representa salud real;
- no encontrar el registro en el historial;
- registrar un dato contradictorio con el escenario.

## 7. Procedimiento

1. Preparar la misma información en Office y en Mantis.
2. Reiniciar el escenario demostrativo de Mantis antes de cada participante.
3. Asignar un código anónimo al participante.
4. Indicar el método inicial según el orden alternado.
5. Leer las instrucciones sin añadir explicaciones adicionales.
6. Iniciar el cronómetro cuando el participante comienza cada tarea.
7. Detenerlo cuando comunique la respuesta o termine el registro.
8. Registrar tiempo, errores y campos correctos inmediatamente.
9. Restaurar el escenario antes de cambiar de participante.
10. Repetir las mismas tareas con el segundo método.
11. Solicitar la calificación de facilidad de ambos métodos.
12. Anotar incidentes que puedan afectar el resultado, como interrupciones o fallos del equipo.

## 8. Control de sesgos

- Alternar el método inicial.
- Utilizar el mismo computador cuando sea posible.
- Mantener iguales los datos, las instrucciones y el límite de tiempo.
- No ayudar al participante durante una tarea, salvo para resolver un problema técnico externo.
- No modificar los criterios después de comenzar la prueba definitiva.
- Separar los resultados piloto de los resultados definitivos.

## 9. Indicadores

- **Ahorro de tiempo:** tiempo de Office menos tiempo de Mantis.
- **Reducción porcentual:** ahorro de tiempo dividido entre el tiempo de Office.
- **Errores evitados:** errores con Office menos errores con Mantis.
- **Completitud:** campos correctos divididos entre campos evaluados.
- **Diferencia de facilidad:** puntuación de Mantis menos puntuación de Office.

Los resultados negativos deben conservarse. No se deben eliminar participantes porque Mantis haya obtenido un resultado desfavorable.

## 10. Criterios antes de grabar el video

- Ejecutar primero la prueba piloto.
- Confirmar que todos comprenden las instrucciones.
- Verificar que la hoja calcula correctamente los indicadores.
- Registrar cualquier cambio realizado después del piloto.
- Utilizar únicamente los datos de la prueba definitiva en las conclusiones principales.
- Presentar los resultados como evidencia del prototipo, no como prueba de implementación universitaria completa.

## 11. Interpretación

Una reducción de tiempo acompañada de menos errores y mayor completitud apoyaría la utilidad de Mantis para agilizar el proceso de registro y consulta. Si solo mejora una variable, debe explicarse esa diferencia. Una muestra pequeña permite presentar resultados descriptivos del prototipo, pero no justificar conclusiones generales sobre todos los laboratorios de la universidad.
