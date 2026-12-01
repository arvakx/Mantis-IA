# Guía de prueba con técnicos reales

Para: Gabo (facilitador). Hojas para imprimir: `docs/product/prueba-tecnicos/hojas-imprimibles.html` (ábrelas en el navegador y usa **Imprimir → Guardar como PDF** o imprime directo).

## 1. Qué queremos saber

La pregunta del MVP: **¿un técnico puede registrar, ejecutar y cerrar un trabajo sin depender de nosotros y sin llevar un registro paralelo obligatorio?**

No estamos evaluando a la persona: evaluamos el programa. Si alguien se equivoca o se pierde, el fallo es de Mantis-IA y es justo lo que queremos descubrir.

## 2. Cuántas personas y cuánto tiempo

- **3 a 5 técnicos**, de uno en uno. Con 5 se ven casi todos los problemas; con menos de 3 no se distingue un problema real de una casualidad.
- **35–40 minutos** por técnico (5 de bienvenida, 25 de tareas, 8 de preguntas).
- **Opcional:** 1 o 2 responsables de laboratorio, 20 minutos (sección 8).
- Una sesión a la vez. Haz una prueba tuya completa antes (30 min) para que nada te sorprenda.

## 3. Antes de cada sesión (15 minutos)

1. En una terminal: `npm run dev -- --port 5185`. Abre http://localhost:5185/login.
2. En otra: `npm run pilot:prepare` (crea un laboratorio **ficticio** nuevo con 4 técnicos, 6 equipos, planes con lista de verificación y una orden asignada a cada técnico). Para 5 técnicos: `npm run pilot:prepare -- --technicians 5`.
3. Abre `outputs/piloto-credenciales.md` (git lo ignora): ahí están el correo y la clave de cada técnico y la tuya como responsable. **No lo muestres en pantalla compartida.**
4. Deja **dos ventanas**: una con la sesión del técnico (cerrada, lista para que entre) y otra, en modo incógnito, **con tu sesión de responsable** ya iniciada (la usarás en la tarea 9).
5. Ten a mano **3 fotos de ejemplo** en una carpeta del escritorio (por ejemplo, de una balanza o un equipo cualquiera) para la tarea de evidencia.
6. Imprime las hojas: **tarjetas de tareas** (una por técnico), **hoja del observador** (una por técnico) y **cuestionario** (una por técnico).
7. **Dónde se hace la prueba.** Mientras el sistema no esté publicado, cada técnico trabaja en **tu computador**, con tu supervisión. Cuando esté publicado (`DESPLIEGUE_CODEX.md`), pueden usar **su propio celular** con la dirección pública: es la mejor prueba, porque es como lo usarán de verdad. En ese caso, no uses `npm run pilot:prepare` (solo funciona en tu equipo): crea el laboratorio de práctica con tu cuenta y envía invitaciones desde «Equipo y accesos».

> Cada técnico usa una cuenta distinta y tiene su propia orden, así que las sesiones no se estorban. Si repites la preparación, se crea un laboratorio nuevo y las claves anteriores dejan de servir.

## 4. Cómo conducir la sesión

**Al empezar, di (con tus palabras):**

> «Gracias por ayudarnos. Estamos probando un programa para llevar el mantenimiento de equipos de laboratorio. Lo que probamos es el programa, no a ti: si algo no se entiende, el error es nuestro y es justo lo que queremos encontrar. Los datos son inventados. Voy a pedirte que hagas unas tareas y que **pienses en voz alta**: dime qué buscas, qué te confunde, qué esperabas que pasara. Yo no voy a ayudarte mientras trabajas, aunque te vea dudar; no es que no quiera, es que así vemos cómo le iría a alguien sin mí. Puedes parar cuando quieras. Voy a anotar lo que hagas.»

**Reglas del observador:**

