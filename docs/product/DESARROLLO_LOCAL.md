# Desarrollo local de Mantis

Todo el trabajo se hace en `localhost`; publicar es un paso aparte (hosting pendiente de decidir).

## Arrancar

```powershell
npm install
npm run dev -- --port 5185
```

La app queda en http://localhost:5185 (login en `/login`, producto en `/product`).
La base de datos local (D1 simulada) vive en `.wrangler/state` y **no se versiona**.

## Preparar o actualizar la base local

Una copia nueva del repositorio tiene la base vacía (error `no such table`). Después de clonar, o cada vez que
aparece una migración nueva en `drizzle/`, aplícalas con un archivo de configuración temporal que apunte a esa carpeta:

```powershell
# wrangler.local.json (fuera del repo) con la base DB y migrations_dir = <ruta>\drizzle
npx wrangler d1 migrations apply DB --local --config <ruta>\wrangler.local.json --persist-to .wrangler/state
```

Contenido de `wrangler.local.json`:

```json
{"name":"mantis-ia","compatibility_date":"2026-09-08","d1_databases":[{"binding":"DB","database_name":"site-creator-d1","database_id":"00000000-0000-4000-8000-000000000000","migrations_dir":"<ruta absoluta>/drizzle"}]}
```

Reinicia el servidor después de migrar.

## Crear una migración

1. Edita `db/schema.ts`.
2. `npx drizzle-kit generate --name <nombre_corto>`.
3. Si hay datos existentes que rellenar, añade el SQL al final del archivo generado (ver `0004_versiones_de_plan.sql`).

## Pruebas

```powershell
npm run lint
npm test                      # unitarias
$env:MANTIS_TEST_URL='http://localhost:5185'
node tests/product-api.integration.mjs     # flujo completo de órdenes (servidor local en marcha)
node tests/plan-versions.integration.mjs   # versionado de planes y listas de verificación
```

Las pruebas de integración crean cuentas y datos sintéticos; solo aceptan `localhost` o `127.0.0.1`.

## Versionado de planes (resumen de reglas)

- Cada edición de un plan crea una versión nueva e inmutable (`plan_versions`) con una nota obligatoria del cambio.
- Cada orden guarda la versión del plan con la que nació y una copia de su lista de verificación.
- Las órdenes abiertas **siguen con su versión**; solo las órdenes nuevas usan la versión nueva.
- El vencimiento ya calculado **no se mueve** al editar la frecuencia; la frecuencia nueva rige desde el siguiente cierre validado.
- Un plan desactivado deja de generar órdenes; su historial se conserva.
- No se puede enviar a revisión sin responder los pasos obligatorios; "no cumple" exige una nota.

## Separación de funciones y equipos (resumen de reglas)

- Quien ejecutó una orden no puede validarla. Excepción: el **Propietario** puede validar la suya con un motivo
  obligatorio, que queda en el historial como "validada por quien la ejecutó". Un Responsable que no es Propietario nunca puede.
- Editar un equipo (código, nombre, tipo, ubicación, fabricante, modelo, serie) usa control de versión para evitar pisar cambios ajenos.
- Un equipo desactivado sale de la lista (casilla "Ver desactivados"), no genera órdenes ni hallazgos y conserva su historial.
  No se puede desactivar con órdenes abiertas. Se puede reactivar.
- Prueba: `node tests/duties-and-assets.integration.mjs`.

## Respaldos, carga y avisos

Ver `docs/product/RESPALDOS_CARGA_Y_AVISOS.md`. Atajos: `npm run drill:backup` y `npm run drill:load`.
Pruebas nuevas: `node tests/notifications.integration.mjs`. Después de añadir la migración 0005 hay que volver a
aplicar las migraciones a la base local (ver arriba).

## Indicadores

Fórmulas y casos límite en `docs/product/INDICADORES.md`. Prueba: `node tests/indicators.integration.mjs`.

## Prueba con técnicos reales

Guía completa en `docs/product/PRUEBA_CON_TECNICOS.md` y hojas para imprimir en `docs/product/prueba-tecnicos/hojas-imprimibles.html`.
Para preparar el laboratorio ficticio: `npm run pilot:prepare` (las claves quedan en `outputs/piloto-credenciales.md`, que git ignora).

## Estado del MVP y pruebas de integración

Resumen de lo construido y de lo pendiente: `docs/product/MVP_ESTADO.md`.
Todas las pruebas de integración juntas (servidor local en marcha, sin `.dev.vars` de correo): `npm run test:integration`.
Si añades migraciones (hoy hasta la 0006), vuelve a aplicarlas a la base local como se explica arriba.
Para ver los correos (avisos y «olvidé mi contraseña») sin servicio real: crea `.dev.vars` con `MAIL_PROVIDER=console` y reinicia; se imprimen en la consola del servidor. Bórralo antes de correr las pruebas de integración.

## Antes y después de publicar

`node scripts/drill/migration-upgrade.mjs` prueba la actualización de una base antigua con datos. `node scripts/smoke-test.mjs <dirección>` comprueba una versión publicada (agrega `--completo --confirmo-datos-de-prueba` para recorrer el flujo entero). Guía completa: `docs/product/DESPLIEGUE_CODEX.md`.
