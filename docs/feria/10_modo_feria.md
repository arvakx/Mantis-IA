# Recorrido interactivo del stand

Entrada: `/feria`. El tablero principal también incluye un enlace «Probar modo feria».

## Recorrido

La selección pregunta «¿Cuál atenderías primero y por qué?». Las fichas muestran estado, avance del intervalo y horas pendientes. Elegir la bomba o el taladro revela una explicación contextual dentro de la ficha; elegir el compresor conserva su ficha y muestra el cálculo del retraso antes de registrar el servicio.

Después del guardado se comparan dos fichas del mismo compresor: antes y después, con el estado y la programación calculados a partir de las horas introducidas. El horómetro se mantiene idéntico. La ayuda «¿Cómo decide Mantis el color?» explica las reglas usando el umbral real del dominio (15 %); las animaciones respetan la preferencia de movimiento reducido.

1. Abrir `/feria`, leer la introducción y pulsar «Iniciar reto». El cronómetro empieza en ese momento.
2. Comparar tres equipos y elegir COMP-01. Los otros equipos muestran una pista al seleccionarlos.
3. Leer la tarjeta digital: servicio simulado a las 2.500 h, cambio de aceite y revisión de filtro, insumos, evidencia y reinicio del ciclo.
4. Pulsar «Registrar servicio» y completar ocho decisiones guiadas: horas, alias, tipo, tarea, trabajo realizado, insumos, evidencia y reinicio del ciclo.
5. Guardar: próximo servicio a las 3.000 h, 453 h restantes, horómetro conservado en 2.547 h.
6. Abrir «Consultar el registro guardado» para comprobar responsable, tarea, fuente y validez.
7. «Repetir ejercicio» devuelve al inicio. Recargar también inicia una sesión nueva.

El formulario reutiliza el componente y las validaciones de mantenimiento. Las respuestas aparecen como opciones guiadas para que el reto mida identificación y comprensión, no velocidad al escribir. Las horas se validan entre el último servicio y el horómetro actual; si se usa un valor distinto de 2.500 h, el resultado muestra el cálculo correspondiente y propone repetir con el valor de la tarjeta.

## Datos y alcance

- Sesión temporal en memoria del dispositivo, sin escrituras en localStorage, base de datos o resultados experimentales.
- No necesita registro ni cuenta. El enlace «Explorar Mantis completo» conduce a la demostración existente.
- Un servicio simulado no acredita una intervención física. El estado calculado indica situación frente al plan, no condición física.
- Este recorrido abreviado no se compara con los tiempos del experimento anterior.

## Publicación y QR

Publicado en https://mantis.juancalderonx.chatgpt.site/feria. QR PNG/SVG, tarjeta y PDF offline vigente en `kit_acceso/`; paquete `Kit_Mantis_Acceso_y_Respaldo.zip`. Antes de la feria solo falta la comprobación física con datos móviles y el escaneo de la impresión al tamaño final.

## Verificación

Comprobado en navegador: inicio del cronómetro, selección incorrecta con pista, selección del compresor, ocho campos, rechazo de horas superiores al horómetro, guardado, consulta y reinicio. El PDF offline reproduce el mismo recorrido y fue revisado visualmente. Pendiente comprobar con datos móviles y con la conexión de la feria.