1. **No ayudes ni expliques** mientras trabaja. Si pregunta «¿le doy aquí?», responde: «¿Qué esperarías que pasara?».
2. **Silencio de hasta 30 segundos** antes de dar una pista; casi siempre lo resuelven solos.
3. Pistas, de menos a más (anota el nivel más alto que diste):
   - **Nivel 1**, pista general: «¿Qué estás buscando?» / «Mira de nuevo la pantalla».
   - **Nivel 2**, pista concreta: «Hay una opción arriba que podría servirte».
   - **Nivel 3**, se lo muestras. La tarea cuenta como **no pudo**.
4. **Éxito:** *Solo* = nivel 0. *Con pista* = nivel 1. *No pudo* = nivel 2 o 3, o se rindió.
5. Anota **frases textuales** (lo que dice vale más que tu interpretación) y los **tiempos** (cronómetro del celular).
6. **Incidente crítico:** se pierde un dato, aparece un error que no sabe cómo salir, o cree que quedó guardado algo que no lo está. Anótalo aparte y con hora.
7. No corrijas la lectura que hace de pantallas ni defiendas el diseño. Si critica algo, di «gracias, anótalo» y sigue.

## 5. Las tareas

Léelas **una por una** (o entrégale la tarjeta de esa tarea), no todas juntas. Detalle completo en las hojas imprimibles.

| # | Se le dice | Cuenta como éxito | Qué observar |
|---|---|---|---|
| T1 | «Entra a Mantis-IA con tu correo y tu clave.» | Llega a «Mi trabajo». | ¿Encuentra dónde escribir? ¿Se confunde con registro y login? |
| T2 | «¿Qué trabajo te toca y de qué equipo es?» | Señala su orden y el equipo. | ¿Entiende las tarjetas «Mis pendientes / Mis vencidas»? ¿Sabe qué es «Asignada»? |
| T3 | «Abre ese trabajo, lee qué hay que hacer y empieza.» | Pulsa «Iniciar» y el estado cambia a «En ejecución». | ¿Lee el procedimiento? ¿Encuentra «Iniciar»? |
| T4 | «Haz el trabajo como si lo estuvieras haciendo y marca los pasos de la lista; inventa los valores. En uno de los pasos de sí/no marca que **no cumple** y explica por qué.» | Todos los pasos obligatorios respondidos; «no cumple» con nota. | ¿Entiende cumple / no cumple / no aplica? ¿El campo de medición y su unidad? ¿Sabe por qué pide nota? |
| T5 | «Adjunta una foto de cómo quedó y envía el trabajo a revisión.» | Foto adjunta, estado «Por validar». | ¿Encuentra «Adjuntar»? ¿Sabe qué falta si el botón está apagado? ¿Entiende qué pasa después? |
| T6 | «La centrífuga EQ-P02 marca 1210 horas. Registra esa lectura.» | Lectura guardada. | ¿Encuentra el equipo (Equipos o buscador) y «Registrar lectura»? |
| T7 | «El microscopio EQ-P05 tiene un lente rayado. Déjalo registrado.» | Hallazgo creado. | ¿Piensa en «Reportar hallazgo»? ¿Cuánto tarda? |
| T8 | «¿Cuándo le toca su próximo mantenimiento al autoclave EQ-P04 y qué se hace en él?» | Dice la fecha y lee el procedimiento. | ¿Usa el buscador, Equipos o Planificación? |
| T9 | *(Tú, como responsable, devuelves su orden con el motivo «Falta anotar el valor de la medición».)* «Tu responsable devolvió el trabajo. Mira qué pasó, corrígelo y envíalo otra vez.» | Encuentra el motivo, corrige y reenvía. | ¿Se entera sin que se lo digas? ¿Entiende que ya puede editar? |

**Antes de T9:** cuando el técnico termine T5, entra en tu ventana de responsable, abre su orden y usa **Devolver para corregir** con el motivo indicado. Mientras haces T6–T8 ya habrá tiempo.

## 6. Cierre de la sesión (8 minutos)

