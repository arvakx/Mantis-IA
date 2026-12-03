// Reglas de criticidad de equipos, registro de fallas e indicadores de confiabilidad. Sin base de datos.
// Ver docs/product/CRITICIDAD_Y_FALLAS.md.

export type Criticality = 'A' | 'B' | 'C';
export type CriterionKey = 'quality' | 'safety' | 'operation';
export type Scores = Record<CriterionKey, 1 | 2 | 3>;

export const CRITERIA: { key: CriterionKey; label: string; question: string; levels: [string, string, string] }[] = [
  { key: 'quality', label: 'Impacto en los resultados de ensayo', question: '¿Si falla, se pueden invalidar o retrasar resultados?', levels: ['Ninguno o mínimo: no interviene en resultados', 'Moderado: retrasa ensayos o exige repetirlos', 'Alto: puede invalidar resultados emitidos'] },
  { key: 'safety', label: 'Seguridad y ambiente', question: '¿Su falla puede lastimar a alguien o causar un daño ambiental?', levels: ['Sin riesgo apreciable', 'Riesgo menor y controlado (primeros auxilios, derrame pequeño)', 'Riesgo serio: lesión, incendio, exposición o derrame peligroso'] },
  { key: 'operation', label: 'Impacto en la operación', question: '¿Hay respaldo? ¿Cuánto cuesta y tarda repararlo?', levels: ['Hay respaldo o se repara en menos de un día', 'Sin respaldo; reparación de días o costo medio', 'Sin respaldo; reparación de semanas o costo alto'] },
];
export const criticalityLabel: Record<Criticality, string> = { A: 'A · Crítico', B: 'B · Importante', C: 'C · Bajo' };

export const CRITICALITY_RULE = 'A (crítico) si «Seguridad y ambiente» vale 3 o la suma de los tres criterios es 7 o más; B si la suma es 5 o 6; C si es 4 o menos.';

export class ReliabilityError extends Error {}

export function readScores(value: unknown): Scores {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const out = {} as Scores;
  for (const c of CRITERIA) {
    const n = Number(v[c.key]);
    if (![1, 2, 3].includes(n)) throw new ReliabilityError(`Califica «${c.label}» de 1 a 3.`);
    out[c.key] = n as 1 | 2 | 3;
  }
  return out;
}

export function criticalityClass(s: Scores): Criticality {
  const total = s.quality + s.safety + s.operation;
  if (s.safety === 3 || total >= 7) return 'A';
  return total >= 5 ? 'B' : 'C';
}

/** Prioridad de una orden nueva: un equipo crítico (A) nunca arranca en prioridad normal. */
export function orderPriority(asked: unknown, criticality: unknown): 'medium' | 'high' | 'critical' {
  const p = asked === 'critical' || asked === 'high' ? asked : 'medium';
  return criticality === 'A' && p === 'medium' ? 'high' : p;
}

export const FAILURE_MODES = {
  no_start: 'No enciende o no arranca',
  drift: 'Fuera de tolerancia o deriva',
  leak: 'Fuga',
  noise: 'Ruido o vibración',
  overheat: 'Sobrecalentamiento',
  electrical: 'Falla eléctrica',
  control: 'Falla de software, control o sensor',
  wear: 'Desgaste o rotura de pieza',
  contamination: 'Contaminación o suciedad',
  other: 'Otro',
} as const;
export const FAILURE_CAUSES = {
  normal_wear: 'Desgaste normal por uso',
  misuse: 'Mal uso u operación incorrecta',
  no_maintenance: 'Falta de mantenimiento',
  component: 'Falla de un componente',
  environment: 'Condición ambiental (temperatura, humedad, red eléctrica)',
  installation: 'Instalación o montaje',
  unknown: 'Desconocida (en análisis)',
  other: 'Otra',
} as const;
export type FailureMode = keyof typeof FAILURE_MODES;
export type FailureCause = keyof typeof FAILURE_CAUSES;

const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const MAX_DOWN_HOURS = 24 * 366;

