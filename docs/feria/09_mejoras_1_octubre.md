# Mejoras aplicadas — 1 de octubre de 2026

Cambios hechos después de la revisión funcional del prototipo publicado. Ninguno modifica el flujo medido en el experimento (ubicar la prioridad, registrar el servicio y confirmar).

## Correcciones

- **Guardar caso RCM:** el mensaje de error ahora aparece junto al botón «Guardar caso» (antes quedaba al final del formulario, fuera de la vista) y el espacio RCM ya no se desplaza dejando media pantalla en blanco. Si falta un dato, el cursor salta al campo correspondiente.
- **Campos obligatorios marcados** con asterisco en el caso RCM (nombre y observación inicial).
- **Tarjetas de prioridad en celular:** el índice preventivo ya no se monta sobre el texto ni sobre los botones.
- **Ficha del activo:** numeración de secciones consecutiva en cada pestaña.
- **Indicador «Atención próxima»:** la tarjeta explica la regla real (quedan ≤ 15 % del intervalo) en lugar de «filtrar por horas de uso».

## Puerta de calidad RCM más exigente

- Cada criterio exige un mínimo de detalle (palabras reales y distintas). Un caso relleno con «asdf» ya no suma criterios.
- El modo de falla debe ser distinto de la causa y de la falla funcional.
- El intervalo debe incluir un valor numérico, salvo en «Operar hasta fallar» o «Rediseño».
- Cada criterio pendiente muestra qué le falta.
- **Revisión automática de coherencia** (reglas explicables, no IA). Advierte, sin bloquear, cuando:
  - hay consecuencia de seguridad y la estrategia es «Operar hasta fallar»;
  - una tarea «Por condición» no tiene un límite medible;
  - una tarea programada no tiene unidad de tiempo o uso;
  - la tarea no menciona el modo ni la causa de falla;
  - la fuente no es comprobable;
  - se marcaron varias consecuencias con una justificación muy corta.

## Matemática visible

En el detalle de cada máquina, el bloque «¿Cómo se calcula?» muestra:

- Índice = (próximo servicio − horas actuales) ÷ intervalo × 100, con los valores reales de la máquina.
- Umbral de «Atención próxima» en horas para esa máquina.
- **Fecha estimada del próximo servicio** = hoy + horas restantes ÷ ritmo de uso (h/día). El ritmo se calcula con las lecturas del horómetro (mínimo dos, en días distintos) o, si no las hay, con las horas acumuladas desde la fecha del último servicio. Es una proyección lineal que supone uso constante; no predice fallas.

## Pruebas

- `tests/case-quality.test.ts`: reglas de la puerta de calidad y advertencias de coherencia.
- `tests/usage-forecast.test.ts`: lectura de fechas en español, ritmo de uso y fecha estimada.
- `bun test`: 50 pruebas aprobadas.

## Relación con el experimento concluido

La prueba definitiva se cerró con cinco participantes antes de tomar estas mejoras como versión final. Los cambios aquí documentados no modifican el flujo medido —ubicar la prioridad, registrar el servicio y confirmar—, pero deben declararse como mejoras posteriores para conservar la trazabilidad metodológica.
