// Reglas de calibraciones y verificaciones (ISO/IEC 17025, 6.4 y 6.5). Sin base de datos: una sola definición
// para el servidor, la pantalla y las pruebas. Ver docs/product/CALIBRACIONES.md.

export type CalibrationKind = 'calibration' | 'verification';
export type PlanKind = 'maintenance' | CalibrationKind;
export type CalibrationResult = 'conforming' | 'non_conforming';
export type CalibrationPoint = {
  label: string; unit: string; nominal: number | null; error: number; uncertainty: number; tolerance: number;
};

export const PLAN_KINDS: readonly PlanKind[] = ['maintenance', 'calibration', 'verification'];
export const planKindLabel: Record<PlanKind, string> = {
  maintenance: 'Mantenimiento', calibration: 'Calibración', verification: 'Verificación intermedia',
};
export const resultLabel: Record<CalibrationResult, string> = { conforming: 'Conforme', non_conforming: 'No conforme' };
export const isCalibrationKind = (kind: unknown): kind is CalibrationKind => kind === 'calibration' || kind === 'verification';

/** Regla de decisión escrita: se guarda con cada registro para que la auditoría sepa con qué criterio se decidió. */
export const DECISION_RULE =
  'Conforme si en cada punto |error| + U ≤ tolerancia (error máximo permitido). La incertidumbre expandida U se resta del margen ' +
  '(aceptación con banda de guarda igual a U, ILAC-G8). Un solo punto fuera de esa condición hace no conforme todo el resultado.';

export const MAX_POINTS = 40;
export class CalibrationError extends Error {}

/** Convierte «0,02» o «0.02» en número. Vacío → null. Texto no numérico → NaN. */
export function parseDecimal(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const clean = value.trim().replace(/\s/g, '').replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(clean) ? Number(clean) : Number.NaN;
}

const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Limpia y valida los puntos medidos que llegan del formulario. */
export function sanitizePoints(value: unknown): CalibrationPoint[] {
  if (value === undefined || value === null || value === '') return [];
  if (!Array.isArray(value)) throw new CalibrationError('Los puntos de calibración no tienen un formato válido.');
  if (value.length > MAX_POINTS) throw new CalibrationError(`Registra como máximo ${MAX_POINTS} puntos.`);
  return value.map((raw, i) => {
    const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const n = i + 1;
    const nominal = parseDecimal(p.nominal), error = parseDecimal(p.error), uncertainty = parseDecimal(p.uncertainty), tolerance = parseDecimal(p.tolerance);
    if (nominal !== null && Number.isNaN(nominal)) throw new CalibrationError(`Punto ${n}: el valor nominal debe ser un número.`);
    if (error === null || Number.isNaN(error)) throw new CalibrationError(`Punto ${n}: indica el error (puede ser negativo).`);
    if (uncertainty === null || Number.isNaN(uncertainty) || uncertainty < 0) throw new CalibrationError(`Punto ${n}: indica la incertidumbre U (cero o mayor).`);
    if (tolerance === null || Number.isNaN(tolerance) || tolerance <= 0) throw new CalibrationError(`Punto ${n}: indica la tolerancia (mayor que cero).`);
    return { label: str(p.label, 80), unit: str(p.unit, 20), nominal, error, uncertainty, tolerance };
  });
}

/** Un punto es conforme si el error más la incertidumbre no supera la tolerancia. */
export function pointConforms(p: Pick<CalibrationPoint, 'error' | 'uncertainty' | 'tolerance'>): boolean {
  // Margen mínimo para que 0,1 + 0,2 ≤ 0,3 no falle por redondeo de coma flotante.
  return Math.abs(p.error) + p.uncertainty <= p.tolerance + 1e-9 * Math.max(1, Math.abs(p.tolerance));
}

/**
 * Resultado final. Con puntos medidos, lo decide la regla (no se puede contradecir a mano).
 * Sin puntos (por ejemplo, una verificación cualitativa), lo indica quien registra.
 */
export function decideResult(points: CalibrationPoint[], manual: unknown): CalibrationResult {
  if (points.length) return points.every(pointConforms) ? 'conforming' : 'non_conforming';
  if (manual === 'conforming' || manual === 'non_conforming') return manual;
  throw new CalibrationError('Registra al menos un punto medido o indica si el resultado es conforme.');
}

export type CalibrationStatus = 'none' | 'no_plan' | 'non_conforming' | 'overdue' | 'unknown' | 'due_soon' | 'current';
export const statusLabel: Record<CalibrationStatus, string> = {
  none: 'No requiere calibración',
  no_plan: 'Sin plan de calibración',
  non_conforming: 'Calibración no conforme',
  overdue: 'Calibración vencida',
  unknown: 'Calibración sin fecha base',
  due_soon: 'Calibración próxima a vencer',
  current: 'Calibración vigente',
};

/**
 * Estado metrológico de un equipo.
 * - El último resultado registrado (no devuelto) manda: si fue no conforme, el equipo queda «no conforme» hasta un resultado conforme.
 * - Si no, el peor estado entre sus planes activos de calibración y verificación: vencido > sin fecha base > próximo > vigente.
 */
export function calibrationStatus(input: {
  requires: boolean; planStates: string[]; lastResult: CalibrationResult | null;
}): CalibrationStatus {
  if (!input.requires && input.planStates.length === 0) return 'none';
  if (input.lastResult === 'non_conforming') return 'non_conforming';
  if (input.planStates.length === 0) return 'no_plan';
  const order: CalibrationStatus[] = ['overdue', 'unknown', 'due_soon', 'current'];
  const states = input.planStates.map(s => (order as string[]).includes(s) ? s as CalibrationStatus : 'unknown');
  return order.find(s => states.includes(s)) ?? 'unknown';
}

/** Cuenta como «al día» para el indicador: vigente o próxima a vencer (todavía no ha vencido). */
export const isCalibrationCurrent = (status: CalibrationStatus) => status === 'current' || status === 'due_soon';

export const CALIBRATION_FORMULA =
  'Equipos activos que requieren calibración y la tienen al día ÷ equipos activos que requieren calibración × 100. ' +
  'Al día = todos sus planes activos de calibración y verificación están vigentes o próximos a vencer, y su último resultado ' +
  'registrado no fue no conforme. No cuentan como al día: sin plan, vencida, sin fecha base o no conforme. ' +
  'Si ningún equipo requiere calibración se muestra «—», no 0 %.';
