// Reglas de los reportes para auditoría. Sin base de datos: filtros y proyección del cronograma.
// Ver docs/product/REPORTES.md.
import { periodStart, PERIODS } from './indicators';

export const REPORT_TYPES = ['inventory', 'schedule', 'compliance', 'calibrations', 'reliability'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_INFO: Record<ReportType, { title: string; description: string }> = {
  inventory: {
    title: 'Inventario de equipos',
    description: 'Listado maestro: identificación, ubicación, disponibilidad, estado de la calibración y próximos vencimientos de cada equipo.',
  },
  schedule: {
    title: 'Programa de mantenimiento y calibración',
    description: 'Cronograma mes a mes de lo que vence en los próximos meses, con lo vencido al inicio.',
  },
  compliance: {
    title: 'Cumplimiento del período',
    description: 'Indicadores con su fórmula y la lista de trabajos validados, a tiempo o tarde, y los vencidos hoy.',
  },
  calibrations: {
    title: 'Calibraciones y verificaciones',
    description: 'Certificados registrados en el período con sus resultados, y equipos con la calibración vencida, sin plan o no conforme.',
  },
  reliability: {
    title: 'Fallas y confiabilidad',
    description: 'Fallas del período por modo, causa y equipo, con tiempo entre fallas, tiempo de reparación, disponibilidad y criticidad.',
  },
};

export const SCHEDULE_MONTHS = [3, 6, 12] as const;
export const PAPER_SIZES = { letter: 'Carta', legal: 'Oficio', A4: 'A4' } as const;
export type PaperSize = keyof typeof PAPER_SIZES;

export type ReportFilters = {
  type: ReportType; days: number; months: number; from: string; to: string;
  location: string; assetType: string; inactive: boolean;
};

const clean = (value: string | null, max = 160) => (value ?? '').trim().slice(0, max);
const DAY = 86400000;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export function addMonths(day: string, months: number) {
  const d = new Date(`${day}T00:00:00Z`); const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return target.toISOString().slice(0, 10);
}

/** Lee y acota los filtros de la dirección. Lo que no es válido vuelve a su valor por defecto. */
export function readReportFilters(params: URLSearchParams, today: string): ReportFilters | null {
  const type = params.get('report') as ReportType;
  if (!(REPORT_TYPES as readonly string[]).includes(type)) return null;
  const askedDays = Number(params.get('days')), askedMonths = Number(params.get('months'));
  const days = (PERIODS as readonly number[]).includes(askedDays) ? askedDays : 90;
  const months = (SCHEDULE_MONTHS as readonly number[]).includes(askedMonths) ? askedMonths : 6;
  const schedule = type === 'schedule';
  return {
    type, days, months,
    from: schedule ? today : periodStart(today, days),
    to: schedule ? addMonths(today, months) : today,
    location: clean(params.get('location')), assetType: clean(params.get('assetType')),
    inactive: params.get('inactive') === '1' && type === 'inventory',
  };
}

export type SchedulePlan = {
  id: string; asset_id?: string; title: string; kind: string; asset_code: string; asset_name: string; location: string;
  trigger_type: string; interval_days: number | null; interval_usage: number | null; schedule_basis: string;
  next_due_at: string | null; next_due_usage: number | null; current_value: number | null; unit: string | null;
};
export type ScheduleEntry = {
  planId: string; assetId: string; title: string; kind: string; assetCode: string; assetName: string; location: string;
  day: string; projected: boolean; alsoByUsage: boolean;
};

/**
 * Cronograma entre `from` y `to` (incluidos).
 * - La primera fecha de cada plan es su vencimiento real; las siguientes son proyecciones suponiendo que cada trabajo
 *   se hace a tiempo (calendario fijo: misma cadencia; desde la ejecución: a partir de hoy si ya estaba vencido).
 * - Los planes por uso no tienen fecha: van en una lista aparte con lo que les falta.
 */
export function projectSchedule(plans: SchedulePlan[], from: string, to: string, maxPerPlan = 60) {
  const overdue: ScheduleEntry[] = [], upcoming: ScheduleEntry[] = [], noDate: SchedulePlan[] = [], byUsage: (SchedulePlan & { remaining: number | null })[] = [];
  for (const p of plans) {
    const base = { planId: p.id, assetId: p.asset_id ?? '', title: p.title, kind: p.kind, assetCode: p.asset_code, assetName: p.asset_name, location: p.location, alsoByUsage: p.trigger_type === 'whichever_first' };
    if (p.trigger_type === 'usage') {
      byUsage.push({ ...p, remaining: p.next_due_usage !== null && p.current_value !== null ? Math.round((p.next_due_usage - p.current_value) * 100) / 100 : null });
      continue;
    }
    if (!p.next_due_at) { noDate.push(p); continue; }
    const due = p.next_due_at.slice(0, 10), step = p.interval_days && p.interval_days > 0 ? p.interval_days : null;
    let next: string | null;
    if (due < from) {
      overdue.push({ ...base, day: due, projected: false });
      if (!step) continue;
      if (p.schedule_basis === 'fixed') { next = due; while (next < from) next = addDays(next, step); }
      else next = addDays(from, step);
    } else {
      next = due;
    }
    let first = due >= from;
    for (let n = 0; next !== null && next <= to && n < maxPerPlan; n++) {
      upcoming.push({ ...base, day: next, projected: !first });
      first = false;
      next = step ? addDays(next, step) : null;
    }
  }
  const sort = (a: ScheduleEntry, b: ScheduleEntry) => a.day.localeCompare(b.day) || a.assetCode.localeCompare(b.assetCode);
  overdue.sort(sort); upcoming.sort(sort);
  const months: { month: string; entries: ScheduleEntry[] }[] = [];
  for (const e of upcoming) {
    const m = e.day.slice(0, 7); let group = months.at(-1);
    if (!group || group.month !== m) { group = { month: m, entries: [] }; months.push(group); }
    group.entries.push(e);
  }
  return { overdue, months, noDate, byUsage, total: upcoming.length };
}

/** Texto plano del pie de página de impresión (va dentro de una regla CSS: sin comillas ni barras). */
export function footerText(parts: string[]) {
  return parts.filter(Boolean).join(' · ').replace(/["\\\n\r]/g, ' ').slice(0, 180);
}