1. **Cuestionario** de 6 afirmaciones (1 a 5) que el técnico llena solo.
2. Tres preguntas abiertas, que haces tú en voz alta:
   - «¿Qué fue lo más confuso o lo que más te molestó?»
   - «¿Qué te faltó?»
   - **«Si usaras esto en tu trabajo, ¿seguirías anotando también en papel, Excel o WhatsApp? ¿Qué anotarías y por qué?»** Es la pregunta más importante: ahí vemos si dependen de un registro paralelo.
3. Agradece, y no prometas fechas ni funciones.

## 7. Después de las sesiones: decidir

Pasa los resultados a la **hoja resumen** (tareas × técnicos). Propuesta de criterios para decir que el flujo del técnico está listo; ajústalos si quieres, pero **decídelos antes** de ver los resultados:

| Criterio | Meta |
|---|---|
| T3, T4 y T5 (empezar, hacer la lista, enviar) hechas **solas** | Al menos 4 de cada 5 técnicos |
| Tiempo de T3 + T4 + T5 | Mediana de 10 minutos o menos |
| Incidentes críticos (se pierde o se cree guardado algo que no lo está) | **Cero** |
| «Me sentí seguro de que mi trabajo quedó registrado» (cuestionario) | Promedio de 4 o más |
| Dicen que **seguirían con un registro paralelo obligatorio** | Máximo 1 de cada 5, y solo por algo concreto que se pueda corregir |
| T9 (corregir lo devuelto) | Al menos 4 de cada 5, aunque sea con una pista |

**Clasificar cada problema encontrado:**

- **Bloqueante:** alguien no pudo terminar una tarea del flujo principal (T1–T5, T9).
- **Alto:** necesitó pista de nivel 2 o tardó más del doble de lo esperado.
- **Medio:** dudó o se equivocó, pero salió solo.
- **Bajo:** texto, color o detalle estético.

Regla práctica: **si un mismo problema le pasa a 2 o más técnicos, es del programa**, no de la persona. Los bloqueantes y altos se corrigen primero; después se repite la prueba con 2 técnicos nuevos para confirmar que el arreglo funcionó.

Cuando tengas las hojas llenas, pásamelas (fotos o texto) y yo las consolido: lista priorizada de cambios, qué se arregla primero y estimación.

## 8. Opcional: sesión con el responsable (20 minutos)

Con tu cuenta de responsable (o la de un responsable real, con otra cuenta que le crees). Tareas: **R1** crear una orden desde un plan; **R2** asignarla a un técnico; **R3** abrir una orden «Por validar», revisar lista, evidencia y resumen, y validarla; **R4** cambiar el procedimiento de un plan y explicar qué pasará con las órdenes abiertas; **R5** abrir «Indicadores» y explicar con sus palabras qué significa «Vencidos» y «Terminados a tiempo». Misma regla: no ayudar, anotar frases y tiempos.

## 9. Lo que esta prueba **no** cubre (dilo si preguntan)

- **Es una versión de prueba en tu computador:** todavía no está publicada, no hay acceso desde celulares y no se envían correos reales (los avisos se guardan pero no salen).
- **No hay carga ni respaldos reales:** eso se ensaya cuando exista el hosting definitivo.
- **Todos los datos son ficticios.** No se registran datos personales del técnico más allá de «Técnico 1, 2, 3…». Si quieres grabar pantalla o voz, pide permiso por escrito antes y guarda el archivo solo en tu equipo.
- **Fotos:** adjunta imágenes de ejemplo, no de equipos o documentos reales del laboratorio.

## 10. Si algo falla durante la sesión

- **La página no carga o da error:** reinicia con `npm run dev -- --port 5185`; las cuentas y los datos se conservan.
- **El técnico se bloqueó:** anótalo como incidente crítico, ayúdalo a continuar y sigue; es un resultado valioso, no un fallo de la sesión.
- **Se acabó el tiempo:** saltar tareas está bien; marca «no se hizo» y no cuentes la tarea contra el programa.
