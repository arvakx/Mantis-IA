// Formato de números para pantalla e impresión, a la colombiana: coma decimal («30,5 h», «99,58 %»).
const formatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 6, useGrouping: false });

/** Número con coma decimal y sin ceros sobrantes. Texto vacío, nulo o no numérico → «—». */
export function dec(value: unknown): string {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
  return Number.isFinite(n) ? formatter.format(n) : '—';
}
