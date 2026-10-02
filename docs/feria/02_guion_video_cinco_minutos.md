# Guion del video de Mantis

**Límite oficial:** cinco minutos.
**Duración objetivo de edición:** entre 4 min 30 s y 4 min 45 s.
**Ritmo de lectura de referencia:** unas 140 palabras por minuto. La narración completa suma unas 620 palabras (≈ 4 min 30 s); los tiempos de cada sección están calculados con ese ritmo.

Este guion usa los resultados de las dos pruebas realizadas: una prueba piloto con 3 participantes y una segunda prueba con 5 participantes. Las dos se presentan por separado y como evidencia preliminar, no como una validación institucional.

> **Antes de grabar, confirmar dos datos y ajustar las frases marcadas con ⚠:**
> 1. **Orden de los métodos en la segunda prueba.** Por cómo corrió el cronómetro, parece que los cinco participantes usaron primero Office y después Mantis. Si fue así, se mantiene la frase sobre el efecto de aprendizaje. Si el orden se alternó, se reemplaza por «el orden de los métodos se alternó entre participantes».
> 2. **P02.** Su cronómetro de Office se reinició dos veces; se sumaron los tres tramos registrados. Si antes de reiniciar se perdió tiempo, el total de Office de P02 queda subestimado.

---

## 0:00–0:37 · Introducción

**Narración**

En los laboratorios universitarios, la información de las máquinas y de sus mantenimientos suele quedar repartida entre hojas de cálculo, documentos y carpetas. Eso dificulta saber qué atender primero y reconstruir qué se hizo en cada intervención. Mantis es un prototipo de gestión de mantenimiento que reúne en un solo lugar el inventario, los horómetros, las intervenciones y los documentos de cada máquina. El proyecto evalúa si Mantis permite hacer tareas de mantenimiento en menos tiempo y con menos errores que un método basado en Office.

**Visuales**

- Título, autores y universidad.
- Imagen breve de archivos dispersos (captura propia de carpetas y hojas de cálculo).
- Centro operativo de Mantis.

## 0:37–1:18 · Diseño de la solución

**Narración**

Cada máquina tiene una ficha central. La prioridad preventiva se calcula con tres datos trazables: las horas actuales, las horas del último servicio y el intervalo programado. El índice preventivo es el porcentaje del intervalo que todavía está disponible: horas que faltan para el próximo servicio, dividido entre el intervalo, por cien. Cuando queda el quince por ciento o menos, la máquina pasa a «atención próxima». Mantis también registra lecturas, intervenciones, responsables, fuentes, documentos y casos de análisis de confiabilidad. El índice no diagnostica la condición física de la máquina ni reemplaza la decisión del técnico.

**Visuales**

- Inventario de activos.
- Ficha del compresor con el desplegable «¿Cómo se calcula?» abierto (muestra la fórmula con los números reales).
- Expediente documental.

## 1:18–2:05 · Metodología

**Narración**

Para evaluar el prototipo se hizo una comparación pareada: cada participante realizó las mismas tres tareas con archivos de Office y con Mantis. Las tareas fueron identificar la máquina con mantenimiento vencido, registrar el mantenimiento y confirmar los datos registrados. Se midió el tiempo de cada tarea con cronómetro y se anotaron los errores observados. Primero se hizo una prueba piloto con tres estudiantes y luego una segunda prueba con cinco estudiantes distintos. Los datos de las máquinas fueron simulados y el escenario fue controlado.

⚠ *Si todos empezaron con Office, añadir:* En la segunda prueba todos los participantes usaron primero Office, por lo que parte de la mejora puede deberse a que ya conocían la tarea.

**Visuales**

- Fotografía propia de un participante usando Office.
- Fotografía propia del mismo procedimiento con Mantis.
- Esquema simple de las tres tareas.

## 2:05–2:45 · Demostración

**Narración**

En el escenario principal, el compresor registra 2.547 horas. Su último servicio fue a las 2.000 horas y el intervalo es de 500, así que el siguiente servicio tocaba a las 2.500. Como no aparece registrado, Mantis lo marca como vencido por 47 horas y lo pone primero en la cola de trabajo. Al documentar la intervención hecha a las 2.500 horas, el sistema conserva el horómetro actual y programa el siguiente servicio a las 3.000 horas. Quedan 453 horas. La actividad queda guardada con el técnico responsable y su fuente.

**Visuales**

