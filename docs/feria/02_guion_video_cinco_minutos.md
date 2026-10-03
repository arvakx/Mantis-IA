# Guion definitivo del video de Mantis

**XIV Feria de Ciencia, Tecnología e Innovación USTA 2026 · «STEAM para la Vida: Innovando para un Futuro Sostenible»**

- **Límite oficial:** 5 minutos. **Duración objetivo:** 4:40–4:45.
- **Estructura:** sigue los 5 bloques que pide la guía de video de la feria: introducción, metodología, resultados, conclusiones y cierre. La demostración va dentro de la metodología.
- **Ritmo:** unas 640 palabras de narración, a unas 140 palabras por minuto. Los tiempos de cada bloque están calculados con ese ritmo; la demostración tiene unos segundos extra para las acciones en pantalla.
- **Link de la app:** https://mantis.juancalderonx.chatgpt.site

---

## 1. Introducción · 0:00–0:40

**Narración**

Hola, soy [nombre], estudiante de Ingeniería Mecánica de la Universidad Santo Tomás, seccional Villavicencio. Les presento Mantis, un prototipo de software para gestionar el mantenimiento preventivo de las máquinas de un laboratorio universitario.

En muchos laboratorios, las horas de uso, los mantenimientos y los manuales quedan repartidos en hojas de cálculo, papeles y carpetas. Así es difícil saber qué máquina atender primero y comprobar qué se le hizo. El objetivo fue evaluar si una plataforma que reúne toda esa información permite hacer las tareas de mantenimiento en menos tiempo y con menos errores que un método basado en Office.

**En pantalla**

- 0:00 Título «Mantis», nombre, programa y logo USTA.
- 0:12 Foto o captura propia de hojas de cálculo y carpetas sueltas.
- 0:28 Centro operativo de Mantis.

## 2. Metodología: la solución · 0:40–1:28

**Narración**

El proyecto integra las cinco áreas STEAM. Desde la ciencia y la ingeniería, partimos del mantenimiento preventivo y del método RCM, que conecta cada tarea con la falla que busca evitar. Con tecnología construimos Mantis como una aplicación web que funciona en computador y en celular. Desde las matemáticas, Mantis calcula un índice preventivo: las horas que faltan para el próximo servicio, divididas entre el intervalo, por cien. Cuando queda el quince por ciento o menos, la máquina pasa a «atención próxima». Y desde el arte, cuidamos el diseño para que la prioridad se entienda de un vistazo. Cada lectura y cada mantenimiento guardan quién los hizo, cuándo y con qué fuente.

**En pantalla**

- Esquema simple de las cinco letras STEAM, cada una con su aporte.
- Inventario de máquinas.
- La fórmula del índice como texto animado.
- Mantis en un celular (captura en 375 px de ancho).

## 3. Metodología: demostración · 1:28–2:25

**Narración**

Veamos un caso. Al abrir Mantis, el compresor aparece primero. Tiene 2.547 horas, su último servicio fue a las 2.000 y el intervalo es de 500. El mantenimiento tocaba a las 2.500 horas, así que está vencido por 47. Aquí se ve el cálculo: el índice queda en cero.

Registramos el servicio hecho a las 2.500 horas, con el técnico y la fuente. Mantis conserva el horómetro actual y programa el siguiente servicio a las 3.000 horas: quedan 453. Todo queda en el historial de la máquina.

Mantis también guía casos de análisis RCM. Su puerta de calidad revisa que el caso esté completo, pero la decisión final siempre la valida una persona.

**En pantalla (grabación de la app, en este orden)**

1. Centro operativo: tarjeta del compresor, «vencido por 47 h».
2. «Abrir máquina» → abrir **«¿Cómo se calcula?»** (muestra (2.500 − 2.547) ÷ 500 × 100 = 0).
3. «Servicio» → horas 2.500, técnico, trabajo y fuente → «Guardar mantenimiento».
4. Resultado: «453 h restantes · Programado a las 3.000 h».
5. «Abrir ficha completa» → pestaña «Historial».
6. «Caso RCM» → mostrar la puerta de calidad unos 5 segundos.

## 4. Metodología: el experimento · 2:25–2:50

**Narración**

