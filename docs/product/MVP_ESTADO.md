# Mantis-IA: estado del MVP (cierre de la fase de software)

Fecha: 1 de diciembre de 2026. Todo lo descrito está en el repositorio y corre en local. **Nada está publicado todavía** (el hosting quedó para después).

## Qué hace el sistema

**Flujo principal.** Laboratorio → equipos (con contador opcional de horas o ciclos) → planes preventivos (por calendario, por uso o lo que ocurra primero) → órdenes de trabajo (asignar → iniciar → lista de verificación y evidencia → enviar a revisión → validar) → el plan se reprograma.

| Área | Qué incluye |
|---|---|
| Acceso y roles | Registro, ingreso, **recuperar contraseña** (por correo y por código entregado por el responsable), **cambiar contraseña**, invitaciones por código, roles Propietario / Responsable / Técnico / Observador, aislamiento entre laboratorios |
| Equipos | Crear, importar por CSV, **editar**, **desactivar y reactivar**, disponibilidad con decisión registrada, lecturas del contador, código QR, **hoja de vida imprimible** |
| Planes | Crear, **editar con versiones inmutables** y nota del cambio, **listas de verificación** (casilla, medición, texto), **copiar a otros equipos**, desactivar y **reactivar**, historial de versiones |
| Órdenes | Asignar, iniciar, bloquear, ejecutar con lista y evidencia (foto o PDF), devolver para corregir, validar, cancelar; cada orden guarda la versión exacta del plan con que nació |
| Control | **Quien ejecuta no valida** (excepción registrada solo para el Propietario), historial de actividad en español, exportación a CSV con estados en español |
| Indicadores | Pendientes, Por validar, Vencidos, Planes vencidos sin orden, Terminados a tiempo, Trabajo acumulado; fórmulas en pantalla (`INDICADORES.md`); el técnico ve sus propios números |
| Avisos | Aviso al asignar y resumen diario de vencidos, en una bandeja con envío desacoplado (`RESPALDOS_CARGA_Y_AVISOS.md`) |
| Marca | Identidad Mantis-IA completa con Tyx (`IDENTIDAD_VISUAL.md`) |

## Cómo se comprobó

- **113 pruebas unitarias** (reglas de planes, listas, indicadores, avisos, contraseñas, etc.).
- **7 pruebas de integración** contra el servidor local (`npm run test:integration`): flujo completo de órdenes, versionado, separación de funciones y equipos, avisos, indicadores con cifras previstas de antemano, recuperación de contraseña y copiado de planes con hoja de vida.
- Lint y tipos sin errores; build correcto; `wrangler deploy --dry-run` arma el servidor y reconoce la base y el almacén.
- **Actualización de una base antigua con datos** (`node scripts/drill/migration-upgrade.mjs`): 10 comprobaciones, sin pérdida ni cambio de datos.
- **Comprobación tras publicar** (`node scripts/smoke-test.mjs <dirección>`): ligera y completa.
- **Respaldo y restauración** ensayados con verificación de contenido y de archivos (`npm run drill:backup`); **prueba de carga** con 5.000 órdenes y con 24.000 (`npm run drill:load`).
- Revisión visual en pantalla de escritorio y móvil, y **contraste de color** (WCAG AA) verificado.
- Comprobado a mano en pantalla: subida de una foto como evidencia, copiado de un plan a 2 equipos y restablecimiento de contraseña con el enlace del correo de prueba.

## Lo que NO es software y sigue pendiente

1. **Publicar:** se hará con Codex (Sites), siguiendo `DESPLIEGUE_CODEX.md`, que incluye el mensaje listo para pegar y cómo verificar el resultado con `scripts/smoke-test.mjs`. La web pública sigue con la versión vieja hasta entonces. La actualización de una base con datos viejos ya está probada (`scripts/drill/migration-upgrade.mjs`). Alternativa más adelante: una cuenta propia de Cloudflare.
2. **Correo real:** hay que elegir el servicio y verificar el dominio. El envío con Resend está escrito pero **no se probó contra el servicio real**; hasta entonces los avisos quedan guardados en espera y «olvidé mi contraseña» no envía nada (queda el código del responsable).
3. **Programar el resumen diario** de vencidos (una llamada diaria a `POST /api/product/notifications`).
4. **Ensayar respaldo, restauración y carga en la cuenta real**: lo hecho prueba el método en un entorno simulado.
5. **Probar con técnicos reales** (guía y hojas listas en `PRUEBA_CON_TECNICOS.md`).

## Límites conocidos del software

- No hay recuperación de acceso del **Propietario** sin correo configurado: ningún otro rol puede restablecerlo (es una decisión de seguridad); en ese caso hay que intervenir en la base.
- La fecha de ejecución la escribe quien ejecuta; las metas de uso se comparan con la lectura **actual** del equipo.
- Las búsquedas de texto recorren la tabla completa: cómodo hasta decenas de miles de órdenes; exportar todo el historial de 23.000 órdenes tarda ~13 s.
- Tyx se muestra a su resolución original (340 × 304 px). Con una versión mayor se vería más nítida.
- No hay funcionamiento sin conexión, integración con instrumentos, ni análisis predictivo: están fuera del MVP a propósito.
- Quedan estilos y código del prototipo anterior (`app/globals.css`, `components/`, varias utilidades en `lib/`) que el producto ya no usa. Limpiarlos es una tarea aparte y sin riesgo para el MVP.

## Para retomar el trabajo en otro computador

Ver `DESARROLLO_LOCAL.md`: instalar, aplicar las migraciones 0000–0006 a la base local y arrancar con `npm run dev -- --port 5185`.
