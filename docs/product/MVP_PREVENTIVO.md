# Mantis — alcance del primer MVP comercial

## Problema que resuelve

Los laboratorios que administran activos con hojas de cálculo necesitan saber qué mantenimiento preventivo corresponde, cuándo vence, quién lo ejecutó y con qué evidencia. La información fragmentada dificulta priorizar, validar y demostrar trazabilidad.

## Propuesta del MVP

Mantis centraliza el **control y cumplimiento del mantenimiento preventivo de equipos de laboratorio**, por uso, calendario o la condición que ocurra primero.

El flujo inicial es:

1. Registrar la organización, el laboratorio y sus responsables.
2. Registrar o importar los activos.
3. Definir un plan preventivo trazable para cada activo.
4. Registrar lecturas del contador de uso.
5. Identificar tareas vigentes, próximas y vencidas.
6. Crear, asignar y ejecutar una orden de trabajo.
7. Adjuntar la evidencia y validar el cierre.
8. Consultar historial, cumplimiento y auditoría.

## Usuarios y permisos

- **Propietario:** administra la organización y todos sus laboratorios.
- **Responsable:** administra activos y planes, asigna trabajo y valida cierres.
- **Técnico:** registra lecturas y ejecuta las órdenes asignadas.
- **Observador:** consulta resultados e informes sin modificar datos.

## Límites deliberados

Esta primera versión no promete diagnóstico físico, mantenimiento predictivo, IA, RCM completo, inventario avanzado de repuestos, IoT ni integración con ERP. Esas funciones solo se evaluarán después de validar el flujo preventivo con un laboratorio real.

## Arquitectura de transición

- La demostración de feria permanece aislada en el navegador y se conserva como entorno de muestra.
- Los registros reales vivirán en una base D1 estructurada por organización y laboratorio.
- Las operaciones reales requerirán identidad y autorización del lado del servidor.
- Los archivos de evidencia usarán almacenamiento de objetos; la tabla de metadatos ya está preparada, pero no se habilitarán cargas públicas antes de proteger el acceso.

## Criterio para iniciar un piloto real

Antes del piloto deben quedar confirmados por el laboratorio: responsables, catálogo mínimo de activos, contador utilizado, frecuencia o criterio preventivo, formato de evidencia, reglas de validación y definición de cumplimiento. El producto puede construirse antes; estas reglas se parametrizan durante la implantación.
