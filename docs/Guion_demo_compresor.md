# Guion demostrativo: mantenimiento del compresor

Este recorrido presenta una sola historia completa y verificable. Antes de grabar o exponer, usa **Reiniciar escenario** en la parte inferior del menú lateral y confirma la acción.

## Estado inicial esperado

- Activo: `COMP-01 · Compresor principal`.
- Horómetro actual: `2.547 h`.
- Último servicio declarado: `2.000 h`.
- Intervalo preventivo: `500 h`.
- Servicio programado: `2.500 h`.
- Estado: `Vencida`.
- Retraso calculado: `47 h`.
- Próxima tarea: `Cambio de aceite y revisión de filtro`.

La explicación breve es: “Mantis no supone que el servicio programado se realizó. Como no existe una intervención registrada a las 2.500 horas y el equipo ya marca 2.547, lo identifica como vencido por 47 horas”.

## Recorrido principal

1. En **Centro operativo**, señala que el compresor aparece primero por estar vencido.
2. Abre **Registrar servicio**.
3. En horas del servicio escribe `2500`. El horómetro actual permanece en `2547` porque registrar una intervención anterior no hace retroceder el contador.
4. Completa el registro con los siguientes datos demostrativos:
   - Tipo: `Preventivo`.
   - Técnico: `Carlos Pérez`.
   - Tarea: `Cambio de aceite y revisión de filtro`.
   - Trabajo realizado: `Se cambió el aceite, se sustituyó el filtro y se verificó la presión de trabajo sin encontrar fugas externas.`
   - Repuestos: `Aceite ISO VG 46 y filtro de admisión`.
   - Fuente: `Orden demostrativa OT-024 y lista de chequeo`.
   - Observaciones: `Equipo disponible para operación; registro pendiente de validación con evidencia real.`
   - Validez: `Demostrativo · prueba`.
   - Reiniciar ciclo preventivo: activado.
5. Antes de guardar, muestra el resultado anticipado: próximo servicio a las `3.000 h` y estado `Operativa`.
6. Guarda el mantenimiento.
7. Comprueba en la ficha derecha:
   - último servicio `2.500 h`;
   - próximo servicio `3.000 h`;
   - `453 h restantes`;
   - estado `Operativa`.
8. Abre **Actividad reciente** y después la ficha completa para mostrar técnico, evidencia, horas y efecto sobre el ciclo.

## Caso RCM relacionado

El caso RCM sirve para justificar una decisión ante una falla o síntoma; no reemplaza el registro de la intervención anterior.

- Nombre: `Pérdida de presión por restricción en la admisión`.
- Observación: `Durante una prueba demostrativa, el compresor tarda más de lo habitual en alcanzar la presión de trabajo. Al conectar dos equipos neumáticos disminuye la presión disponible y aumenta el tiempo de funcionamiento del motor. No se observan fugas externas ni alarmas activas.`
- Falla funcional: `El compresor no logra suministrar la presión y el caudal requeridos durante la demanda normal del laboratorio.`
- Modo de falla: `Filtro de admisión parcialmente obstruido.`
- Causa: `Acumulación progresiva de polvo y partículas por exposición ambiental y un intervalo insuficiente de inspección.`
- Efecto: `Aumenta el tiempo de carga, disminuye la presión disponible y el motor permanece encendido durante más tiempo.`
- Consecuencias: `Operacional` y `No operacional`.
- Justificación: `Puede retrasar las prácticas, reducir la disponibilidad del equipo y aumentar el consumo energético y el desgaste.`
- Tarea: `Inspeccionar el filtro, medir la diferencia de presión y sustituirlo cuando alcance el límite técnico; después verificar nuevamente presión, tiempo de carga y temperatura.`
- Estrategia: `Por condición`.
- Disparador: `Inspeccionar cada 100 horas y actuar al alcanzar el límite indicado por el fabricante.`
- Fuente: `Manual demostrativo del COMP-01, sección 4.2, orden OT-DEMO-001 y registro de presión de la prueba.`

Mantén el caso como **demostrativo** mientras no exista una fuente real validada por el laboratorio. Que la puerta RCM no llegue a validación total es una fortaleza metodológica: demuestra que Mantis diferencia un formulario completo de una decisión técnicamente comprobada.

## Resultado que debe explicar el video

Mantis centraliza el activo, calcula la prioridad a partir de datos trazables, documenta quién realizó la intervención y conserva su evidencia. El índice preventivo indica cuánto intervalo queda disponible, pero no diagnostica la condición física ni predice fallas. El beneficio evaluado en la feria es la reducción del tiempo y de los errores frente al registro convencional en documentos de Office.
