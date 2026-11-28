// Comprueba el contraste (WCAG 2.1) de las parejas de colores que usa la interfaz de Mantis-IA.
//   node scripts/check-contrast.mjs
// Texto normal: mínimo 4.5:1 (AA). Texto grande o iconos: 3:1.
const lum = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const pairs = [
  ['Texto principal sobre blanco', '#10264a', '#ffffff'],
  ['Texto principal sobre fondo claro', '#10264a', '#f4f7fb'],
  ['Texto secundario sobre blanco', '#5c6e89', '#ffffff'],
  ['Texto secundario sobre fondo claro', '#5c6e89', '#f4f7fb'],
  ['Texto secundario sobre gris azulado (hover)', '#5c6e89', '#eef3fa'],
  ['Marcador de campo (placeholder) sobre blanco', '#667692', '#ffffff'],
  ['Botón principal: blanco sobre verde acción', '#ffffff', '#087867'],
  ['Botón principal al pasar el cursor', '#ffffff', '#066252'],
  ['Verde acción como texto sobre blanco (etiquetas, enlaces)', '#087867', '#ffffff'],
  ['Verde acción como texto sobre fondo claro', '#087867', '#f4f7fb'],
  ['Menú activo: azul noche sobre lima', '#07172e', '#c7ff4a'],
  ['Menú: texto secundario sobre azul noche', '#b7c5d9', '#07172e'],
  ['Menú: turquesa sobre azul noche (hover)', '#35dec7', '#10264a'],
  ['Blanco frío sobre azul noche', '#eaf1ff', '#07172e'],
  ['Texto secundario sobre panel profundo', '#b7c5d9', '#10264a'],
  ['Lima sobre azul noche (titulares de marca)', '#c7ff4a', '#07172e'],
  ['Lima sobre panel profundo', '#c7ff4a', '#10264a'],
  ['Turquesa sobre azul noche (etiquetas)', '#35dec7', '#07172e'],
  ['Botón 404: azul noche sobre turquesa', '#07172e', '#35dec7'],
  ['Estado neutro', '#3a4d6e', '#eef3fa'],
  ['Estado correcto (vigente, validada, disponible)', '#05604f', '#dff4ef'],
  ['Estado en curso (asignada, en ejecución)', '#0a5ea8', '#e3effc'],
  ['Estado de atención (próximo, por validar)', '#7a5200', '#fff3d6'],
  ['Estado crítico (vencido, bloqueada, fuera de servicio)', '#a3261b', '#fde9e7'],
  ['Cifra de vencidas sobre blanco', '#b42318', '#ffffff'],
  ['Aviso de error', '#a3261b', '#fde9e7'],
];
// Elementos gráficos (barras, iconos): mínimo 3:1.
const graphics = [
  ['Barra de tarjeta «Pendientes»: azul activo sobre blanco', '#0c79d8', '#ffffff'],
  ['Barra de tarjeta «Vencidas»', '#c0392b', '#ffffff'],
  ['Barra de tarjeta «Por validar»: verde acción', '#087867', '#ffffff'],
  ['Barra de tarjeta «Bloqueadas»', '#b7791f', '#ffffff'],
];
let failed = 0;
console.log('Contraste WCAG 2.1'.padEnd(66), 'Relación', 'Resultado');
for (const [name, fg, bg] of pairs) {
  const r = ratio(fg, bg);
  const verdict = r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'solo texto grande' : 'NO CUMPLE';
  if (r < 4.5) failed++;
  console.log(name.padEnd(66), r.toFixed(2).padStart(5) + ':1', verdict);
}
for (const [name, fg, bg] of graphics) {
  const r = ratio(fg, bg);
  if (r < 3) failed++;
  console.log(name.padEnd(66), r.toFixed(2).padStart(5) + ':1', r >= 3 ? 'gráfico OK (≥3)' : 'NO CUMPLE');
}
console.log(failed ? `\n${failed} pareja(s) bajo 4.5:1 (revisar el uso: solo texto grande o decorativo).` : '\nTodas las parejas cumplen AA para texto normal.');
