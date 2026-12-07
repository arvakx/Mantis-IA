# Publicar Mantis-IA con Codex (Sites)

Para: Gabo. Todo el código está en GitHub (`https://github.com/arvakx/Mantis-IA`, rama `main`). Codex es quien publica en Sites, porque
es la única herramienta con acceso a ese alojamiento. Esta guía explica qué pedirle, qué debe comprobar y cómo verificar tú el resultado.

## Actualizaciones después de la primera publicación (diciembre 2026)

La primera publicación (con 0004–0006) ya está hecha. Desde entonces se agregó:

| Cambio | ¿Migración? |
|---|---|
| Fotos de evidencia hasta 10 MB (antes el servidor cortaba en 1 MB). Cambio en `next.config.ts`. | No |
| Tyx sin caja ni fondo en todo el software. | No |
| **Calibraciones y verificaciones** (ver `CALIBRACIONES.md`). | **Sí: `0007_calibraciones.sql`** |
| Reportes para auditoría en PDF (ver `REPORTES.md`). | No |
| **Criticidad de equipos y registro de fallas** (ver `CRITICIDAD_Y_FALLAS.md`). | **Sí: `0008_criticidad_y_fallas.sql`** |
| Números con coma decimal. | No |
| Calendario del mes y etiquetas de equipo imprimibles (ver `CALENDARIO_Y_ETIQUETAS.md`). | No |

Mensaje corto para Codex en cada actualización:

> Hola Codex. Publica la última versión de la rama `main` de https://github.com/arvakx/Mantis-IA **en el mismo sitio de Sites** (misma dirección, sin borrar ni reiniciar la base de datos ni los archivos). Hay migraciones nuevas en `drizzle/` que todavía no están aplicadas: aplica **solo las que falten**, en orden y una sola vez (la última es `0008_criticidad_y_fallas.sql`; solo agregan tablas y columnas con valor por defecto, no modifican datos existentes; está probada con `node scripts/drill/migration-upgrade.mjs`). Antes de publicar corre `npm install`, `npm run lint`, `npm test` y `npm run build`. Después corre `node scripts/smoke-test.mjs <dirección>` y pégame la salida. Si algo falla, detente y cuéntame; no inventes que salió bien. Dime al final qué migraciones aplicaste y el número de versión publicada.

## Lo que ya está comprobado desde el lado del código

- Compila para Cloudflare Workers (`npm run build`); el simulacro `wrangler deploy --dry-run` arma el servidor y reconoce la base `DB` y el almacén `BUCKET`.
- **Actualizar una base con datos viejos funciona:** `node scripts/drill/migration-upgrade.mjs` arma una base como la publicada en noviembre (migraciones 0000–0003) con datos reales de esa época, aplica las nuevas (0004–0006) y comprueba que **no cambia ni se pierde ninguna fila** y que los planes y órdenes viejos quedan convertidos a «versión 1».
- 113 pruebas unitarias, 7 de integración, lint y tipos limpios.
- La web pública tiene el registro abierto; se añadió un límite de 10 cuentas por conexión cada 15 minutos.

## Qué hacer, en 3 pasos

1. **Confirma que todo está en GitHub** (ya lo dejé así). Si el repositorio es privado, Codex necesita acceso a él desde su conexión de GitHub.
2. **Abre Codex y pégale el mensaje de abajo.** Si Codex pide elegir carpeta, que sea una copia nueva del repositorio (explicado en el mensaje).
3. **Cuando Codex termine, verifica tú:** abre la dirección que te dé, y en una terminal de tu computador corre (cambia la dirección):

```powershell
node scripts/smoke-test.mjs https://TU-DIRECCION
node scripts/smoke-test.mjs https://TU-DIRECCION --completo --confirmo-datos-de-prueba
```

La primera revisa lo básico sin crear nada. La segunda crea **una cuenta y un laboratorio de prueba marcados «SMOKE»** y recorre todo el flujo (registro, equipo, plan, nueva versión, orden, foto, ejecución, validación, indicadores, hoja de vida, cambio de contraseña). Esos datos de prueba quedan en la base pública.

## Mensaje para pegar en Codex

