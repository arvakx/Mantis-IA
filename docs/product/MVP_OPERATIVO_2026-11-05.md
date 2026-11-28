# MVP operativo — 5 de noviembre de 2026

Publicado en https://mantis.juancalderonx.chatgpt.site/login, versión 35.
Fuente publicada: 79bd85c2b75d4174c7791c36724f39e0dd383871.

## Alcance implementado

- Mi trabajo, equipos, planificación e historial con búsquedas y paginación en servidor.
- Asignación, inicio, bloqueo, ejecución con evidencia, devolución para corrección y validación de órdenes.
- Equipos con contador opcional y disponibilidad independiente del mantenimiento.
- Planes por calendario, uso o ambos; datos insuficientes y lecturas antiguas visibles.
- Evidencias en almacenamiento de archivos, historial de acciones, permisos por laboratorio e invitaciones.
- Importación de equipos por CSV, exportación y QR por equipo con acceso autenticado.
- Rutas de feria y stand retiradas: HTTP 410, sin redirección al producto.

## Verificación

Compilación y TypeScript correctos; 75 pruebas unitarias aprobadas. Prueba de integración local de permisos, aislamiento de laboratorios, concurrencia, evidencias, revisión de órdenes, fechas de planificación, importación y paginación aprobada. Interfaz revisada en escritorio y móvil.

En producción se verificó login HTTP 200, producto redirigido al login, API sin sesión HTTP 401 y rutas antiguas HTTP 410.

## Límites antes de un piloto

Pendientes: prueba de carga con el volumen real del laboratorio y verificación de recuperación de respaldos. No se ha certificado capacidad para miles de usuarios o registros concurrentes. No incluye funcionamiento sin conexión, integraciones con instrumentos, metrología, diagnóstico con IA ni análisis RCM. El versionado y editor completo de planes queda pendiente. La validación del flujo con técnicos reales sigue siendo necesaria.

El enlace es público; el acceso a datos depende de autenticación y pertenencia al laboratorio. Retirar la ruta del QR no revoca copias descargadas anteriormente ni impide que alguien conozca el dominio público.
