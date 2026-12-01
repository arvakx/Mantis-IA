# Respaldos, carga y avisos por correo

Resultados de las tareas 3.4 y 3.5 del MVP (27 de noviembre de 2026). Todo se probó en **localhost**: la base D1 y el
almacenamiento R2 son los simulados por wrangler. Lo que se puede afirmar y lo que no está dicho en cada sección.

## 1. Simulacro de respaldo y restauración

```powershell
npm run drill:backup
```

Qué hace (`scripts/drill/backup-drill.mjs`): crea una base y un almacenamiento de origen con datos sintéticos y las
migraciones reales → respalda (volcado SQL + copia de cada archivo con su SHA-256) → simula el desastre abriendo un entorno
**nuevo y vacío** → restaura → verifica.

Resultado (300 equipos, 400 órdenes, 3.212 filas en 18 tablas, 60 evidencias, 6,3 MB de archivos):

| Paso | Resultado |
|---|---|
| Respaldo | 6 s (base 1,2 MB + archivos 6,3 MB) |
| Restauración | 31 s |
| Filas y contenido por tabla | Idénticos en las 18 tablas |
| Relaciones entre tablas | 6 relaciones principales sin referencias rotas |
| Evidencias | 60 de 60 existen en R2 con el mismo SHA-256 que guardó la base |
| Consulta real de la app | Funciona sobre lo restaurado |
| **La verificación detecta daños** | Archivo alterado, archivo perdido y fila borrada: los tres detectados |

**Lo que NO está probado todavía:** el ensayo contra la cuenta real de Cloudflare. Esto prueba el *método* y la verificación;
cuando exista el hosting definitivo hay que repetir los mismos pasos allí (sección siguiente).

### Procedimiento para producción (cuando exista el hosting)

1. **Base de datos (D1):** `npx wrangler d1 export <nombre-de-la-base> --remote --output respaldo-AAAA-MM-DD.sql`.
   D1 también guarda historial de 30 días: `npx wrangler d1 time-travel info <base>` y `... restore <base> --timestamp=<fecha>`.
2. **Archivos (R2):** copiar el bucket a otro lugar fuera de Cloudflare (por ejemplo con `rclone sync` usando el
   endpoint S3 de R2). Guardar junto la lista de control con el SHA-256 de cada archivo.
3. **Dónde guardarlo:** una copia fuera de la misma cuenta (otro proveedor o un disco del laboratorio). Un respaldo en la misma
   cuenta no protege contra perder la cuenta.
4. **Cada cuánto:** diario para la base y los archivos; conservar 30 días. Una vez al mes, **ensayar la restauración** en una
   base de prueba y comprobar con las mismas verificaciones del simulacro.
5. **Restaurar:** crear una base nueva, ejecutar el `.sql` (`wrangler d1 execute <base> --remote --file respaldo.sql`),
   subir los archivos de R2 y verificar que cada fila de `evidence` tenga su archivo con el SHA-256 guardado.

## 2. Prueba de carga

```powershell
npm run dev -- --port 5185          # en una terminal
npm run drill:load                  # en otra (volumen mediano)
node scripts/drill/load-test.mjs --size large
```

Crea un laboratorio de prueba con datos sintéticos de ~2 años, mide, y **borra lo que creó**. Volumen mediano acordado:
300 equipos, 600 planes, 15 usuarios, 5.000 órdenes, 4.692 evidencias, 25.000 eventos de actividad.

| Medida (servidor local) | Mediano (5.000 órdenes) | Grande (24.000 órdenes) |
|---|---|---|
| Pantallas, la más lenta (p95) | 102 ms (historial, página 150) | 175 ms |
| Resto de pantallas (p95) | 40–90 ms | 30–154 ms |
| Exportar historial a CSV | 0,9 s (4.800 filas) | 13,3 s (23.040 filas) |
| Usuarios a la vez durante 20 s | 15 usuarios: p95 881 ms, 0 errores | 60 usuarios: p95 3,5 s, 0 errores |
| Crear una orden con la base llena | 41 ms | 45 ms |

Lectura honesta:

- El volumen mediano queda muy holgado. No hay nada que optimizar hoy.
- **Límites que se ven en el grande:** exportar todo el historial tarda lo que crece con las filas (13 s con 23.000); si el
  laboratorio llega a ese tamaño conviene exportar por rangos de fechas. Con 60 personas haciendo clic sin parar el servidor
  de desarrollo se satura (~22 peticiones por segundo), pero sin errores. 60 personas reales no generan esa carga.
- Las búsquedas de texto recorren la tabla completa (`LIKE '%…%'`); es aceptable hasta decenas de miles de órdenes.
- **No equivale a Cloudflare:** corre contra `vinext dev` (un solo proceso) y una base local sin latencia de red. En
  producción cada consulta a D1 suma red; los números reales serán distintos. Hay que repetir la prueba contra el
  despliegue definitivo. Esta sirve para detectar consultas lentas y errores bajo concurrencia, y no los encontró.

## 3. Avisos por correo

Qué hay:

- **Aviso de asignación:** al asignar una orden se guarda un aviso para la persona asignada. No se envía si se asigna a sí
  misma ni si desactivó sus avisos.
- **Resumen de vencidos:** un correo por persona y por día, solo si hay algo vencido. Propietario y Responsables ven todas las
  órdenes y planes vencidos; los Técnicos, solo sus órdenes; los Observadores no reciben. Repetir el resumen el mismo día no duplica.
- **Preferencia personal:** casilla "Avisos por correo" abajo a la izquierda (todos los roles).
- **Panel del responsable:** en "Equipo y accesos": estado del servicio, conteos, últimos avisos, y botones para preparar el
  resumen y enviar los que están en espera.
- Los avisos se guardan en una bandeja (`notifications`) con clave única. **El envío nunca bloquea ni hace fallar la acción
  del usuario**; un envío fallido queda marcado y se reintenta hasta 5 veces.

### Configurar el envío

Sin configuración, los avisos quedan **en espera** (no se pierden). Variables (en local van en `.dev.vars`, que git ignora):

| Variable | Para qué |
|---|---|
| `MAIL_PROVIDER=console` | Modo de prueba: imprime el correo en la consola del servidor y lo marca enviado. No sale nada de tu computador. |
| `MAIL_PROVIDER=resend` + `RESEND_API_KEY` + `MAIL_FROM` | Envío real con el servicio Resend. **Escrito según su documentación pero NO probado contra el servicio real**: falta una cuenta y un dominio verificado. |
| `CRON_SECRET` (16+ caracteres) | Permite que un programador externo llame `POST /api/product/notifications` con el encabezado `x-cron-secret` para preparar y enviar los resúmenes de todos los laboratorios. Sin esta variable la ruta responde 404. |

**Pendiente (depende del hosting):** programar la llamada diaria (por ejemplo un Cron Trigger de Cloudflare a las 7:00 hora de
Bogotá) y elegir el servicio de correo. «Olvidé mi contraseña» ya está construido y usa el mismo envío de correo (sin pasar por la bandeja, para no guardar el enlace); mientras no haya servicio de correo, el responsable entrega un código desde «Equipo y accesos».

### Pruebas

```powershell
npm test
node tests/notifications.integration.mjs     # con el servidor local en marcha y sin MAIL_PROVIDER
```