> Hola Codex. Necesito que publiques la versión nueva de Mantis-IA **en el mismo sitio de Sites que ya existe** (mismo proyecto; la identificación está en `.openai/hosting.json` y la dirección actual es https://mantis.juancalderonx.chatgpt.site). Mantén la misma dirección y **no borres ni reinicies la base de datos ni los archivos existentes**.
>
> **De dónde sale el código.** El código completo y actualizado está en https://github.com/arvakx/Mantis-IA, rama `main`. Tu carpeta local `C:\Users\gabri\Documents\ChatGPT\Mantis-IA` tiene trabajo sin guardar que ya quedó incluido y superado en GitHub. No lo borres: clona el repositorio en una carpeta nueva (o haz primero una copia de la carpeta actual) y publica desde la copia actualizada, conservando el mismo proyecto de Sites.
>
> **Qué cambió.** Es una versión grande: planes con versiones y listas de verificación, indicadores, avisos por correo (en una bandeja), recuperar contraseña, hoja de vida del equipo, y la identidad visual nueva. Hay **tres migraciones nuevas en `drizzle/`**: `0004_versiones_de_plan.sql`, `0005_avisos_por_correo.sql` y `0006_recuperar_contrasena.sql` (formato drizzle-kit, separadas por `--> statement-breakpoint`). Aplícalas **en ese orden y una sola vez**, con el mismo mecanismo con el que se aplicaron las anteriores (0000 a 0003). La 0004 convierte los planes y órdenes existentes en «versión 1» sin perder datos; está probada con `node scripts/drill/migration-upgrade.mjs`.
>
> **Antes de publicar:** 1) si la plataforma permite exportar o respaldar la base de datos actual, hazlo y dime cómo; si no se puede, dímelo. 2) Ejecuta `npm install`, `npm run lint`, `npm test` y `npm run build`, y repórtame el resultado.
>
> **Variables de entorno:** no hace falta ninguna. No configures `MAIL_PROVIDER` ni claves de correo: los avisos quedan guardados en espera y eso es lo esperado por ahora. Si Sites permite programar una tarea diaria, **no la configures todavía**; solo dime si existe esa posibilidad.
>
> **Después de publicar:** corre `node scripts/smoke-test.mjs <la-dirección-publicada>` y luego `node scripts/smoke-test.mjs <la-dirección-publicada> --completo --confirmo-datos-de-prueba`, y pégame las salidas completas. Confirma también que se puede subir una foto (evidencia) y descargarla.
>
> **Reglas:** si algo falla, **detente y cuéntame qué pasó**; no inventes que salió bien. No modifiques código de la aplicación sin avisarme. No hagas `git push --force`. No subas claves ni archivos `.env`. Al terminar dime: la dirección, el número de versión publicada, las migraciones aplicadas, y si es posible volver a la versión anterior (la 35).

## Qué debes revisar cuando Codex responda

- **La dirección y la versión** que reporta (la anterior era la 35).
- **Migraciones:** que diga explícitamente que aplicó 0004, 0005 y 0006. Si dice que no las aplicó o no está seguro, la web puede fallar al guardar: pídele que las aplique antes de seguir.
- **Las dos salidas del smoke test** sin ningún «FALLA».
- **A ojo:** entra a la dirección. Debes ver el ingreso con el símbolo y Tyx. Con la cuenta de prueba de siempre, revisa Mi trabajo, Planificación e Indicadores.
- **Si algo se rompió:** pregúntale a Codex si puede restaurar la versión anterior y envíame su respuesta.

## Lo que este despliegue NO resuelve

- **Correo real:** sigue sin servicio de correo; «olvidé mi contraseña» no enviará mensajes y los avisos quedarán en espera. El responsable puede entregar un código de restablecimiento desde «Equipo y accesos».
- **Resumen diario de vencidos:** solo se genera si alguien lo prepara a mano desde «Equipo y accesos» o si se programa una llamada diaria (depende de lo que permita Sites).
- **Respaldos y prueba de carga reales:** dependen de lo que ofrezca Sites para exportar la base y los archivos. Lo ensayado fue en un entorno simulado.
- **La prueba con técnicos:** ya pueden usar sus celulares con la dirección pública. Sigue la guía `PRUEBA_CON_TECNICOS.md` (con las tareas desde el celular el tiempo puede variar).
- **Datos:** todos los datos de la web pública son de prueba. No cargues información real de clientes hasta tener respaldos probados.