/** Convierte «2026-12-03T08:30» (hora de Bogotá, UTC−5) en milisegundos. */
export function bogotaMs(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}:00-05:00`);
  return Number.isFinite(ms) ? ms : null;
}

export type FailureInput = {
  mode: FailureMode; cause: FailureCause; description: string;
  downStart: string | null; downEnd: string | null; downtimeHours: number | null;
  affectedTests: boolean; affectedDetail: string;
};

/** Valida la falla que acompaña el cierre de una orden. El tiempo parado es opcional, pero si se da, debe tener sentido. */
export function readFailure(input: Record<string, unknown>, nowMs = Date.now()): FailureInput {
  const mode = str(input.failMode, 30), cause = str(input.failCause, 30);
  if (!(mode in FAILURE_MODES)) throw new ReliabilityError('Selecciona el modo de falla.');
  if (!(cause in FAILURE_CAUSES)) throw new ReliabilityError('Selecciona la causa de la falla.');
  const description = str(input.failDescription, 2000);
  if ((mode === 'other' || cause === 'other') && !description) throw new ReliabilityError('Describe la falla (elegiste «Otro»).');
  const start = str(input.failStart, 16), end = str(input.failEnd, 16);
  let downtimeHours: number | null = null;
  if (start || end) {
    const s = bogotaMs(start), e = bogotaMs(end);
    if (s === null) throw new ReliabilityError('Indica cuándo se detuvo el equipo.');
    if (s > nowMs + 60_000) throw new ReliabilityError('El inicio de la parada no puede estar en el futuro.');
    if (end) {
      if (e === null) throw new ReliabilityError('La hora de regreso a servicio no es válida.');
      if (e < s) throw new ReliabilityError('El equipo no puede volver a servicio antes de detenerse.');
      if (e > nowMs + 60_000) throw new ReliabilityError('El regreso a servicio no puede estar en el futuro.');
      downtimeHours = Math.round(((e - s) / 3_600_000) * 100) / 100;
      if (downtimeHours > MAX_DOWN_HOURS) throw new ReliabilityError('La parada supera un año: revisa las fechas.');
    }
  }
  const affectedTests = input.failAffected === true || input.failAffected === 'on' || input.failAffected === 'yes';
  const affectedDetail = str(input.failAffectedDetail, 2000);
  if (affectedTests && !affectedDetail) throw new ReliabilityError('Indica qué ensayos se vieron afectados.');
  return { mode: mode as FailureMode, cause: cause as FailureCause, description, downStart: start || null, downEnd: end || null, downtimeHours, affectedTests, affectedDetail };
}

export type FailureRow = { asset_id: string; asset_code?: string; asset_name?: string; failure_mode: string; downtime_hours: number | null };

/**
 * Indicadores de confiabilidad de un período de `days` días sobre `assets` equipos.
 * - MTBF (días) = equipos × días del período ÷ fallas. Con 0 fallas: «—».
 * - MTTR (horas) = horas paradas registradas ÷ fallas con tiempo parado registrado.
 * - Disponibilidad = 1 − horas paradas ÷ (equipos × días × 24).
 */
export function reliability(failures: FailureRow[], days: number, assets: number) {
  const n = failures.length;
  const timed = failures.filter(f => typeof f.downtime_hours === 'number' && Number.isFinite(f.downtime_hours));
  const downtime = Math.round(timed.reduce((a, f) => a + (f.downtime_hours as number), 0) * 100) / 100;
  const hours = assets * days * 24;
  const count = <K extends string>(key: (f: FailureRow) => K) => {
    const m = new Map<K, number>(); for (const f of failures) m.set(key(f), (m.get(key(f)) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const byAsset = count(f => f.asset_id).map(([id, total]) => {
    const own = failures.filter(f => f.asset_id === id);
    const ownDown = own.reduce((a, f) => a + (f.downtime_hours ?? 0), 0);
    return { assetId: id, code: own[0].asset_code ?? '', name: own[0].asset_name ?? '', failures: total, downtimeHours: Math.round(ownDown * 100) / 100, mtbfDays: Math.round((days / total) * 10) / 10 };
  });
  return {
    days, assets, failures: n, downtimeHours: downtime, timedFailures: timed.length,
    mtbfDays: n ? Math.round(((assets * days) / n) * 10) / 10 : null,
    mttrHours: timed.length ? Math.round((downtime / timed.length) * 10) / 10 : null,
    availability: hours > 0 ? Math.round((1 - downtime / hours) * 10000) / 100 : null,
    byMode: count(f => f.failure_mode).map(([mode, total]) => ({ mode, label: FAILURE_MODES[mode as FailureMode] ?? mode, failures: total })),
    byAsset,
  };
}

export const RELIABILITY_FORMULAS = {
  failures: 'Fallas registradas al cerrar órdenes (hallazgos, o preventivos donde se encontró una falla), con la ejecución enviada o validada, cuya fecha de ejecución cae en el período. Las devueltas para corregir no cuentan.',
  mtbf: 'Tiempo medio entre fallas = (equipos activos × días del período) ÷ fallas. Por equipo: días del período ÷ sus fallas. Es una aproximación por calendario (no por horas de uso). Sin fallas: «—».',
  mttr: 'Tiempo medio de reparación = horas que los equipos estuvieron parados ÷ fallas con parada registrada (inicio y regreso a servicio).',
  availability: 'Disponibilidad = 1 − horas paradas ÷ (equipos activos × días × 24), en %. Solo cuenta las paradas por falla registradas.',
} as const;