Para evaluarlo hicimos una comparación pareada: cada estudiante hizo las mismas tres tareas con archivos de Office y con Mantis. Ubicar la máquina vencida, registrar el mantenimiento y confirmar los datos. Medimos el tiempo de cada tarea y anotamos los errores. Hicimos una prueba piloto con tres participantes y una segunda prueba con cinco, con datos simulados.

**En pantalla**

- Foto propia de un participante con Office y otra con Mantis (sin mostrar caras si no hay autorización).
- Esquema de las tres tareas.

## 5. Resultados e impacto · 2:50–3:45

**Narración**

En la prueba piloto, el tiempo promedio bajó de 116,7 segundos con Office a 68,4 con Mantis: una reducción del 41,3 por ciento. Los tres participantes fueron más rápidos.

En la segunda prueba, bajó de 268,3 a 150,6 segundos: una reducción del 43,9 por ciento. Cuatro de los cinco participantes fueron más rápidos con Mantis; uno fue más lento, y lo mantuvimos en el análisis. La mayor diferencia estuvo en el registro del mantenimiento: 189 segundos con Office frente a 110 con Mantis. Hubo dos errores con Office y uno con Mantis.

Estos resultados son preliminares. Las muestras son pequeñas, los datos fueron simulados y en la segunda prueba todos usaron primero Office, así que parte de la mejora puede deberse a que ya conocían la tarea.

**En pantalla**

- `graficas/resumen_dos_pruebas.png` mientras se narran los promedios.
- `graficas/prueba2_tiempo_por_participante.png` al decir «cuatro de los cinco».
- `graficas/prueba2_tiempo_por_tarea.png` al hablar del registro.
- `graficas/prueba2_errores.png` al hablar de errores.
- Texto fijo abajo: «n = 3 y n = 5 · datos simulados · evidencia preliminar».

## 6. Conclusiones, sostenibilidad y futuro · 3:45–4:30

**Narración**

En las dos pruebas, Mantis redujo en más de un cuarenta por ciento el tiempo para consultar y registrar un mantenimiento. Su aporte es reunir la información, mostrar qué atender primero y dejar evidencia de cada intervención.

Un mantenimiento preventivo a tiempo alarga la vida útil de los equipos, evita fallas y reparaciones costosas y reduce el uso de papel. Por eso Mantis aporta a los Objetivos de Desarrollo Sostenible 9, industria e innovación, y 12, consumo responsable. El siguiente paso es probarlo con los responsables del laboratorio, cargar datos reales y repetir el estudio con más participantes, alternando el orden de los métodos.

**En pantalla**

- Iconos de los ODS 9 y 12.
- Foto del laboratorio, solo con autorización.

## 7. Cierre · 4:30–4:42

**Narración**

Agradezco a [docente asesor] y a los compañeros que participaron en las pruebas. Mantis: información clara para cuidar las máquinas con las que aprendemos.

**En pantalla**

- Logo de Mantis, el link y créditos.

---

## Antes de grabar

- **Usa una ventana de incógnito.** Así Mantis arranca con los datos de demostración limpios: compresor vencido por 47 h.
- **Abre «¿Cómo se calcula?» antes de registrar el servicio.** Después del registro, la fecha estimada aparece como «sin datos» porque el servicio queda con la fecha de hoy.
- **No menciones la fecha estimada exacta.** Cambia con el día en que se abra la app.
- **Graba la pantalla en 1920×1080** si es posible. En Windows: Win + G (Xbox Game Bar) u OBS.
- **Graba la voz aparte,** en un lugar silencioso, y une audio y video al editar.

## Cifras que deben coincidir en video, informe y póster

| Dato | Prueba piloto (n = 3) | Segunda prueba (n = 5) |
|---|---:|---:|
| Promedio Office | 116,66 s | 268,32 s |
| Promedio Mantis | 68,43 s | 150,55 s |
| Reducción promedio | 41,34 % | 43,89 % |
| Más rápidos con Mantis | 3 de 3 | 4 de 5 |
| Registro (Office / Mantis) | — | 189,41 s / 110,20 s |
| Errores (Office / Mantis) | 1 / 0 | 2 / 1 |

## Control antes de publicar

- Dura menos de 5 minutos.
- Las cifras coinciden con la tabla.
- No aparece información personal de los participantes.
- Las capturas muestran datos de demostración identificados como tales.
- El video es público por enlace y el QR del póster abre el video correcto desde otro celular.