- Prioridad inicial del compresor (tarjeta «Prioridad crítica»).
- Formulario de servicio con horas = 2.500 y el aviso «Próximo servicio a las 3.000 h».
- Resultado con 453 horas restantes.
- Historial y evidencia en la ficha del activo.

## 2:45–3:52 · Resultados

**Narración**

En la prueba piloto, con tres participantes, el tiempo promedio fue de 116,7 segundos con Office y de 68,4 con Mantis: una reducción de 41,3 por ciento. Los tres fueron más rápidos con Mantis.

En la segunda prueba, con cinco participantes, el promedio fue de 268,3 segundos con Office y de 150,6 con Mantis: una reducción de 43,9 por ciento. Cuatro de los cinco participantes fueron más rápidos con Mantis; uno fue más lento. La mayor diferencia estuvo en el registro del mantenimiento: 189 segundos con Office frente a 110 con Mantis. Identificar la máquina vencida tomó menos de cinco segundos con ambos métodos.

En cuanto a errores, en la segunda prueba se observaron dos con Office y uno con Mantis. El análisis conserva el conteo confirmado y no atribuye causas que no quedaron registradas de forma sistemática.

Por el tamaño de las muestras, estos resultados son preliminares y no permiten generalizar a toda la universidad.

**Visuales**

- `graficas/resumen_dos_pruebas.png` mientras se narran los dos promedios.
- `graficas/prueba2_tiempo_por_participante.png` al decir «cuatro de los cinco».
- `graficas/prueba2_tiempo_por_tarea.png` al hablar del registro.
- `graficas/prueba2_errores.png` al hablar de errores.
- Texto en pantalla: «n = 3 y n = 5 · datos simulados · evidencia preliminar».

## 3:52–4:20 · Conclusiones

**Narración**

En las dos pruebas, Mantis redujo en más de un cuarenta por ciento el tiempo promedio para consultar, registrar y confirmar un mantenimiento dentro del escenario evaluado, y la ventaja se concentró en el registro. El estudio tiene límites claros: muestras pequeñas, datos simulados y un solo equipo. ⚠ *Si aplica:* además, el orden de los métodos no se alternó. Por eso todavía no demuestra una implementación institucional. Su principal aporte es reunir la información, orientar la prioridad preventiva y conservar la trazabilidad de cada mantenimiento.

## 4:20–4:40 · Futuro y cierre

**Narración**

La siguiente fase es validar Mantis con los responsables de laboratorio, cargar datos reales de las máquinas y repetir la prueba alternando el orden de los métodos y con más participantes. Mantis busca convertir registros dispersos en información útil para cuidar los equipos de los laboratorios.

**Visuales**

- Fotografía del laboratorio, solo con autorización.
- Logo de Mantis.
- Créditos y agradecimiento breve.

---

## Cifras que deben coincidir en video, informe y póster

| Dato | Prueba piloto (n = 3) | Segunda prueba (n = 5) |
|---|---:|---:|
| Promedio Office | 116,66 s | 268,32 s |
| Promedio Mantis | 68,43 s | 150,55 s |
| Diferencia promedio | 48,23 s | 117,77 s |
| Reducción promedio | 41,34 % | 43,89 % |
| Mediana Office / Mantis | — | 207,67 s / 113,45 s |
| Más rápidos con Mantis | 3 de 3 | 4 de 5 |
| Errores Office / Mantis | 1 / 0 | 2 / 1 |

Detalle por participante de la segunda prueba: `resultados_prueba2_5_participantes.csv`.

**Cómo se calcularon los tiempos de la segunda prueba.** Las marcas son tiempos acumulados del cronómetro. En P01, P04 y P05 el cronómetro siguió corriendo de Office a Mantis, así que el tiempo de Mantis es la marca final menos la marca final de Office. En P03 el cronómetro se reinició antes de Mantis. En P02 el cronómetro de Office se reinició dos veces y se sumaron los tres tramos. El participante más lento con Mantis (P02) se conserva en el análisis.

**Nota sobre los nombres.** P01–P03 de la prueba piloto y P01–P05 de la segunda prueba son personas distintas. En el informe y el póster conviene renombrar la segunda prueba (por ejemplo, S01–S05) para no confundirlas.

## Control antes de publicar

- Duración menor o igual a cinco minutos.
- Las cifras coinciden con la tabla de arriba.
- No aparece información personal de los participantes.
- Las capturas no muestran datos simulados presentados como reales.
- La narración distingue entre prototipo, demostración y evidencia validada.
- El enlace final es público y el QR del póster funciona desde otro dispositivo.
