# Identidad visual de Mantis-IA en la web

Aplicación del dossier «Mantis-IA / Identidad de marca» (noviembre de 2026) a toda la interfaz web.

## Dónde vive cada cosa

| Qué | Archivo |
|---|---|
| Colores y variables de marca (`--mantis-*`) | `app/brand.css` |
| Tipografías (se cargan una vez) | `app/layout.tsx` |
| Producto (barra, tablas, ventanas, indicadores…) | `app/product/workspace.module.css` |
| Ingreso y registro | `app/auth/auth.module.css`, `app/auth/auth-shell.tsx` |
| Página 404 con Tyx | `app/not-found.tsx` |
| Símbolo, Tyx e íconos | `public/brand/` |

## Paleta (valores exactos del dossier)

| Color | Hex | Uso en la web |
|---|---|---|
| Azul noche | `#07172E` | Barra lateral, panel de marca del ingreso, fondo del 404 |
| Lima Mantis | `#C7FF4A` | Menú activo y titulares de énfasis sobre oscuro. Nunca como texto sobre claro |
| Turquesa | `#35DEC7` | Etiquetas e interacción sobre oscuro, anillo de foco, botón del 404 |
| Panel profundo | `#10264A` | Tarjetas sobre oscuro y texto principal sobre claro |
| Blanco frío / Texto secundario / Borde azul | `#EAF1FF` / `#B7C5D9` / `#284B78` | Texto y bordes sobre oscuro |
| Verde acción | `#087867` | Botones principales, enlaces, etiquetas pequeñas sobre claro |
| Azul activo | `#0C79D8` | Barra de la tarjeta «Pendientes» (indicador) |
| Violeta gráfico | `#7051FF` | Solo como brillo suave del halo de Tyx y del panel de marca |
| Fondo claro | `#F4F7FB` | Fondo del producto |

Se agregaron solo tres neutros azulados (líneas, relleno de hover, texto secundario sobre claro) y los colores semánticos de
estado (verde, azul, ámbar, rojo) en tonos apagados, porque una app de mantenimiento necesita distinguir «vencido» de «vigente».
Siguiendo el dossier, los acentos no se usan con la misma intensidad: lima solo en lo seleccionado, turquesa en detalles.

## Tipografía

- **Space Grotesk**: títulos y encabezados, marca «Mantis-IA».
- **Manrope**: texto general y botones.
- **Urbanist**: cifras y métricas (tarjetas, indicadores, contadores del menú).
- **IBM Plex Mono**: códigos de equipo y de orden, etiquetas pequeñas.

## Símbolo y Tyx

- El símbolo y Tyx se copian **sin editar** del dossier a `public/brand/` (Tyx conserva su resolución original de 340 × 304 px y
  sus proporciones; nunca se estira ni se recorta). Los tamaños pequeños del símbolo son solo reducciones del original.
- Tyx aparece en: panel de marca del ingreso y registro, bienvenida del primer laboratorio, estados vacíos y página 404.
  **Va solo, sin caja ni tarjeta de fondo**, usando `public/brand/tyx-sin-fondo.webp` (1199 × 1059, transparente, ≈150 KB; hay
  copia PNG). Sale del **original en alta resolución** `public/brand/tyx-original-hd.webp` (1448 × 1086, entregado por Gabo en
  diciembre de 2026; no se modifica) con `node scripts/build-tyx-cutout.mjs`, que solo quita las manchas casi invisibles que dejó
  el quitafondos y recorta al contorno. Se ve nítido en pantallas de alta densidad hasta unos 500 px de ancho en pantalla.
  Se apoya sobre el azul noche de marca con un brillo violeta suave.
- Nombre: «Mantis-IA» en el logotipo, título de la pestaña y mensajes; la forma corta «Mantis» se mantiene en textos corridos.
- Mensaje: «Menos búsqueda. Más control.» y «Organiza · Registra · Comprueba». No se anuncia IA ni predicciones.

Para regenerar los archivos de `public/brand/` a partir de los originales:
`node scripts/build-brand-assets.mjs <carpeta con Mantis_simbolo_original.png y Tyx_referencia_oficial.png>`.

## Accesibilidad

`node scripts/check-contrast.mjs` calcula el contraste (WCAG 2.1) de 28 parejas de color usadas. Resultado actual: **todo el texto
cumple AA (≥ 4.5:1)** y los elementos gráficos superan 3:1. Dos ajustes salieron de esa revisión: el texto de ayuda de los campos
pasó de `#7A8AA5` (3.5:1) a `#667692` (4.6:1), y el lima solo se usa sobre fondos oscuros. El foco del teclado usa un doble anillo
(azul noche + turquesa) visible sobre fondos claros. La animación de carga se desactiva con «reducir movimiento».

## Límites conocidos

- `tyx.png` (340 × 304, la referencia del dossier) se conserva tal cual, pero la interfaz ya no la usa: usa el original en alta
  resolución.
- La imagen para compartir en redes (`og-1200x630.png`) usa Segoe UI/Arial porque las fuentes de marca no estaban disponibles
  localmente para dibujarla; si se rehace con las fuentes originales, quedará idéntica al resto.
- Quedan archivos antiguos sin uso en `public/` (logotipo de 96 px anterior, favicon azul, imágenes de la feria). No se borraron.
- `app/globals.css` conserva estilos del prototipo anterior que el producto ya no usa; limpiarlos es una tarea aparte.
