# Mantis

Prototipo digital para agilizar la gestión y trazabilidad del mantenimiento preventivo de maquinaria.

Mantis busca centralizar la información de las máquinas, automatizar la planificación de mantenimientos y facilitar la interpretación de historiales y documentación técnica. Su propósito es agilizar la identificación de prioridades y la toma de decisiones trazables, sin reemplazar al personal técnico ni afirmar predicciones que no hayan sido validadas.

## Objetivo del proyecto

Evaluar en qué medida una plataforma digital puede mejorar el tiempo y la precisión de tareas de mantenimiento preventivo frente a métodos de registro convencionales basados en hojas de cálculo.

## Alcance inicial

- Registro y consulta de máquinas.
- Seguimiento por fechas y horas de operación.
- Planes y alertas de mantenimiento preventivo.
- Historial de intervenciones y fallas.
- Identificación de máquinas mediante códigos QR.
- Biblioteca de referencias documentales con procedencia y validación trazables.
- Acciones controladas y confirmadas por el usuario.
- Validación experimental pareada: Office frente a Mantis.

## Estado

Primera superficie funcional en desarrollo para la XIV Feria de Ciencia, Tecnología e Innovación USTA 2026.

La versión actual incluye:

- Entrada directa al prototipo para evitar que el acceso distraiga las pruebas científicas.
- Tablero operativo responsivo con lenguaje visual de cabina industrial, métricas gráficas y tres tarjetas visuales de prioridad.
- Métricas del tablero conectadas al inventario: cada tarjeta abre el conjunto correspondiente y la validación se calcula desde los datos, sin porcentajes ficticios.
- Vista independiente de Máquinas con inventario completo, búsqueda por código, nombre, fabricante, modelo o serie, filtros, selección, detalle contextual y acceso al registro de activos.
- Escena industrial original para contextualizar el laboratorio sin representar una máquina real de la USTA.
- Cinco máquinas de demostración y dos escenarios experimentales reproducibles con doce activos cada uno.
- Filtros y ficha central del activo con función, contexto operativo, condición y plan preventivo.
- El indicador visual de condición permanece identificado como demostrativo y no validado; no interviene en la prioridad ni se presenta como diagnóstico.
- Estado visible de la evidencia: datos demostrativos, borradores y campos aún por validar durante el experimento o mediante revisión experta.
- Campos científicos sin respuestas precargadas: los estándares pendientes permanecen vacíos y claramente señalados hasta su validación.
- Registro y edición de activos con identidad técnica de placa —fabricante, modelo y número de serie—, operación, RCM, plan preventivo y fuente.
- Validación protegida: un activo no puede marcarse como validado sin fabricante, modelo, estándar de desempeño y fuente verificable; el número de serie se conserva como opcional cuando no está disponible.
- Modelo de contador trazable: horas actuales, horas del último servicio, intervalo preventivo y próximo servicio calculado automáticamente.
- Estados operativos calculados con el intervalo real y un umbral de atención del 15% antes del próximo servicio.
- Ficha contextual que distingue visualmente entre horas restantes y mantenimiento vencido, mostrando el punto de servicio y el retraso exacto.
- Registro de activos en una superficie completa, legible y adaptable a computador o móvil.
- Persistencia local de máquinas y lecturas para conservar el trabajo al recargar el navegador.
- Registro trazable del horómetro con valor anterior, nueva lectura total, diferencia calculada, fecha, responsable, fuente, observación y estado de validación.
- Historial local de lecturas por máquina y recálculo automático del estado preventivo después de cada actualización.
- Registro de mantenimientos ejecutados con tipo de intervención, fecha, horómetro, técnico, tarea, trabajo realizado, repuestos, hallazgos, fuente y validez del dato.
- Reinicio explícito y controlado del ciclo preventivo: una intervención correctiva o una inspección no alteran automáticamente el próximo servicio.
- Historial de mantenimiento por activo y actividad reciente ordenada cronológicamente a partir de registros reales del prototipo.
- Casos de mantenimiento guiados por la cadena RCM: función, falla funcional, modo, causa, efecto, consecuencia, política, intervalo y fuente.
- Puerta de calidad que separa completitud documental, preparación para revisión y validación por un experto identificado.
- Panel demostrativo de asistencia con respuestas distintas para alertas, inspección e historial, construidas desde la máquina seleccionada y oculto hasta que pueda validarse.
- Acciones reales desde el agente para registrar un servicio o abrir un caso RCM; se eliminó la simulación de tareas guardadas.
- Atajo `Ctrl + K` para abrir y enfocar la búsqueda del inventario, navegación móvil con cierre seguro y controles inactivos fuera de la vista hasta que tengan una función real.
- Reinicio protegido del escenario demostrativo para repetir la exposición desde un estado conocido sin borrar datos accidentalmente.

Los datos incluidos de fábrica son demostrativos. Los activos creados o editados quedan guardados en el navegador del dispositivo; todavía no existe una base de datos compartida. Las siguientes fases incorporarán los datos reales validados del laboratorio, manuales técnicos, análisis RCM y la conexión controlada con el modelo de IA. La autenticación se evaluará más adelante si aporta valor fuera del experimento de feria.

## Desarrollo local

```bash
npm install
npm run dev
```

La aplicación se abre en `http://localhost:3000`.

La documentación de planificación se encuentra en [`docs/`](docs/).
El recorrido reproducible del caso principal está en [`docs/Guion_demo_compresor.md`](docs/Guion_demo_compresor.md).

